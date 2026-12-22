// Four in a Row. A board is a flat list of 42 cells, row 0 at the top; a cell holds the player who filled it.
export const FOUR_COLUMNS = 7
export const FOUR_ROWS = 6
export type FourPlayer = 0 | 1
export type FourCells = (FourPlayer | null)[]
export type FourOutcome = { winner: FourPlayer; line: number[] } | 'draw' | null

export const newFourCells = (): FourCells => Array<FourPlayer | null>(FOUR_COLUMNS * FOUR_ROWS).fill(null)

/** Null when the column is full or off the board. */
export function dropDisc(cells: readonly (FourPlayer | null)[], column: number, player: FourPlayer): { cells: FourCells; cell: number } | null {
  if (!Number.isInteger(column) || column < 0 || column >= FOUR_COLUMNS) return null
  for (let row = FOUR_ROWS - 1; row >= 0; row--) {
    const cell = row * FOUR_COLUMNS + column
    if (cells[cell] !== null) continue
    const next = [...cells]
    next[cell] = player
    return { cells: next, cell }
  }
  return null
}

const directions = [[0, 1], [1, 0], [1, 1], [1, -1]] as const

/** `line` holds every cell of every winning run, so five in a row or two lines at once light up whole. */
export function fourOutcome(cells: readonly (FourPlayer | null)[]): FourOutcome {
  const at = (row: number, column: number) => row >= 0 && row < FOUR_ROWS && column >= 0 && column < FOUR_COLUMNS ? cells[row * FOUR_COLUMNS + column] : null
  let winner: FourPlayer | null = null
  const line = new Set<number>()
  for (let row = 0; row < FOUR_ROWS; row++) for (let column = 0; column < FOUR_COLUMNS; column++) {
    const player = at(row, column)
    if (player === null || (winner !== null && player !== winner)) continue
    for (const [down, across] of directions) {
      const run = [0, 1, 2, 3].every(i => at(row + down * i, column + across * i) === player)
      if (!run) continue
      winner = player
      for (let i = 0; i < 4; i++) line.add((row + down * i) * FOUR_COLUMNS + column + across * i)
    }
  }
  if (winner !== null) return { winner, line: [...line].sort((a, b) => a - b) }
  return cells.every(cell => cell !== null) ? 'draw' : null
}
