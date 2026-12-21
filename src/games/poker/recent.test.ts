import { expect, it } from 'vitest'
import { RECENT_MAX, remember, summarize } from './recent'
import { view } from './test-utils'

const done = (handId: number) => view({ phase: 'complete', handId, result: { handId, showdown: true, board: ['2c', '7d', 'Jh', 'Ks', '3d'], uncalled: null,
  pots: [{ amount: 100, winners: [{ seat: 1, name: 'Bea', amount: 100, hand: 'Pair of kings' }] }], revealed: [{ seat: 1, name: 'Bea', cards: ['Kd', '4c'], hand: 'Pair of kings', best: ['Kd', 'Ks', 'Jh', '7d', '4c'] }] } })
it('summarizes a result with winners, board and shown hands', () => {
  expect(summarize(done(3))).toEqual({ handId: 3, board: ['2c', '7d', 'Jh', 'Ks', '3d'], pot: 100, winners: [{ name: 'Bea', amount: 100, hand: 'Pair of kings' }], shown: [{ name: 'Bea', cards: ['Kd', '4c'], hand: 'Pair of kings' }] })
  expect(summarize(view())).toBeNull()
})
it('keeps the newest first, without repeats, and at most twenty', () => {
  let list = remember([], summarize(done(1))!)
  list = remember(list, summarize(done(1))!)
  expect(list).toHaveLength(1)
  for (let id = 2; id < 30; id++) list = remember(list, summarize(done(id))!)
  expect(list).toHaveLength(RECENT_MAX)
  expect(list[0].handId).toBe(29)
})
