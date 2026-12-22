// The computer opponent. Pure: the same cells, level and random numbers give the same move.
import { FOUR_COLUMNS, FOUR_ROWS } from '../four-rules'
import type { FourCells, FourPlayer } from '../four-rules'

export type FourLevel = 'easy' | 'clever' | 'expert'
export const DEPTH = { clever: 4, expert: 9 } as const

const ORDER = [3, 2, 4, 1, 5, 0, 6] // centre first, so alpha-beta cuts early
const WIN = 100_000
const WEIGHT = [0, 1, 8, 40, 0]

const windows: number[][] = []
for (let row = 0; row < FOUR_ROWS; row++) for (let column = 0; column < FOUR_COLUMNS; column++) {
  for (const [down, across] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    const endRow = row + down * 3, endColumn = column + across * 3
    if (endRow >= FOUR_ROWS || endColumn < 0 || endColumn >= FOUR_COLUMNS) continue
    windows.push([0, 1, 2, 3].map(i => (row + down * i) * FOUR_COLUMNS + column + across * i))
  }
}
const through = Array.from({ length: FOUR_COLUMNS * FOUR_ROWS }, (_, cell) => windows.flatMap((w, i) => w.includes(cell) ? [i] : []))

// One fixed random pair per cell and disc, to recognise a position reached by another order of moves.
let seed = 88675123
const noise = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed >>> 0 }
const keys = Array.from({ length: FOUR_COLUMNS * FOUR_ROWS * 2 }, () => ({ low: noise() & 0xfffff, high: noise() | 0 }))
type Seen = { depth: number; value: number; bound: -1 | 0 | 1; move: number }

// Window counts are kept up to date move by move, so a leaf costs nothing to score.
function position(cells: Readonly<FourCells>, parity: boolean) {
  const counts = [new Int8Array(windows.length), new Int8Array(windows.length)]
  const height = new Int8Array(FOUR_COLUMNS)
  const stones = new Int8Array(cells.length).fill(-1)
  let score = 0 // from player 0's side
  let filled = 0
  let low = 0, high = 0
  const seen = new Map<number, Seen>()
  const value = (w: number) => counts[1][w] === 0 ? WEIGHT[counts[0][w]] : counts[0][w] === 0 ? -WEIGHT[counts[1][w]] : 0
  const cellFor = (column: number) => (FOUR_ROWS - 1 - height[column]) * FOUR_COLUMNS + column
  function change(cell: number, player: FourPlayer, by: 1 | -1) {
    stones[cell] = by > 0 ? player : -1
    low ^= keys[cell * 2 + player].low
    high ^= keys[cell * 2 + player].high
    for (const w of through[cell]) {
      score -= value(w)
      counts[player][w] += by
      score += value(w)
    }
    if (cell % FOUR_COLUMNS === 3) score += (player === 0 ? 3 : -3) * by
    height[cell % FOUR_COLUMNS] += by
    filled += by
  }
  for (let cell = cells.length - 1; cell >= 0; cell--) {
    const player = cells[cell]
    if (player !== null) change(cell, player, 1)
  }
  const open = (column: number) => height[column] < FOUR_ROWS
  const completes = (cell: number, player: FourPlayer) => through[cell].some(w => counts[player][w] === 3 && counts[1 - player][w] === 0)
  const wins = (column: number, player: FourPlayer) => open(column) && completes(cellFor(column), player)

  // Wins are taken and threats answered before any branching, which also deepens forced lines.
  function candidates(player: FourPlayer) {
    const block = ORDER.find(column => wins(column, other(player)))
    if (block !== undefined) return [block]
    const free = ORDER.filter(open)
    // Never fill the square under a winning one, unless there is nothing else.
    const safe = free.filter(column => {
      const above = cellFor(column) - FOUR_COLUMNS
      return above < 0 || !completes(above, other(player))
    })
    return safe.length ? safe : free
  }
  // Threats that are still waiting. Late in a game the first player cashes odd rows (from the bottom), the second even ones.
  function threats(player: FourPlayer) {
    const first = filled % 2 === 0 ? player : other(player)
    let sum = 0
    for (let w = 0; w < windows.length; w++) {
      const owner = counts[0][w] === 3 && !counts[1][w] ? 0 : counts[1][w] === 3 && !counts[0][w] ? 1 : null
      if (owner === null) continue
      const gap = windows[w].find(cell => stones[cell] < 0)!
      const odd = (FOUR_ROWS - Math.floor(gap / FOUR_COLUMNS)) % 2 === 1
      sum += (owner === player ? 1 : -1) * (odd === (owner === first) ? 30 : 4)
    }
    return sum
  }
  function search(depth: number, alpha: number, beta: number, player: FourPlayer): number {
    if (filled === cells.length) return 0
    for (const column of ORDER) if (wins(column, player)) return WIN + depth
    if (depth <= 0) return (player === 0 ? score : -score) + (parity ? threats(player) : 0)
    const key = (high >>> 0) * 0x100000 + low
    const known = seen.get(key)
    if (known && known.depth === depth) {
      if (known.bound === 0 || (known.bound > 0 ? known.value >= beta : known.value <= alpha)) return known.value
    }
    const floor = alpha
    const moves = candidates(player)
    // The move that was best last time goes first.
    if (known && moves.includes(known.move)) moves.sort((a, b) => Number(b === known.move) - Number(a === known.move))
    let best = -Infinity
    let move = moves[0]
    for (const column of moves) {
      const cell = cellFor(column)
      change(cell, player, 1)
      const result = -search(depth - 1, -beta, -alpha, other(player))
      change(cell, player, -1)
      if (result > best) { best = result; move = column }
      if (best > alpha) alpha = best
      if (alpha >= beta) break
    }
    seen.set(key, { depth, value: best, bound: best >= beta ? 1 : best <= floor ? -1 : 0, move })
    return best
  }
  function best(player: FourPlayer, depth: number, random: () => number) {
    // Shallower passes first, so the deep one already knows which moves to try.
    for (let pass = depth - 6; pass < depth; pass += 2) if (pass > 1) search(pass, -Infinity, Infinity, player)
    let top = -Infinity
    let picks: number[] = []
    for (const column of candidates(player)) {
      const cell = cellFor(column)
      change(cell, player, 1)
      // One below the best so far keeps equal moves exact, so ties can be broken at random.
      const result = -search(depth - 1, -Infinity, -(top - 1), other(player))
      change(cell, player, -1)
      if (result > top) { top = result; picks = [column] }
      else if (result === top) picks.push(column)
    }
    return picks[Math.floor(random() * picks.length)]
  }
  return { open, wins, best }
}
const other = (player: FourPlayer): FourPlayer => player === 0 ? 1 : 0

/** -1 when the board is full. */
export function chooseColumn(cells: Readonly<FourCells>, player: FourPlayer, level: FourLevel, random: () => number = Math.random): number {
  const board = position(cells, level === 'expert')
  const free = ORDER.filter(board.open)
  if (!free.length) return -1
  const winning = free.find(column => board.wins(column, player))
  if (winning !== undefined) return winning
  if (level !== 'easy') return board.best(player, DEPTH[level], random)
  const threat = free.find(column => board.wins(column, other(player)))
  if (threat !== undefined && random() < .6) return threat
  // Casual: any column, leaning towards the middle.
  const weighted = free.flatMap(column => Array<number>(4 - Math.abs(column - 3)).fill(column))
  return weighted[Math.floor(random() * weighted.length)]
}
