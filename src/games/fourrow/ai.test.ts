import { describe, expect, it } from 'vitest'
import { dropDisc, fourOutcome, newFourCells } from '../four-rules'
import type { FourPlayer } from '../four-rules'
import { chooseColumn } from './ai'
import type { FourLevel } from './ai'

const seeded = (seed: number) => () => (seed = seed * 48271 % 2147483647) / 2147483647
// Columns dropped in turn, player 0 first.
const after = (...columns: number[]) => columns.reduce((cells, column, i) => dropDisc(cells, column, (i % 2) as FourPlayer)!.cells, newFourCells())
const levels: FourLevel[] = ['easy', 'clever', 'expert']

describe('four in a row computer', () => {
  it('takes a win at every level, even when it could block instead', () => {
    for (const level of levels) expect(chooseColumn(after(0, 6, 0, 6, 0, 6), 0, level, seeded(3))).toBe(0)
  })

  it('blocks at Clever and Expert, while Easy sometimes misses', () => {
    const threat = after(2, 2, 3, 3, 4) // open at both ends: column 2 or 6 must be taken
    const vertical = after(0, 3, 0, 3, 0)
    for (const level of ['clever', 'expert'] as const) for (let seed = 1; seed < 6; seed++) {
      expect(chooseColumn(vertical, 1, level, seeded(seed))).toBe(0)
      expect([1, 5]).toContain(chooseColumn(threat, 1, level, seeded(seed)))
    }
    const random = seeded(11)
    const blocks = Array.from({ length: 100 }, () => chooseColumn(vertical, 1, 'easy', random)).filter(column => column === 0).length
    expect(blocks).toBeGreaterThan(40)
    expect(blocks).toBeLessThan(90)
  })

  it('only ever plays columns with room, and reports a full board', () => {
    for (const level of levels) {
      const random = seeded(5)
      let cells = newFourCells()
      for (let turn = 0; !fourOutcome(cells); turn++) {
        const move = dropDisc(cells, chooseColumn(cells, (turn % 2) as FourPlayer, level, random), (turn % 2) as FourPlayer)
        expect(move).not.toBeNull()
        cells = move!.cells
      }
    }
    expect(chooseColumn(Array(42).fill(0), 0, 'expert')).toBe(-1)
  })

  it('beats Easy as Expert from either side', { timeout: 30_000 }, () => {
    let wins = 0
    for (let game = 0; game < 10; game++) {
      const random = seeded(game + 100)
      let cells = newFourCells()
      let player = (game % 2) as FourPlayer
      while (!fourOutcome(cells)) {
        cells = dropDisc(cells, chooseColumn(cells, player, player === 0 ? 'expert' : 'easy', random), player)!.cells
        player = player === 0 ? 1 : 0
      }
      const outcome = fourOutcome(cells)
      if (outcome !== 'draw' && outcome!.winner === 0) wins++
    }
    expect(wins).toBeGreaterThanOrEqual(9)
  })
})
