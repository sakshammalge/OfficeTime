import { describe, expect, it } from 'vitest'
import { arm, canArm, decide, stillValid, toCall } from './preaction'
import { seat, view } from './test-utils'

// You are seat 0 with 2000 chips; seat 1 acts first and has a bet on the table.
const facing = (bet: number, patch = {}) => view({ turn: 1, legal: null, phase: 'flop', board: ['2c', '7d', 'Jh'], seats: [seat(0, { bet: 0 }), seat(1, { bet }), null, null, null, null, null, null], ...patch })
const myTurn = (table: ReturnType<typeof view>, legal = { canCheck: false, callAmount: 100, canRaise: true, minRaiseTo: 200, maxRaiseTo: 2000 }) => ({ ...table, turn: 0, legal })

describe('arming', () => {
  it('only while another player is to act, in a betting round, with cards, in the hand', () => {
    expect(canArm(facing(100))).toBe(true)
    expect(canArm(myTurn(facing(100)))).toBe(false)
    expect(canArm(facing(100, { phase: 'waiting' }))).toBe(false)
    expect(canArm(facing(100, { phase: 'complete' }))).toBe(false)
    expect(canArm(facing(100, { yourCards: [] }))).toBe(false)
    expect(canArm(facing(100, { seats: [seat(0, { folded: true }), seat(1, { bet: 100 }), null, null, null, null, null, null] }))).toBe(false)
    expect(canArm(facing(100, { seats: [seat(0, { allIn: true }), seat(1, { bet: 100 }), null, null, null, null, null, null] }))).toBe(false)
    expect(canArm(facing(100, { seats: [seat(0, { sittingOut: true }), seat(1, { bet: 100 }), null, null, null, null, null, null] }))).toBe(false)
  })
  it('cannot arm a call when nothing is owed', () => {
    expect(arm('call', facing(0))).toBeNull()
    expect(arm('call', facing(100))).toMatchObject({ kind: 'call', amount: 100, handId: 1, phase: 'flop' })
    expect(arm('checkFold', facing(0))).toMatchObject({ kind: 'checkFold' })
  })
  it('caps what is owed at your stack', () => {
    const short = facing(900, { seats: [seat(0, { stack: 300 }), seat(1, { bet: 900 }), null, null, null, null, null, null] })
    expect(toCall(short)).toBe(300)
  })
})
describe('staying valid', () => {
  it('cancels a call when the amount changes, and a check when a bet appears', () => {
    const call = arm('call', facing(100))!
    expect(stillValid(call, facing(100))).toBe(true)
    expect(stillValid(call, facing(300))).toBe(false)
    expect(stillValid(call, facing(0))).toBe(false)
    const check = arm('check', facing(0))!
    expect(stillValid(check, facing(0))).toBe(true)
    expect(stillValid(check, facing(50))).toBe(false)
  })
  it('keeps check/fold through a bet, because it then means fold', () => {
    expect(stillValid(arm('checkFold', facing(0))!, facing(50))).toBe(true)
  })
  it('cancels on a new hand or a new street', () => {
    const pre = arm('checkFold', facing(0))!
    expect(stillValid(pre, facing(0, { handId: 2 }))).toBe(false)
    expect(stillValid(pre, facing(0, { phase: 'turn' }))).toBe(false)
  })
  it('stays valid when it becomes your turn with the same amount, so it can fire', () => {
    const call = arm('call', facing(100))!
    expect(stillValid(call, myTurn(facing(100)))).toBe(true)
  })
})
describe('deciding on your turn', () => {
  it('check/fold checks when free and folds when facing a bet', () => {
    const pre = arm('checkFold', facing(0))!
    expect(decide(pre, myTurn(facing(0), { canCheck: true, callAmount: 0, canRaise: true, minRaiseTo: 40, maxRaiseTo: 2000 }))).toEqual({ action: 'check' })
    expect(decide(pre, myTurn(facing(80), { canCheck: false, callAmount: 80, canRaise: true, minRaiseTo: 160, maxRaiseTo: 2000 }))).toEqual({ action: 'fold' })
  })
  it('check never acts when there is a bet', () => {
    const pre = arm('check', facing(0))!
    expect(decide(pre, myTurn(facing(80), { canCheck: false, callAmount: 80, canRaise: true, minRaiseTo: 160, maxRaiseTo: 2000 }))).toBeNull()
  })
  it('call acts only for exactly the armed amount', () => {
    const pre = arm('call', facing(100))!
    expect(decide(pre, myTurn(facing(100)))).toEqual({ action: 'call' })
    expect(decide(pre, myTurn(facing(100), { canCheck: false, callAmount: 250, canRaise: true, minRaiseTo: 500, maxRaiseTo: 2000 }))).toBeNull()
    expect(decide(pre, myTurn(facing(100), { canCheck: true, callAmount: 0, canRaise: true, minRaiseTo: 40, maxRaiseTo: 2000 }))).toBeNull()
  })
  it('does nothing when it is not your turn, on another hand or street, or without legal moves', () => {
    const pre = arm('call', facing(100))!
    expect(decide(pre, facing(100))).toBeNull()
    expect(decide(pre, myTurn(facing(100, { handId: 2 })))).toBeNull()
    expect(decide(pre, myTurn(facing(100, { phase: 'turn' })))).toBeNull()
    expect(decide(pre, { ...myTurn(facing(100)), legal: null })).toBeNull()
  })
  it('never produces a raise', () => {
    for (const kind of ['checkFold', 'check', 'call'] as const) {
      const pre = { kind, handId: 1, phase: 'flop' as const, amount: 100 }
      for (const legal of [{ canCheck: true, callAmount: 0, canRaise: true, minRaiseTo: 40, maxRaiseTo: 2000 }, { canCheck: false, callAmount: 100, canRaise: true, minRaiseTo: 200, maxRaiseTo: 2000 }]) {
        const result = decide(pre, myTurn(facing(100), legal))
        expect(result === null || ['check', 'call', 'fold'].includes(result.action)).toBe(true)
      }
    }
  })
})
