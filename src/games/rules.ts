export type Direction = 'up' | 'down' | 'left' | 'right'
export type Point = { x: number; y: number }

export function shuffled<T>(items: readonly T[], random = Math.random): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export function canFlipCard(index: number, selected: number[], matched: number[], locked: boolean) {
  return !locked && !selected.includes(index) && !matched.includes(index)
}

export const opposite: Record<Direction, Direction> = {
  up: 'down', down: 'up', left: 'right', right: 'left',
}
export function queueSnakeDirection(current: Direction, queued: Direction | null, next: Direction) {
  if (queued || next === opposite[current]) return queued
  return next
}
const vectors: Record<Direction, Point> = {
  up: { x: 0, y: -1 }, down: { x: 0, y: 1 },
  left: { x: -1, y: 0 }, right: { x: 1, y: 0 },
}
export function freeFood(body: Point[], size: number, random = Math.random): Point | null {
  const free: Point[] = []
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!body.some(p => p.x === x && p.y === y)) free.push({ x, y })
    }
  }
  return free.length ? free[Math.floor(random() * free.length)] : null
}
export function stepSnake(body: Point[], direction: Direction, food: Point | null, size: number) {
  const vector = vectors[direction]
  const head = { x: body[0].x + vector.x, y: body[0].y + vector.y }
  const ate = !!food && head.x === food.x && head.y === food.y
  const solidBody = ate ? body : body.slice(0, -1)
  const dead = head.x < 0 || head.y < 0 || head.x >= size || head.y >= size
    || solidBody.some(p => p.x === head.x && p.y === head.y)
  return { body: dead ? body : [head, ...(ate ? body : body.slice(0, -1))], ate, dead }
}

export function mergeLine(line: number[]) {
  const compact = line.filter(Boolean)
  const result: number[] = []
  let score = 0
  for (let i = 0; i < compact.length; i++) {
    if (compact[i] === compact[i + 1]) {
      const merged = compact[i] * 2
      result.push(merged)
      score += merged
      i++
    } else result.push(compact[i])
  }
  while (result.length < line.length) result.push(0)
  return { line: result, score }
}
export function movePuzzle(board: number[], direction: Direction) {
  const next = [...board]
  let score = 0
  for (let row = 0; row < 4; row++) {
    const indices = Array.from({ length: 4 }, (_, column) => {
      if (direction === 'left') return row * 4 + column
      if (direction === 'right') return row * 4 + 3 - column
      if (direction === 'up') return column * 4 + row
      return (3 - column) * 4 + row
    })
    const merged = mergeLine(indices.map(index => board[index]))
    indices.forEach((index, i) => { next[index] = merged.line[i] })
    score += merged.score
  }
  return { board: next, score, changed: next.some((value, i) => value !== board[i]) }
}
export function spawnTile(board: number[], random = Math.random): number[] {
  const free = board.map((v, i) => v === 0 ? i : -1).filter(i => i !== -1)
  if (!free.length) return board
  const result = [...board]
  result[free[Math.floor(random() * free.length)]] = random() < 0.9 ? 2 : 4
  return result
}
export function puzzleOver(board: number[]) {
  return (['left', 'right', 'up', 'down'] as Direction[]).every(d => !movePuzzle(board, d).changed)
}

export function typingScore(target: string, value: string, elapsedMs: number) {
  let correct = 0
  for (let i = 0; i < value.length; i++) if (value[i] === target[i]) correct++
  return {
    wpm: elapsedMs > 0 ? Math.round((correct / 5) / (elapsedMs / 60000)) : 0,
    accuracy: value.length ? Math.round(correct / value.length * 100) : 100,
    correct,
  }
}
export function sprintRemaining(deadline: number, now: number) {
  return Math.max(0, deadline - now)
}

export type Mark = 'X' | 'O' | null
export type Outcome = 'X' | 'O' | 'draw' | null
export const winningLines = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6],
]
export function ticOutcome(board: Mark[]): Outcome {
  for (const [a, b, c] of winningLines) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) return board[a]
  }
  return board.every(Boolean) ? 'draw' : null
}
function minimax(board: Mark[], turn: 'X' | 'O', depth: number): number {
  const result = ticOutcome(board)
  if (result === 'O') return 10 - depth
  if (result === 'X') return depth - 10
  if (result === 'draw') return 0
  const scores = board.flatMap((mark, i) => {
    if (mark) return []
    const next = [...board]
    next[i] = turn
    return [minimax(next, turn === 'O' ? 'X' : 'O', depth + 1)]
  })
  return turn === 'O' ? Math.max(...scores) : Math.min(...scores)
}
export function computerMove(board: Mark[]): number {
  if (ticOutcome(board)) return -1
  let best = -Infinity
  let move = -1
  // Center/corners first makes equally optimal moves feel more intentional.
  for (const i of [4, 0, 2, 6, 8, 1, 3, 5, 7]) {
    if (board[i]) continue
    const next = [...board]
    next[i] = 'O'
    const score = minimax(next, 'X', 0)
    if (score > best) { best = score; move = i }
  }
  return move
}

export function normalizeHangmanWord(input: string): { word: string; error?: never } | { error: string; word?: never } {
  const word = input.trim().replace(/ +/g, ' ').toUpperCase()
  const letters = word.replace(/[^A-Z]/g, '').length
  if (!/^[A-Z -]+$/.test(word) || letters < 2 || letters > 50) {
    return { error: 'Enter 2-50 English letters. Spaces and hyphens are allowed; other characters are not.' }
  }
  return { word }
}

export function hangmanProgress(word: string, guesses: readonly string[]) {
  const letters = [...new Set(guesses.map(letter => letter.toUpperCase()).filter(letter => /^[A-Z]$/.test(letter)))]
  const wrong = letters.filter(letter => !word.includes(letter))
  const mask = [...word].map(letter => /[A-Z]/.test(letter) && !letters.includes(letter) ? '_' : letter)
  const outcome = !mask.includes('_') ? 'solved' : wrong.length >= 6 ? 'lost' : 'playing'
  return { mask, wrong, outcome }
}

export const battleshipFleet = [
  { id: 'carrier', name: 'Carrier', length: 5 },
  { id: 'battleship', name: 'Battleship', length: 4 },
  { id: 'cruiser', name: 'Cruiser', length: 3 },
  { id: 'submarine', name: 'Submarine', length: 3 },
  { id: 'destroyer', name: 'Destroyer', length: 2 },
] as const
export type ShipId = typeof battleshipFleet[number]['id']
export type ShipPlacement = { id: ShipId; cells: number[] }

export function shipFootprint(start: number, length: number, vertical: boolean) {
  if (!Number.isInteger(start) || start < 0 || start >= 100 || !Number.isInteger(length) || length < 1 ||
    (vertical ? Math.floor(start / 10) : start % 10) + length > 10) {
    return { cells: [] as number[], error: 'The ship must fit entirely inside the board.' }
  }
  return { cells: Array.from({ length }, (_, i) => start + i * (vertical ? 10 : 1)), error: '' }
}

export function placeShip(fleet: readonly ShipPlacement[], id: ShipId, start: number, vertical: boolean) {
  const definition = battleshipFleet.find(ship => ship.id === id)!
  const footprint = shipFootprint(start, definition.length, vertical)
  if (footprint.error) return { fleet: [...fleet], error: footprint.error }
  const others = fleet.filter(ship => ship.id !== id)
  if (others.some(ship => ship.cells.some(cell => footprint.cells.includes(cell)))) {
    return { fleet: [...fleet], error: 'Ships cannot overlap. Choose another starting square or rotate the ship.' }
  }
  return { fleet: [...others, { id, cells: footprint.cells }], error: '' }
}

export function fleetReady(fleet: readonly ShipPlacement[]) {
  const cells = fleet.flatMap(ship => ship.cells)
  return fleet.length === 5 && new Set(cells).size === 17 && battleshipFleet.every(definition => {
    const matches = fleet.filter(ship => ship.id === definition.id)
    if (matches.length !== 1 || matches[0].cells.length !== definition.length) return false
    const actual = matches[0].cells
    return [false, true].some(vertical => {
      const expected = shipFootprint(actual[0], definition.length, vertical)
      return !expected.error && expected.cells.every((cell, index) => cell === actual[index])
    })
  })
}

export function fireShot(fleet: readonly ShipPlacement[], shots: readonly number[], target: number) {
  const unchanged = { shots: [...shots], hit: false, sunk: null as ShipId | null, won: false }
  if (!Number.isInteger(target) || target < 0 || target >= 100) return { ...unchanged, error: 'Choose a square inside the board.' }
  if (shots.includes(target)) return { ...unchanged, error: 'You already fired at that square. Choose an untried target.' }
  if (!fleetReady(fleet)) return { ...unchanged, error: 'Both fleets must be completely placed before firing.' }
  const next = [...shots, target]
  const hit = fleet.find(ship => ship.cells.includes(target))
  const sunk = hit && hit.cells.every(cell => next.includes(cell)) ? hit.id : null
  return {
    shots: next, hit: !!hit, sunk,
    won: fleet.every(ship => ship.cells.every(cell => next.includes(cell))), error: '',
  }
}
