import { describe, expect, it } from 'vitest'
import { dropDisc, fourOutcome, newFourCells } from './four-rules.ts'
import type { FourCells } from './four-rules.ts'

const at = (row: number, column: number) => row * 7 + column
const filled = (cells: number[], player: 0 | 1 = 0, board: FourCells = newFourCells()) => board.map((old, i) => cells.includes(i) ? player : old)

describe('dropping', () => {
  it('stacks from the bottom and refuses a full or unknown column without changing the board', () => {
    let cells = newFourCells()
    for (let i = 0; i < 6; i++) {
      const move = dropDisc(cells, 3, (i % 2) as 0 | 1)!
      expect(move.cell).toBe(at(5 - i, 3))
      cells = move.cells
    }
    const before = [...cells]
    for (const column of [3, -1, 7, 1.5]) expect(dropDisc(cells, column, 0)).toBeNull()
    expect(cells).toEqual(before)
  })
})

describe('outcome', () => {
  it('finds a line in every direction, wherever it sits', () => {
    for (let row = 0; row < 6; row++) for (let column = 0; column < 7; column++) {
      for (const [down, across] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
        const spots = [0, 1, 2, 3].map(i => [row + down * i, column + across * i])
        if (spots.some(([r, c]) => r > 5 || c < 0 || c > 6)) continue
        const line = spots.map(([r, c]) => at(r, c)).sort((a, b) => a - b)
        expect(fourOutcome(filled(line, 1))).toEqual({ winner: 1, line })
        expect(fourOutcome(filled(line.slice(1), 1))).toBeNull()
      }
    }
  })

  it('does not wrap a line around the edge of the board', () => {
    expect(fourOutcome(filled([4, 5, 6, 7]))).toBeNull()
    expect(fourOutcome(filled([at(0, 5), at(1, 6), at(3, 0), at(4, 1)]))).toBeNull()
    expect(fourOutcome(filled([at(0, 1), at(1, 0), at(1, 6), at(2, 5)]))).toBeNull()
  })

  it('returns the whole of a five and of two lines made at once', () => {
    const five = [0, 1, 2, 3, 4].map(c => at(5, c))
    expect(fourOutcome(filled(five))).toEqual({ winner: 0, line: five })
    const both = [...new Set([...five.slice(0, 4), at(2, 0), at(3, 0), at(4, 0)])].sort((a, b) => a - b)
    expect(fourOutcome(filled(both))).toEqual({ winner: 0, line: both })
  })

  it('calls a full board with no line a draw', () => {
    const cells = Array.from({ length: 42 }, (_, i) => ((Math.floor((i % 7) / 2) + Math.floor(i / 7)) % 2) as 0 | 1)
    expect(fourOutcome(cells)).toBe('draw')
    expect(fourOutcome(cells.map((c, i) => i === 0 ? null : c))).toBeNull()
  })
})
