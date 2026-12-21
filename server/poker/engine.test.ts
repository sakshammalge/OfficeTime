import { describe, expect, it } from 'vitest'
import { createDeck } from './cards.ts'
import type { RandomInt } from './cards.ts'
import {
  act, addPlayer, canStartHand, createTable, eligibleSeats, legalActions, rebuy, removePlayer, setConnected, setHost, setSittingOut, showCards, startHand, timeoutAction, viewFor,
} from './engine.ts'
import type { Action, Outcome, TableState } from './engine.ts'

type Rand = () => number
function mulberry32(seed: number): Rand {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const seeded = (r: Rand): RandomInt => n => Math.floor(r() * n)
const first: RandomInt = () => 0

const must = (result: Outcome): TableState => {
  if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`)
  return result.state
}
const isLive = (s: TableState) => ['preflop', 'flop', 'turn', 'river'].includes(s.phase)
const chips = (s: TableState) => s.seats.reduce((sum, p) => sum + (p ? p.stack + p.committed : 0), 0)
const stacks = (s: TableState) => s.seats.map(p => p?.stack ?? null)
const go = (s: TableState, seat: number, type: Action['type'], to?: number) => must(act(s, seat, type === 'raise' ? { type, to: to! } : { type } as Action))
const err = (result: Outcome) => (result.ok ? 'ok' : result.error.code)

function table(sizes: number[], options: { smallBlind?: number; bigBlind?: number; maxSeats?: number } = {}) {
  let s = createTable({ code: 'ABCDEF', maxSeats: Math.max(2, sizes.length), ...options })
  sizes.forEach((stack, i) => {
    const added = addPlayer(s, { name: `P${i}` })
    if (!added.ok) throw new Error('table full')
    s = added.state
    s.seats[i]!.stack = stack
  })
  return s
}

// Deals with a fixed shuffle, then arranges chosen hole cards and board (in the order they will be dealt).
function rig(state: TableState, holes: Record<number, string[]> = {}, board: string[] = []) {
  const s = structuredClone(state)
  const used = new Set([...Object.values(holes).flat(), ...board])
  const free = createDeck().filter(card => !used.has(card))
  s.seats.forEach((p, i) => { if (p?.inHand) p.cards = holes[i] ?? [free.pop()!, free.pop()!] })
  if (board.length === 5) {
    const burn = [free.pop()!, free.pop()!, free.pop()!]
    s.deck = [...free, board[4], burn[2], board[3], burn[1], board[2], board[1], board[0], burn[0]]
  } else s.deck = free
  return s
}
const start = (s: TableState, holes: Record<number, string[]> = {}, board: string[] = []) => rig(must(startHand(s, first)), holes, board)
const BOARD = ['2c', '7d', '9h', 'Js', '3c']

function checkDown(s: TableState) {
  while (isLive(s)) {
    const seat = s.turn!
    s = go(s, seat, legalActions(s, seat)!.canCheck ? 'check' : 'call')
  }
  return s
}

describe('seating and button', () => {
  it('heads-up: the button posts the small blind, acts first preflop and last afterwards', () => {
    let s = start(table([1000, 1000]))
    expect([s.button, s.smallBlindSeat, s.bigBlindSeat, s.turn]).toEqual([0, 0, 1, 0])
    expect([s.seats[0]!.bet, s.seats[1]!.bet]).toEqual([10, 20])
    expect(legalActions(s, 0)).toEqual({ canCheck: false, callAmount: 10, canRaise: true, minRaiseTo: 40, maxRaiseTo: 1000 })
    expect(legalActions(s, 1)).toBeNull()
    s = go(s, 0, 'call')
    expect([s.phase, s.turn]).toEqual(['preflop', 1])
    expect(legalActions(s, 1)).toEqual({ canCheck: true, callAmount: 0, canRaise: true, minRaiseTo: 40, maxRaiseTo: 1000 })
    s = go(s, 1, 'check')
    expect([s.phase, s.board.length, s.turn]).toEqual(['flop', 3, 1])
    s = go(s, 1, 'check')
    expect(s.turn).toBe(0)
    s = go(s, 0, 'check')
    expect([s.phase, s.turn]).toEqual(['turn', 1])
    s = checkDown(s)
    expect(s.phase).toBe('complete')
    expect(chips(s)).toBe(2000)
    s = start(s)
    expect([s.button, s.smallBlindSeat, s.bigBlindSeat, s.turn]).toEqual([1, 1, 0, 1])
  })

  it('three-handed: button, small blind, big blind, then under the gun; postflop starts left of the button', () => {
    let s = start(table([1000, 1000, 1000]))
    expect([s.button, s.smallBlindSeat, s.bigBlindSeat, s.turn]).toEqual([0, 1, 2, 0])
    s = go(s, 0, 'call')
    s = go(s, 1, 'call')
    expect(s.turn).toBe(2)
    s = go(s, 2, 'check')
    expect([s.phase, s.turn, s.currentBet]).toEqual(['flop', 1, 0])
    s = checkDown(s)
    s = start(s)
    expect([s.button, s.smallBlindSeat, s.bigBlindSeat, s.turn]).toEqual([1, 2, 0, 1])
  })

  it('skips empty, sitting-out and broke seats when moving the button', () => {
    let s = table([1000, 1000, 1000, 1000])
    s = must(setSittingOut(s, 1, true))
    s.seats[2]!.stack = 0
    expect(eligibleSeats(s)).toEqual([0, 3])
    s = start(s)
    expect([s.button, s.smallBlindSeat, s.bigBlindSeat]).toEqual([0, 0, 3])
    expect(s.seats[1]!.inHand).toBe(false)
    expect(s.seats[1]!.cards).toEqual([])
    s = checkDown(s)
    s = start(s)
    expect([s.button, s.bigBlindSeat]).toEqual([3, 0])
  })

  it('short stacks post what they have while the bet to call stays the full big blind', () => {
    let s = start(table([1000, 5, 1000]))
    expect([s.seats[1]!.bet, s.seats[1]!.allIn, s.seats[2]!.bet, s.currentBet]).toEqual([5, true, 20, 20])
    expect(legalActions(s, 0)!.callAmount).toBe(20)
    s = start(table([1000, 1000, 12]))
    expect([s.seats[2]!.bet, s.seats[2]!.allIn, s.currentBet]).toEqual([12, true, 20])
    s = go(s, 0, 'call')
    s = go(s, 1, 'call')
    expect([s.phase, s.turn, s.seats[1]!.bet]).toEqual(['flop', 1, 0])
    expect(chips(s)).toBe(2012)
    expect(s.seats[2]!.allIn).toBe(true)
  })

  it('starts nothing during a hand or with fewer than two players', () => {
    expect(err(startHand(table([1000]), first))).toBe('notEnoughPlayers')
    expect(err(startHand(table([1000, 0]), first))).toBe('notEnoughPlayers')
    const s = start(table([1000, 1000]))
    expect(err(startHand(s, first))).toBe('handInProgress')
    expect(canStartHand(s)).toBe(false)
  })
})

describe('betting rules', () => {
  it('big blind gets its option and can raise after limpers', () => {
    let s = start(table([1000, 1000, 1000]))
    s = go(s, 0, 'call')
    s = go(s, 1, 'call')
    expect([s.phase, s.turn]).toEqual(['preflop', 2])
    expect(legalActions(s, 2)).toMatchObject({ canCheck: true, callAmount: 0, canRaise: true, minRaiseTo: 40 })
    s = go(s, 2, 'raise', 60)
    expect([s.phase, s.turn]).toEqual(['preflop', 0])
    s = go(s, 0, 'call')
    s = go(s, 1, 'call')
    expect([s.phase, s.board.length]).toEqual(['flop', 3])
  })

  it('enforces the minimum raise and tracks the last full raise size', () => {
    let s = start(table([1000, 1000, 1000]))
    expect(err(act(s, 0, { type: 'raise', to: 30 }))).toBe('belowMinimum')
    expect(err(act(s, 0, { type: 'raise', to: 20 }))).toBe('belowMinimum')
    s = go(s, 0, 'raise', 40)
    expect(legalActions(s, 1)).toMatchObject({ minRaiseTo: 60, callAmount: 30 })
    s = go(s, 1, 'raise', 100)
    expect(legalActions(s, 2)).toMatchObject({ minRaiseTo: 160, callAmount: 80 })
    expect(err(act(s, 2, { type: 'raise', to: 159 }))).toBe('belowMinimum')
    s = go(s, 2, 'raise', 160)
    expect(s.minRaise).toBe(60)
    expect(legalActions(s, 0)).toMatchObject({ minRaiseTo: 220, callAmount: 120 })
  })

  it('opening bets use the big blind as the minimum', () => {
    let s = start(table([1000, 1000]))
    s = go(go(s, 0, 'call'), 1, 'check')
    expect(legalActions(s, 1)).toMatchObject({ minRaiseTo: 20, canCheck: true })
    expect(err(act(s, 1, { type: 'raise', to: 19 }))).toBe('belowMinimum')
    s = go(s, 1, 'raise', 20)
    expect(s.seats[1]!.lastAction).toEqual({ kind: 'bet', amount: 20 })
    expect(legalActions(s, 0)).toMatchObject({ minRaiseTo: 40, callAmount: 20 })
  })

  it('an all-in below the minimum raise does not reopen raising for players who already acted', () => {
    let s = start(table([150, 1000, 1000, 1000, 1000]))
    expect([s.button, s.turn]).toEqual([0, 3])
    s = go(s, 3, 'raise', 100)
    s = go(s, 4, 'call')
    expect(legalActions(s, 0)).toMatchObject({ canRaise: true, minRaiseTo: 150, maxRaiseTo: 150 })
    s = go(s, 0, 'raise', 150) // +50 on a bet of 100: short of the 80 full raise
    expect([s.currentBet, s.minRaise, s.seats[0]!.allIn]).toEqual([150, 80, true])
    expect(legalActions(s, 1)).toMatchObject({ canRaise: true, minRaiseTo: 230 }) // has not acted yet
    s = go(s, 1, 'call')
    s = go(s, 2, 'call')
    expect(s.turn).toBe(3)
    expect(legalActions(s, 3)).toMatchObject({ canRaise: false, callAmount: 50 })
    expect(err(act(s, 3, { type: 'raise', to: 1000 }))).toBe('raiseNotAllowed')
    expect(err(act(s, 3, { type: 'raise', to: 230 }))).toBe('raiseNotAllowed')
    s = go(s, 3, 'call')
    expect(legalActions(s, 4)).toMatchObject({ canRaise: false, callAmount: 50 })
    s = go(s, 4, 'fold')
    expect(s.phase).toBe('flop')
  })

  it('cumulative short all-ins that add up to a full raise reopen the betting', () => {
    let s = start(table([130, 160, 190, 1000, 1000]))
    s = go(s, 3, 'raise', 100)
    s = go(s, 4, 'call')
    s = go(s, 0, 'raise', 130) // +30
    expect(legalActions(s, 1)).toMatchObject({ minRaiseTo: 160, maxRaiseTo: 160 })
    s = go(s, 1, 'raise', 160) // +30 more
    expect(legalActions(s, 2)).toMatchObject({ minRaiseTo: 190, maxRaiseTo: 190 })
    s = go(s, 2, 'raise', 190) // +30 more: 90 over the original 100, a full raise in total
    expect(s.turn).toBe(3)
    expect(s.minRaise).toBe(80)
    expect(legalActions(s, 3)).toMatchObject({ canRaise: true, minRaiseTo: 270, callAmount: 90 })
    expect(legalActions(s, 4)).toBeNull()
    s = go(s, 3, 'raise', 270)
    expect(legalActions(s, 4)).toMatchObject({ canRaise: true, minRaiseTo: 350 })
  })

  it('betting continues around a big blind who is already all-in', () => {
    let s = start(table([1000, 1000, 15]))
    expect(s.seats[2]!.allIn).toBe(true)
    s = go(s, 0, 'raise', 300)
    expect(err(act(s, 1, { type: 'check' }))).toBe('illegalAction')
    expect(legalActions(s, 1)).toMatchObject({ canRaise: true })
  })

  it('a player who can only call (the bet already covers their stack) cannot raise', () => {
    let s = start(table([1000, 100]))
    s = go(s, 0, 'raise', 100)
    expect(legalActions(s, 1)).toMatchObject({ canRaise: false, callAmount: 80 })
    expect(err(act(s, 1, { type: 'raise', to: 100 }))).toBe('raiseNotAllowed')
  })
})

describe('bets nobody can contest', () => {
  it('skips the decision when the opponent is all-in for less than the blind and nothing could be won back', () => {
    const s = must(startHand(table([1000, 10]), first))
    expect(s.seats[1]).toMatchObject({ allIn: true })
    expect(s.phase).toBe('complete')
    expect(s.turn).toBeNull()
    expect(s.board).toHaveLength(5)
    expect(chips(s)).toBe(1010)
  })

  it('only asks for the part of a bet that a live opponent has actually put in', () => {
    const s = start(table([1000, 15]))
    expect(s.turn).toBe(0)
    expect(legalActions(s, 0)).toMatchObject({ callAmount: 5, canRaise: false })
    expect(chips(go(s, 0, 'call'))).toBe(1015)
  })

  it('leaves normal cases alone when players are still to act behind', () => {
    let s = start(table([1000, 1000, 10]))
    expect(legalActions(s, 0)).toMatchObject({ callAmount: 20, canRaise: true })
    s = go(s, 0, 'call')
    expect(legalActions(s, 1)).toMatchObject({ callAmount: 10 })
    s = go(s, 1, 'call')
    expect([s.phase, s.turn]).toEqual(['flop', 1])
  })

  it('does not ask a raiser to call a bet that only a folded player made', () => {
    let s = start(table([1000, 1000, 1000]))
    s = go(s, 0, 'raise', 100)
    s = go(s, 1, 'fold')
    s = go(s, 2, 'fold')
    expect(s.phase).toBe('complete')
    expect(s.result!.uncalled).toEqual({ seat: 0, amount: 80 })
  })
})

describe('pots and showdown', () => {
  it('builds main and side pots with a folded contributor', () => {
    let s = start(table([100, 300, 600, 600]), { 0: ['Ah', 'Ad'], 1: ['Kh', 'Kd'], 2: ['Qh', 'Qd'], 3: ['4s', '5s'] }, BOARD)
    s = go(s, 3, 'raise', 60)
    s = go(s, 0, 'raise', 100)
    s = go(s, 1, 'raise', 300)
    s = go(s, 2, 'call')
    expect(s.phase).toBe('preflop')
    s = go(s, 3, 'fold')
    expect(s.phase).toBe('complete')
    expect(s.result!.showdown).toBe(true)
    expect(s.result!.pots).toEqual([
      { amount: 360, winners: [{ seat: 0, name: 'P0', amount: 360, hand: 'Pair of aces' }] },
      { amount: 400, winners: [{ seat: 1, name: 'P1', amount: 400, hand: 'Pair of kings' }] },
    ])
    expect(s.result!.uncalled).toBeNull()
    expect(s.result!.revealed.map(r => r.seat)).toEqual([0, 1, 2])
    expect(stacks(s)).toEqual([360, 400, 300, 540])
  })

  it('splits chips between levels when a folded player put in more than the short stack', () => {
    let s = start(table([100, 300, 600, 600]), { 0: ['Ah', 'Ad'], 1: ['Kh', 'Kd'], 2: ['Qh', 'Qd'], 3: ['4s', '5s'] }, BOARD)
    s = go(s, 3, 'raise', 200)
    s = go(s, 0, 'call') // all-in for 100
    s = go(s, 1, 'raise', 300)
    s = go(s, 2, 'call')
    s = go(s, 3, 'fold')
    expect(s.result!.pots.map(p => [p.amount, p.winners.map(w => w.seat)])).toEqual([[400, [0]], [500, [1]]])
    expect(stacks(s)).toEqual([400, 500, 300, 400])
    expect(chips(s)).toBe(1600)
  })

  it('returns an uncalled excess and still reveals the showdown', () => {
    let s = start(table([1000, 300]), { 0: ['Kh', 'Kd'], 1: ['Ah', 'Ad'] }, BOARD)
    s = go(s, 0, 'raise', 500)
    s = go(s, 1, 'call')
    expect(s.phase).toBe('complete')
    expect(s.board).toEqual(BOARD)
    expect(s.result!.uncalled).toEqual({ seat: 0, amount: 200 })
    expect(s.result!.pots).toEqual([{ amount: 600, winners: [{ seat: 1, name: 'P1', amount: 600, hand: 'Pair of aces' }] }])
    expect(stacks(s)).toEqual([700, 600])
  })

  it('runs out the board with no further betting once all but one are all-in', () => {
    let s = start(table([500, 500, 1000]), { 0: ['Ah', 'Ad'], 1: ['Kh', 'Kd'], 2: ['Qh', 'Qd'] }, BOARD)
    s = go(s, 0, 'raise', 500)
    s = go(s, 1, 'call')
    expect(s.phase).toBe('preflop')
    s = go(s, 2, 'call') // covers: nobody left to act against
    expect(s.phase).toBe('complete')
    expect(s.board).toHaveLength(5)
    expect(stacks(s)).toEqual([1500, 0, 500])
  })

  it('a win by everyone folding shows no cards and returns the uncalled bet', () => {
    let s = start(table([1000, 1000]), { 0: ['Kh', 'Kd'], 1: ['Ah', 'Ad'] })
    s = go(s, 0, 'raise', 60)
    s = go(s, 1, 'fold')
    expect(s.phase).toBe('complete')
    expect(s.result).toMatchObject({ showdown: false, revealed: [], uncalled: { seat: 0, amount: 40 } })
    expect(s.result!.pots).toEqual([{ amount: 40, winners: [{ seat: 0, name: 'P0', amount: 40, hand: null }] }])
    expect(stacks(s)).toEqual([1020, 980])
    const hidden: [number | null, string[]][] = [[0, ['"Ah"', '"Ad"']], [1, ['"Kh"', '"Kd"']], [null, ['"Ah"', '"Ad"', '"Kh"', '"Kd"']]]
    for (const [viewer, cards] of hidden) {
      const view = viewFor(s, viewer)
      expect(view.seats.every(seat => !seat || seat.cards === null)).toBe(true)
      for (const card of cards) expect(JSON.stringify(view)).not.toContain(card)
    }
  })

  it('splits odd chips starting from the first eligible seat left of the button', () => {
    let s = start(table([1000, 1000, 1000, 1000], { smallBlind: 5, bigBlind: 10 }), {
      0: ['2c', '3d'], 2: ['4c', '5d'], 3: ['6c', '8d'], 1: ['6d', '8c'],
    }, ['Ts', 'Js', 'Qs', 'Ks', 'As'])
    expect([s.button, s.turn]).toEqual([0, 3])
    s = go(s, 3, 'call')
    s = go(s, 0, 'call')
    s = go(s, 1, 'fold')
    s = go(s, 2, 'check')
    s = checkDown(s)
    expect(s.result!.pots).toHaveLength(1)
    expect(s.result!.pots[0].amount).toBe(35)
    expect(s.result!.pots[0].winners.map(w => [w.seat, w.amount])).toEqual([[2, 12], [3, 12], [0, 11]])
    expect(stacks(s)).toEqual([1001, 995, 1002, 1002])
  })

  it('splits a tied pot evenly when the amount divides', () => {
    let s = start(table([1000, 1000]), { 0: ['2c', '3d'], 1: ['4c', '5d'] }, ['Ts', 'Js', 'Qs', 'Ks', 'As'])
    s = checkDown(go(s, 0, 'call'))
    expect(stacks(s)).toEqual([1000, 1000])
    expect(s.result!.pots[0].winners.map(w => w.amount)).toEqual([20, 20])
  })

  it('pays side pots to different winners when the short stack wins the main pot only', () => {
    let s = start(table([100, 500, 500]), { 0: ['Ah', 'Ad'], 1: ['Kh', 'Kd'], 2: ['Qh', 'Qd'] }, BOARD)
    s = go(s, 0, 'raise', 100)
    s = go(s, 1, 'raise', 500)
    s = go(s, 2, 'call')
    expect(s.result!.pots.map(p => p.amount)).toEqual([300, 800])
    expect(stacks(s)).toEqual([300, 800, 0])
  })
})

describe('leaving, sitting out and rebuying', () => {
  it('leaving on your own turn folds you, passes the turn on and frees the seat after the hand', () => {
    let s = start(table([1000, 1000, 1000]))
    const seq = s.seq
    s = must(removePlayer(s, 0))
    expect(s.seats[0]).toMatchObject({ folded: true, leaving: true, connected: false })
    expect([s.turn, s.host]).toEqual([1, 1])
    expect(s.seq).toBeGreaterThan(seq)
    s = go(s, 1, 'call')
    s = go(s, 2, 'check')
    expect(s.phase).toBe('flop')
    s = checkDown(s)
    expect(s.seats[0]).toBeNull()
    expect(chips(s)).toBe(2000)
    expect(s.seats[1]).not.toBeNull()
  })

  it('leaving out of turn folds without disturbing whose turn it is', () => {
    let s = start(table([1000, 1000, 1000]))
    const seq = s.seq
    s = must(removePlayer(s, 2))
    expect([s.turn, s.seq, s.seats[2]!.folded]).toEqual([0, seq, true])
    s = go(s, 0, 'call')
    s = go(s, 1, 'call')
    expect([s.phase, s.turn]).toEqual(['flop', 1]) // no big blind option: the big blind has gone
    s = checkDown(s)
    expect(s.seats[2]).toBeNull()
    expect(chips(s)).toBe(2020) // the departed big blind's 20 stays in the pot
  })

  it('ends the hand when everyone else leaves', () => {
    let s = start(table([1000, 1000, 1000]))
    s = must(removePlayer(s, 2))
    s = must(removePlayer(s, 1))
    expect(s.phase).toBe('complete')
    expect(s.result).toMatchObject({ showdown: false, uncalled: null })
    expect(s.seats[1]).toBeNull()
    expect(s.seats[2]).toBeNull()
    expect(stacks(s)).toEqual([1030, null, null])
    expect(viewFor(s, 0).seats[0]!.cards).toBeNull()
  })

  it('leaving before the street closes still lets the others finish the round', () => {
    let s = start(table([1000, 1000, 1000]))
    s = go(s, 0, 'call')
    s = must(removePlayer(s, 1)) // small blind leaves out of turn
    expect(s.turn).toBe(2)
    s = go(s, 2, 'check')
    expect(s.phase).toBe('flop')
    expect(s.turn).toBe(2)
  })

  it('removes seats immediately between hands and moves the host to a human', () => {
    let s = table([1000, 1000, 1000], { maxSeats: 4 })
    s = must(addPlayer(s, { name: 'Bot', isBot: true }) as Outcome)
    expect(s.host).toBe(0)
    s = must(removePlayer(s, 0))
    expect([s.seats[0], s.host]).toEqual([null, 1])
    s = must(removePlayer(s, 1))
    s = must(removePlayer(s, 2))
    expect(s.host).toBeNull()
    expect(err(removePlayer(s, 5))).toBe('noSuchSeat')
    expect(err(setHost(s, 3))).toBe('noSuchSeat')
    expect(must(setHost(table([10, 10]), 1)).host).toBe(1)
  })

  it('players who join mid-hand wait for the next hand', () => {
    let s = start(table([1000, 1000], { maxSeats: 3 }))
    const joined = addPlayer(s, { name: 'Late' })
    expect(joined.ok).toBe(true)
    s = joined.ok ? joined.state : s
    expect(s.seats[2]).toMatchObject({ inHand: false, cards: [] })
    expect(viewFor(s, 2).yourCards).toEqual([])
    expect(legalActions(s, 2)).toBeNull()
    s = checkDown(go(s, 0, 'call'))
    s = start(s)
    expect(s.seats[2]!.inHand).toBe(true)
    expect(s.seats[2]!.cards).toHaveLength(2)
  })

  it('refuses a ninth player and tiny tables', () => {
    let s = createTable({ code: 'ABCDEF' })
    for (let i = 0; i < 8; i++) s = (addPlayer(s, { name: `P${i}` }) as { state: TableState }).state
    expect(err(addPlayer(s, { name: 'Extra' }))).toBe('tableFull')
    expect(() => createTable({ code: 'ABCDEF', maxSeats: 9 })).toThrow(RangeError)
    expect(() => createTable({ code: 'ABCDEF', maxSeats: 1 })).toThrow(RangeError)
    expect(() => createTable({ code: 'ABCDEF', smallBlind: 0 })).toThrow(RangeError)
  })

  it('rebuys only with no chips and outside a hand', () => {
    let s = table([1000, 0, 1000])
    expect(err(rebuy(s, 0))).toBe('cannotRebuy')
    expect(stacks(must(rebuy(s, 1)))).toEqual([1000, 2000, 1000])
    s = start(s) // the broke seat is not in the hand
    expect(stacks(must(rebuy(s, 1)))[1]).toBe(2000)
    s = start(table([100, 1000]), { 0: ['2h', '4d'], 1: ['Ah', 'Ad'] }, BOARD)
    s = go(s, 0, 'raise', 100)
    s = go(s, 1, 'call')
    expect(s.seats[0]!.stack).toBe(0)
    expect(s.phase).toBe('complete')
    expect(err(rebuy(s, 5))).toBe('noSuchSeat')
    expect(stacks(must(rebuy(s, 0)))[0]).toBe(2000)
    const live = start(table([100, 1000, 1000]))
    const allIn = go(live, 0, 'raise', 100)
    expect(allIn.seats[0]!.stack).toBe(0)
    expect(err(rebuy(allIn, 0))).toBe('cannotRebuy')
  })

  it('sit-out and connection flags are plain state changes', () => {
    let s = table([1000, 1000])
    s = must(setSittingOut(s, 1, true))
    expect(canStartHand(s)).toBe(false)
    s = must(setSittingOut(s, 1, false))
    expect(canStartHand(s)).toBe(true)
    expect(must(setConnected(s, 0, false)).seats[0]!.connected).toBe(false)
    expect(err(setSittingOut(s, 4, true))).toBe('noSuchSeat')
  })

  it('timeoutAction checks when it can and folds otherwise', () => {
    let s = start(table([1000, 1000]))
    expect(timeoutAction(s, 0)).toEqual({ type: 'fold' })
    s = go(s, 0, 'call')
    expect(timeoutAction(s, 1)).toEqual({ type: 'check' })
  })
})

describe('illegal actions', () => {
  it('rejects them with a typed error and leaves the state unchanged', () => {
    const s = start(table([1000, 1000, 1000]))
    const before = JSON.stringify(s)
    const cases: [number, unknown, string][] = [
      [1, { type: 'call' }, 'notYourTurn'],
      [2, { type: 'fold' }, 'notYourTurn'],
      [0, { type: 'check' }, 'illegalAction'],
      [0, { type: 'bogus' }, 'illegalAction'],
      [0, null, 'illegalAction'],
      [0, 'fold', 'illegalAction'],
      [0, { type: 'raise', to: NaN }, 'invalidAmount'],
      [0, { type: 'raise', to: Infinity }, 'invalidAmount'],
      [0, { type: 'raise', to: -40 }, 'invalidAmount'],
      [0, { type: 'raise', to: 0 }, 'invalidAmount'],
      [0, { type: 'raise', to: 45.5 }, 'invalidAmount'],
      [0, { type: 'raise', to: '100' }, 'invalidAmount'],
      [0, { type: 'raise' }, 'invalidAmount'],
      [0, { type: 'raise', to: 1001 }, 'aboveMaximum'],
      [0, { type: 'raise', to: 1e12 }, 'aboveMaximum'],
      [0, { type: 'raise', to: 39 }, 'belowMinimum'],
      [7, { type: 'fold' }, 'noSuchSeat'],
      [-1, { type: 'fold' }, 'noSuchSeat'],
      [1.5, { type: 'fold' }, 'noSuchSeat'],
    ]
    for (const [seat, action, code] of cases) {
      expect(err(act(s, seat, action as Action)), JSON.stringify(action)).toBe(code)
      expect(JSON.stringify(s)).toBe(before)
    }
    expect(err(act(s, 0, { type: 'call' }, { handId: s.handId, seq: s.seq - 1 }))).toBe('stale')
    expect(err(act(s, 0, { type: 'call' }, { handId: s.handId + 1, seq: s.seq }))).toBe('stale')
    expect(must(act(s, 0, { type: 'call' }, { handId: s.handId, seq: s.seq })).turn).toBe(1)
    const done = checkDown(s)
    expect(err(act(done, 0, { type: 'fold' }))).toBe('noHandInProgress')
    expect(err(act(table([10, 10]), 0, { type: 'fold' }))).toBe('noHandInProgress')
  })

  it('a late click on an earlier turn cannot land on a later turn', () => {
    let s = start(table([1000, 1000]))
    const seen = { handId: s.handId, seq: s.seq }
    s = go(s, 0, 'call')
    s = go(s, 1, 'check')
    s = go(s, 1, 'check')
    expect(s.turn).toBe(0)
    expect(err(act(s, 0, { type: 'fold' }, seen))).toBe('stale')
  })

  it('never mutates the state it is given', () => {
    const freeze = (value: unknown) => {
      if (value && typeof value === 'object' && !Object.isFrozen(value)) {
        Object.freeze(value)
        Object.values(value).forEach(freeze)
      }
      return value as TableState
    }
    const r = mulberry32(5)
    for (let hand = 0; hand < 30; hand++) {
      let s = freeze(table([100 + hand, 300, 1000, 40])) as TableState
      s = freeze(must(startHand(s, seeded(r)))) as TableState
      for (let i = 0; i < 100 && isLive(s); i++) {
        const seat = s.turn!
        s = freeze(must(act(s, seat, randomAction(s, seat, r)))) as TableState
        if (i === 3) s = freeze(must(removePlayer(s, (seat + 1) % 4))) as TableState
      }
      expect(s.phase).toBe('complete')
    }
  })
})

function randomAction(s: TableState, seat: number, r: Rand): Action {
  const legal = legalActions(s, seat)!
  const roll = r()
  if (roll < (legal.canCheck ? 0.02 : 0.15)) return { type: 'fold' }
  if (legal.canRaise && roll > 0.7) {
    const k = r()
    const to = k < 0.25 ? legal.maxRaiseTo : k < 0.45 ? legal.minRaiseTo : legal.minRaiseTo + Math.floor(r() * (legal.maxRaiseTo - legal.minRaiseTo + 1))
    return { type: 'raise', to }
  }
  return legal.canCheck ? { type: 'check' } : { type: 'call' }
}

const cardPattern = /"([2-9TJQKA][cdhs])"/g
function visibleTo(s: TableState, viewer: number | null) {
  const visible = new Set(s.board)
  s.seats.forEach((p, i) => { if (p && ((i === viewer && p.inHand) || p.revealed)) p.cards.forEach(card => visible.add(card)) })
  return visible
}
function assertPrivate(s: TableState) {
  for (const viewer of [...s.seats.keys(), null]) {
    const view = viewFor(s, viewer, { turnMsLeft: 1234, nextHandMs: 10 })
    const json = JSON.stringify(view)
    const visible = visibleTo(s, viewer)
    const leaked = [...json.matchAll(cardPattern)].map(match => match[1]).filter(card => !visible.has(card))
    expect(leaked, `leaked to ${viewer}`).toEqual([])
    expect(json).not.toContain('deck')
    expect(json).not.toContain('token')
    if (viewer === null) {
      expect(view.you).toBeNull()
      expect(view.yourCards).toEqual([])
      expect(view.legal).toBeNull()
      expect(view.isHost).toBe(false)
    }
  }
}

describe('views', () => {
  it('never expose the deck, undealt cards or hidden hole cards at any step of any seat view', () => {
    const r = mulberry32(99)
    for (let hand = 0; hand < 150; hand++) {
      const players = 2 + Math.floor(r() * 7)
      let s = table(Array.from({ length: players }, () => 20 + Math.floor(r() * 2000)))
      s = must(startHand(s, seeded(r)))
      assertPrivate(s)
      for (let i = 0; i < 300 && isLive(s); i++) {
        const seat = s.turn!
        s = must(act(s, seat, randomAction(s, seat, r)))
        assertPrivate(s)
      }
      expect(s.phase).toBe('complete')
    }
  })

  it('reveal exactly the non-folded hands at a showdown and nothing at an uncalled win', () => {
    let s = start(table([1000, 1000, 1000]), { 0: ['Ah', 'Ad'], 1: ['Kh', 'Kd'], 2: ['Qh', 'Qd'] }, BOARD)
    s = go(s, 0, 'call')
    s = go(s, 1, 'fold')
    s = go(s, 2, 'check')
    expect(viewFor(s, null).seats[0]!.cards).toBeNull()
    s = checkDown(s)
    const spectator = viewFor(s, null)
    expect(spectator.seats.slice(0, 3).map(p => p?.cards)).toEqual([['Ah', 'Ad'], null, ['Qh', 'Qd']])
    expect(spectator.result!.revealed.map(h => h.hand)).toEqual(['Pair of aces', 'Pair of queens'])
    expect(viewFor(s, 1).yourCards).toEqual(['Kh', 'Kd'])
    expect(viewFor(s, 1).seats[1]!.cards).toBeNull()
    expect(spectator.board).toEqual(BOARD)
  })

  it('describe the table for a UI: blinds, buttons, legal actions, timers and host powers', () => {
    let s = start(table([1000, 1000, 1000]))
    const view = viewFor(s, 0, { turnMsLeft: 25_000, nextHandMs: 5000 })
    expect(view).toMatchObject({
      code: 'ABCDEF', smallBlind: 10, bigBlind: 20, phase: 'preflop', handId: 1, turn: 0, you: 0, isHost: true, canStart: false,
      turnMsLeft: 25_000, nextHandMs: null, potTotal: 30, pots: [],
      legal: { canCheck: false, callAmount: 20, canRaise: true, minRaiseTo: 40, maxRaiseTo: 1000 },
    })
    expect(view.seats.map(p => [p!.isButton, p!.blind, p!.bet, p!.cardCount])).toEqual([[true, null, 0, 2], [false, 'sb', 10, 2], [false, 'bb', 20, 2]])
    expect(view.yourCards).toHaveLength(2)
    expect(viewFor(s, 1).legal).toBeNull()
    expect(viewFor(s, 1).isHost).toBe(false)
    s = go(s, 0, 'call')
    s = go(s, 1, 'call')
    s = go(s, 2, 'check')
    const flop = viewFor(s, 2)
    expect(flop).toMatchObject({ pots: [{ amount: 60, seats: [0, 1, 2] }], potTotal: 60, board: s.board })
    expect(flop.seats[0]!.lastAction).toBeNull()
    s = checkDown(s)
    const done = viewFor(s, 0, { nextHandMs: 5000 })
    expect(done).toMatchObject({ phase: 'complete', turn: null, turnMsLeft: null, nextHandMs: 5000, canStart: true, pots: [] })
    expect(viewFor(s, 1).canStart).toBe(false)
    expect(done.result!.handId).toBe(1)
    const broke = table([1000, 0])
    expect(viewFor(broke, 1).canRebuy).toBe(true)
    expect(viewFor(broke, 0).canRebuy).toBe(false)
  })
})

describe('fuzz', () => {
  const junk: Action[] = [
    { type: 'raise', to: NaN }, { type: 'raise', to: -5 }, { type: 'raise', to: 2.5 }, { type: 'raise', to: 1e15 }, { type: 'bogus' } as unknown as Action,
  ]

  const ensure = (condition: boolean, message: string) => { if (!condition) throw new Error(message) }
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)

  function invariants(prev: TableState, next: TableState) {
    const ids = [...next.deck, ...next.board]
    for (const p of next.seats) {
      if (!p) continue
      ensure(Number.isSafeInteger(p.stack) && p.stack >= 0, 'stack')
      ensure(Number.isSafeInteger(p.bet) && p.bet >= 0 && p.bet <= p.committed, 'bet')
      ensure(!(p.inHand && !p.folded && p.stack === 0 && !p.allIn && next.phase !== 'complete'), 'zero stack must be all-in')
      if (p.inHand) ids.push(...p.cards)
    }
    ensure(new Set(ids).size === ids.length && ids.length <= 52, 'duplicate cards')
    const leavers = sum(prev.seats.map((p, i) => (p && !next.seats[i] ? p.stack : 0)))
    ensure(chips(next) + leavers === chips(prev), `chip conservation ${chips(next)} + ${leavers} vs ${chips(prev)}`)
    if (isLive(next)) {
      ensure(next.turn !== null, 'turn')
      const p = next.seats[next.turn!]!
      ensure(p.inHand && !p.folded && !p.allIn && legalActions(next, next.turn!) !== null, 'turn seat can act')
    } else if (next.phase === 'complete') {
      ensure(next.turn === null && next.seats.every(p => !p || (p.committed === 0 && p.bet === 0)), 'clean finish')
      if (isLive(prev)) {
        const result = next.result!
        const paid = sum(result.pots.map(pot => pot.amount)) + (result.uncalled?.amount ?? 0)
        // the final action may still add chips, so compare against what the previous state held in the pot
        ensure(paid >= sum(prev.seats.map(p => p?.committed ?? 0)) && paid <= chips(prev), 'pots add up to contributions')
        for (const pot of result.pots) ensure(sum(pot.winners.map(w => w.amount)) === pot.amount, 'winners add up to pot')
        ensure(!result.showdown || next.board.length === 5, 'showdown has a full board')
      }
    }
  }

  it('plays at least 3000 random hands of 2-8 uneven stacks, conserving chips and always terminating', () => {
    const r = mulberry32(20240607)
    const sizes = [3, 5, 15, 20, 30, 55, 100, 400, 1000, 2000, 5000]
    let hands = 0
    let showdowns = 0
    let sidePots = 0
    for (let t = 0; hands < 3000; t++) {
      const count = 2 + Math.floor(r() * 7)
      let s = table(Array.from({ length: count }, () => (r() < 0.7 ? sizes[Math.floor(r() * sizes.length)] : 1 + Math.floor(r() * 3000))))
      if (t % 5 === 0) s = { ...s, smallBlind: 1, bigBlind: 2 }
      for (let h = 0; h < 3; h++) {
        for (let i = 0; i < s.maxSeats; i++) {
          const p = s.seats[i]
          if (p?.stack === 0 && r() < 0.8) s = must(rebuy(s, i))
          if (p && r() < 0.05) s = must(setSittingOut(s, i, !p.sittingOut))
        }
        if (!canStartHand(s)) break
        let prev = s
        s = must(startHand(s, seeded(r)))
        hands++
        invariants(prev, s)
        const eligible = prev.seats.flatMap((p, i) => (p && p.stack > 0 && !p.sittingOut ? [i] : []))
        expect(eligible).toContain(s.button)
        if (eligible.length === 2) expect(s.smallBlindSeat).toBe(s.button)
        let actions = 0
        while (isLive(s)) {
          expect(++actions).toBeLessThan(250)
          const seat = s.turn!
          prev = s
          const roll = r()
          if (roll < 0.04) {
            const other = (seat + 1 + Math.floor(r() * (s.maxSeats - 1))) % s.maxSeats
            if (s.seats[other] && s.seats[other]!.inHand) s = must(removePlayer(s, other))
            else if (s.seats[other]) s = must(setSittingOut(s, other, true))
          } else if (roll < 0.1) {
            const snapshot = JSON.stringify(s)
            const result = act(s, seat, junk[Math.floor(r() * junk.length)])
            expect(result.ok).toBe(false)
            const wrong = act(s, (seat + 1) % s.maxSeats, { type: 'fold' })
            expect(wrong.ok).toBe(false)
            expect(JSON.stringify(s)).toBe(snapshot)
            continue
          } else s = must(act(s, seat, randomAction(s, seat, r)))
          invariants(prev, s)
        }
        expect(s.phase).toBe('complete')
        if (s.result!.showdown) showdowns++
        if (s.result!.pots.length > 1) sidePots++
        if (s.result!.showdown) {
          const live = s.seats.filter(p => p?.inHand && !p.folded)
          expect(s.result!.revealed.length).toBe(live.length)
        }
        // seats vacated by the leavers are free for new players; top the table up
        for (let i = 0; i < s.maxSeats; i++) if (!s.seats[i] && r() < 0.5) {
          const added = addPlayer(s, { name: 'New' })
          if (added.ok) s = added.state
        }
      }
    }
    expect(hands).toBeGreaterThanOrEqual(3000)
    expect(showdowns).toBeGreaterThan(500)
    expect(sidePots).toBeGreaterThan(100)
  }, 30_000)
})

describe('your hand in words and showing cards', () => {
  it('describes only the viewer own hand from their cards and the board in view', () => {
    let s = start(table([1000, 1000]), { 0: ['Ks', 'Kd'], 1: ['7h', '2s'] }, BOARD)
    expect(viewFor(s, 0).yourHand).toBe('Pair of kings')
    expect(viewFor(s, 1).yourHand).toBe('High card, seven')
    expect(viewFor(s, null).yourHand).toBeNull()
    expect(viewFor(table([1000, 1000]), 0).yourHand).toBeNull()
    s = go(go(s, 0, 'call'), 1, 'check')
    expect(s.board).toHaveLength(3)
    expect(viewFor(s, 0).yourHand).toBe('Pair of kings')
    expect(viewFor(s, 1).yourHand).toBe('Two pair, sevens and twos')
    expect(JSON.stringify(viewFor(s, 0))).not.toContain('Two pair')
    expect(JSON.stringify(viewFor(s, 1))).not.toContain('Pair of kings')
    expect(JSON.stringify(viewFor(s, null))).not.toMatch(/Pair|High card/)
    s = go(s, 1, 'fold')
    expect(viewFor(s, 1).yourHand).toBeNull()
    expect(viewFor(s, 0).yourHand).not.toBeNull()
    expect(viewFor(start(table([1000, 1000]), { 0: ['As', 'Ad'], 1: ['Jh', '4c'] }), 0).yourHand).toBe('Pair of aces')
  })

  it('lets anyone dealt in show their own cards after the hand, never before, and never anyone else', () => {
    let s = start(table([1000, 1000, 1000]), { 0: ['Ah', 'Ad'], 1: ['Kh', 'Kd'], 2: ['Qh', 'Qd'] }, BOARD)
    expect(viewFor(s, 0).canShow).toBe(false)
    expect(err(showCards(s, 0, s.handId))).toBe('noHandInProgress')
    s = go(go(s, 0, 'raise', 60), 1, 'fold')
    s = go(s, 2, 'fold')
    expect(s.phase).toBe('complete')
    expect(s.result!.showdown).toBe(false)
    for (const viewer of [0, 1, 2]) expect(viewFor(s, viewer).canShow).toBe(true)
    expect(viewFor(s, null).canShow).toBe(false)
    expect(viewFor(s, 2).seats.every(p => !p || p.cards === null)).toBe(true)
    expect(err(showCards(s, 1, s.handId + 1))).toBe('stale')
    expect(err(showCards(s, 5, s.handId))).toBe('noSuchSeat')
    const shown = must(showCards(s, 1, s.handId)) // a folded player may show
    expect(viewFor(shown, null).seats[1]).toMatchObject({ cards: ['Kh', 'Kd'], cardCount: 2 })
    expect(viewFor(shown, 2).seats[0]!.cards).toBeNull()
    expect(viewFor(shown, 1).canShow).toBe(false)
    expect(JSON.stringify(viewFor(shown, 2))).not.toContain('"Ah"')
    expect(JSON.stringify(viewFor(shown, null))).not.toContain('"Qh"')
    expect(err(showCards(shown, 1, shown.handId))).toBe('illegalAction')
    const both = must(showCards(shown, 0, shown.handId)) // so may the uncontested winner
    expect(viewFor(both, null).seats[0]!.cards).toEqual(['Ah', 'Ad'])
    expect(JSON.stringify(s)).not.toContain('"revealed":true')
    const next = must(startHand(both, first))
    expect(next.seats.every(p => !p || (!p.revealed))).toBe(true)
    expect(viewFor(next, 2).seats.every(p => !p || p.cards === null)).toBe(true)
    expect(err(showCards(next, 1, both.handId))).toBe('noHandInProgress')
  })

  it('does not offer to show cards that a showdown already revealed', () => {
    const s = checkDown(go(start(table([1000, 1000])), 0, 'call'))
    expect(s.result!.showdown).toBe(true)
    for (const viewer of [0, 1]) expect(viewFor(s, viewer).canShow).toBe(false)
    expect(err(showCards(s, 0, s.handId))).toBe('illegalAction')
  })
})

describe('table sizes', () => {
  it.each([1000, 2000, 5000])('balances chips over hundreds of random hands with %i stacks, rebuying to that stack', stack => {
    const r = mulberry32(stack)
    let total = 0
    for (let t = 0; t < 40; t++) {
      const count = 2 + Math.floor(r() * 7)
      let s = createTable({ code: 'ABCDEF', startingStack: stack })
      for (let i = 0; i < count; i++) s = (addPlayer(s, { name: `P${i}` }) as { state: TableState }).state
      let expected = count * stack
      for (let h = 0; h < 8; h++) {
        for (let i = 0; i < count; i++) if (s.seats[i]!.stack === 0) { s = must(rebuy(s, i)); expected += stack; expect(s.seats[i]!.stack).toBe(stack) }
        if (!canStartHand(s)) break
        s = must(startHand(s, seeded(r)))
        total++
        for (let i = 0; i < 300 && isLive(s); i++) s = must(act(s, s.turn!, randomAction(s, s.turn!, r)))
        expect(s.phase).toBe('complete')
        expect(chips(s)).toBe(expected)
        expect(s.startingStack).toBe(stack)
        expect(viewFor(s, 0).startingStack).toBe(stack)
      }
    }
    expect(total).toBeGreaterThan(100)
  })
})
