import { describe, expect, it } from 'vitest'
import { decide, equity, newStyle, preflopStrength } from './bot.ts'
import { act, addPlayer, createTable, legalActions, startHand, viewFor } from './engine.ts'
import type { TableState } from './engine.ts'

function rng(seed: number) {
  let a = seed
  return (n: number) => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n)
  }
}

describe('hand strength', () => {
  it('ranks starting hands sensibly', () => {
    expect(preflopStrength(['Ah', 'Ad'])).toBe(1)
    expect(preflopStrength(['Ah', 'Kh'])).toBeGreaterThan(preflopStrength(['Ah', 'Kd']))
    expect(preflopStrength(['7h', '2d'])).toBeLessThan(0.2)
    expect(preflopStrength(['9h', '9d'])).toBeGreaterThan(preflopStrength(['Ah', 'Td']))
    expect(preflopStrength(['Jh', 'Th'])).toBeGreaterThan(preflopStrength(['Jh', '4d']))
  })

  it('estimates equity from unseen cards only, within a time budget', () => {
    const r = rng(1)
    const strong = equity(['Ah', 'Ad'], ['As', '7c', '2d'], 1, r)
    const weak = equity(['7h', '2d'], ['Ks', 'Qc', 'Jd'], 3, r)
    expect(strong).toBeGreaterThan(0.9)
    expect(weak).toBeLessThan(0.15)
    const started = performance.now()
    equity(['Kh', 'Qd'], [], 7, r)
    expect(performance.now() - started).toBeLessThan(60)
  })
})

describe('decisions', () => {
  it('always return a legal action quickly, from the player view alone', () => {
    const r = rng(11)
    const times: number[] = []
    let raises = 0
    let folds = 0
    for (let hand = 0; hand < 150; hand++) {
      let s: TableState = createTable({ code: 'ABCDEF' })
      const players = 2 + r(7)
      for (let i = 0; i < players; i++) {
        const added = addPlayer(s, { name: `B${i}`, isBot: true })
        if (!added.ok) throw new Error('full')
        s = added.state
        s.seats[i]!.stack = 30 + r(3000)
      }
      const started = startHand(s, r)
      if (!started.ok) throw new Error('start')
      s = started.state
      const styles = Array.from({ length: players }, () => newStyle(r))
      for (let i = 0; i < 200 && s.turn !== null; i++) {
        const seat = s.turn
        const view = viewFor(s, seat)
        const began = performance.now()
        const action = decide(view, r, styles[seat])
        times.push(performance.now() - began)
        expect(action).not.toBeNull()
        const legal = legalActions(s, seat)!
        if (action!.type === 'raise') { raises++; expect(action!.to).toBeGreaterThanOrEqual(legal.minRaiseTo); expect(action!.to).toBeLessThanOrEqual(legal.maxRaiseTo) }
        if (action!.type === 'fold') folds++
        const result = act(s, seat, action!)
        if (!result.ok) throw new Error(`${result.error.code} ${JSON.stringify(action)}`)
        s = result.state
      }
      expect(s.phase).toBe('complete')
    }
    // the 95th percentile, so one scheduler pause on a busy machine does not fail the run
    expect(times.sort((a, b) => a - b)[Math.floor(times.length * 0.95)]).toBeLessThan(25)
    expect(raises).toBeGreaterThan(50)
    expect(folds).toBeGreaterThan(50)
  })

  it('returns null when it is not the bot turn', () => {
    let s = createTable({ code: 'ABCDEF' })
    for (let i = 0; i < 2; i++) { const added = addPlayer(s, { name: `B${i}`, isBot: true }); if (added.ok) s = added.state }
    const started = startHand(s, rng(3))
    if (!started.ok) throw new Error('start')
    const other = 1 - started.state.turn!
    expect(decide(viewFor(started.state, other), rng(1), newStyle(rng(2)))).toBeNull()
    expect(decide(viewFor(started.state, null), rng(1), newStyle(rng(2)))).toBeNull()
  })
})
