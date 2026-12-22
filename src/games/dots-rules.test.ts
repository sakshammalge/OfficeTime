import { describe, expect, it } from 'vitest'
import { DOTS_SIZES, boxEdges, dotsOver, dotsScores, drawLine, dropSlot, edgeBoxes, edgeCount, newDots } from './dots-rules.ts'
import type { DotsState } from './dots-rules.ts'

const draw = (state: DotsState, ...edges: number[]) => edges.reduce((s, edge) => drawLine(s, edge)!, state)

describe('numbering', () => {
  it('gives every edge one or two boxes that list it back, for every size', () => {
    for (const n of Object.values(DOTS_SIZES)) {
      expect(edgeCount(n)).toBe(2 * n * (n + 1))
      const seen = Array<number>(edgeCount(n)).fill(0)
      for (let box = 0; box < n * n; box++) for (const edge of boxEdges(n, box)) {
        expect(edgeBoxes(n, edge)).toContain(box)
        seen[edge]++
      }
      expect(seen).toEqual(seen.map((_, edge) => edgeBoxes(n, edge).length))
      expect(seen.filter(count => count === 1)).toHaveLength(4 * n)
      expect(seen.every(count => count === 1 || count === 2)).toBe(true)
    }
    expect(boxEdges(3, 0)).toEqual([0, 3, 12, 13])
    expect(boxEdges(3, 8)).toEqual([8, 11, 22, 23])
  })
})

describe('turns', () => {
  it('passes the turn on unless a box closes, and scores two boxes with one line', () => {
    let s = draw(newDots(3, 2), 0, 3, 12) // box 0 has three sides
    expect(s.turn).toBe(1)
    s = draw(s, 1, 4, 14) // box 1 has three sides, and they share edge 13
    expect(s.turn).toBe(0)
    s = draw(s, 13)
    expect(s).toMatchObject({ turn: 0, boxes: [0, 0, null, null, null, null, null, null, null] })
    expect(dotsScores(s)).toEqual([2, 0])
  })

  it('refuses taken and unknown edges', () => {
    const s = draw(newDots(3, 2), 5)
    for (const edge of [5, -1, 24, 2.5]) expect(drawLine(s, edge)).toBeNull()
  })

  it('skips slots that left, including the one whose turn it is', () => {
    let s = dropSlot(newDots(3, 4), 1)
    expect(s.turn).toBe(0)
    s = draw(s, 0)
    expect(s.turn).toBe(2)
    s = dropSlot(s, 2)
    expect(s.turn).toBe(3)
    expect(draw(s, 1).turn).toBe(0)
  })

  it('always ends with every box owned', () => {
    for (const n of Object.values(DOTS_SIZES)) for (let players = 2; players <= 6; players++) {
      let s = newDots(n, players, players - 1)
      // a fixed scattered order: 37 shares no factor with any edge count
      for (let i = 0; i < edgeCount(n); i++) {
        expect(dotsOver(s)).toBe(false)
        s = drawLine(s, (i * 37) % edgeCount(n))!
      }
      expect(dotsOver(s)).toBe(true)
      expect(dotsScores(s).reduce((a, b) => a + b)).toBe(n * n)
    }
  })
})
