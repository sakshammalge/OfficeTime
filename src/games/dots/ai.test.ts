import { describe, expect, it } from 'vitest'
import { DOTS_SIZES, boxEdges, dotsOver, dotsScores, drawLine, newDots, type DotsState } from '../dots-rules'
import { chooseEdge, type DotsLevel } from './ai'

function seeded(seed: number) {
  return () => {
    seed = seed + 0x6d2b79f5 | 0
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}
const drawn = (n: number, lines: number[], players = 2, turn = 0) => {
  const state = newDots(n, players, turn)
  for (const edge of lines) state.edges[edge] = 1
  return state
}

function finish(n: number, levels: DotsLevel[], seed: number, first = 0) {
  const random = seeded(seed)
  let state: DotsState = newDots(n, levels.length, first)
  while (!dotsOver(state)) {
    const next = drawLine(state, chooseEdge(state, levels[state.turn], random))
    expect(next).not.toBeNull()
    state = next!
  }
  return dotsScores(state)
}
/** Wins for the first level against the second, half the games starting second. */
function series(n: number, one: DotsLevel, two: DotsLevel, games: number) {
  let wins = 0
  let losses = 0
  for (let game = 0; game < games; game++) {
    const [mine, theirs] = finish(n, [one, two], game + 1, game % 2)
    if (mine > theirs) wins++
    else if (theirs > mine) losses++
  }
  return { wins, losses }
}

describe('dots computer', () => {
  // Box 0 of a 3 by 3 board has three sides.
  const [top, bottom, left, right] = boxEdges(3, 0)

  it('takes a free box, and Easy only half the time', () => {
    const state = drawn(3, [top, bottom, left])
    for (const level of ['clever', 'expert'] as const) expect(chooseEdge(state, level, seeded(1))).toBe(right)
    expect(chooseEdge(state, 'easy', () => .2)).toBe(right)
    expect(chooseEdge(state, 'easy', () => .99)).not.toBe(right)
  })

  it('avoids drawing a third side while it can', () => {
    for (let seed = 0; seed < 40; seed++) {
      for (const level of ['clever', 'expert'] as const) {
        const edge = chooseEdge(drawn(3, [top, left]), level, seeded(seed))
        expect([bottom, right]).not.toContain(edge)
      }
    }
  })

  it('keeps control with a double-cross in a pair, but not in a crowd', () => {
    // Every horizontal line drawn: three rows, each a chain of three. The top one is opened at its left end.
    const walls = Array.from({ length: 12 }, (_, edge) => edge)
    const eaten = drawLine(drawn(3, [...walls, boxEdges(3, 0)[2]]), boxEdges(3, 0)[3])!
    expect(eaten.boxes[0]).toBe(0)
    const take = boxEdges(3, 1)[3]
    expect(chooseEdge(eaten, 'expert', seeded(1))).toBe(boxEdges(3, 2)[3])
    expect(chooseEdge(eaten, 'clever', seeded(1))).toBe(take)
    expect(chooseEdge({ ...eaten, players: 3, active: [true, true, true] }, 'expert', seeded(1))).toBe(take)
  })

  it('finishes legal games for 2 to 6 players on every size', () => {
    for (const n of Object.values(DOTS_SIZES)) {
      for (let players = 2; players <= 6; players++) {
        for (const level of ['easy', 'clever', 'expert'] as const) {
          const scores = finish(n, Array<DotsLevel>(players).fill(level), n * players)
          expect(scores.reduce((sum, score) => sum + score)).toBe(n * n)
        }
      }
    }
  })

  it('ranks the levels over seeded games', () => {
    for (const n of [3, 5]) {
      const overEasy = series(n, 'expert', 'easy', 60)
      expect(overEasy.wins).toBeGreaterThan(48)
      const overClever = series(n, 'expert', 'clever', 100)
      expect(overClever.wins).toBeGreaterThan(overClever.losses * 1.5)
    }
  })
})
