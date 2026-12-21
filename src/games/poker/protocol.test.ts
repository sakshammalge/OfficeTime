import { describe, expect, it } from 'vitest'
import {
  CODE_ALPHABET, DEFAULT_BIG_BLIND, DEFAULT_SMALL_BLIND, DEFAULT_STACK, MAX_SEATS, NEXT_HAND_MS, SEAT_RELEASE_MS, TURN_MS,
  REACTIONS, generateCode, isTableView, normalizeCode, normalizeName, parseClientFrame, parseClientMessage, parseServerMessage,
} from './protocol.ts'
import type { TableView } from './protocol.ts'

const valid = (value: unknown) => parseClientMessage(value)
const token = 'abcdefghijklmnopqrstuvwxyz012345'

describe('constants', () => {
  it('match the product defaults', () => {
    expect([DEFAULT_STACK, DEFAULT_SMALL_BLIND, DEFAULT_BIG_BLIND, MAX_SEATS, TURN_MS, NEXT_HAND_MS, SEAT_RELEASE_MS]).toEqual([2000, 10, 20, 8, 30_000, 6_000, 300_000])
  })
  it('uses an unambiguous code alphabet', () => {
    expect(CODE_ALPHABET).not.toMatch(/[01OIL]/)
    expect(CODE_ALPHABET).toMatch(/^[A-Z2-9]+$/)
    expect(new Set(CODE_ALPHABET).size).toBe(CODE_ALPHABET.length)
  })
})

describe('codes', () => {
  it('normalises case and whitespace and rejects anything else', () => {
    expect(normalizeCode(' abcd23 ')).toBe('ABCD23')
    expect(normalizeCode('ABCD23')).toBe('ABCD23')
    for (const bad of ['ABCD2', 'ABCD234', 'ABCD2O', 'ABCD21', 'ABCDI2', 'ABC D2', 'ÄBCD23', '', 5, null, undefined, {}, 'A'.repeat(1000)]) {
      expect(normalizeCode(bad), String(bad)).toBeNull()
    }
  })
  it('generates valid codes from an injected random source', () => {
    let i = 0
    const code = generateCode(max => (i++ * 7) % max)
    expect(normalizeCode(code)).toBe(code)
    expect(generateCode(() => 0)).toBe('AAAAAA')
  })
})

describe('names', () => {
  it('trims, collapses whitespace and keeps international letters', () => {
    expect(normalizeName('  Ada   Lovelace ')).toBe('Ada Lovelace')
    for (const name of ['Zoë', 'Łukasz', 'Σωκράτης', 'Дмитрий', '田中太郎', 'محمد', 'अनिल', 'José 🙂', 'a']) expect(normalizeName(name)).toBe(name.normalize('NFC'))
    expect(normalizeName('Café')).toBe('Café')
  })
  it('strips control, zero-width and bidi characters', () => {
    expect(normalizeName('A​d​a')).toBe('Ada')
    expect(normalizeName('‮evil‬')).toBe('evil')
    expect(normalizeName('a\u0000b\u0007c\u001b[31m')).toBe('abc[31m')
    expect(normalizeName('x⁦y⁩﻿z')).toBe('xyz')
    expect(normalizeName('tab\tnew\nline')).toBe('tab new line')
    expect(normalizeName('a b')).toBe('a b')
  })
  it('rejects empty, invisible-only, too-long, malformed and stacked-mark names', () => {
    for (const bad of ['', '   ', '​​', 'ㅤ', 'x'.repeat(17), 'x'.repeat(5000), '\ud800', 'a\ud800b', 'z̀́̂̃', 5, null, {}]) {
      expect(normalizeName(bad), String(bad)).toBeNull()
    }
    expect(normalizeName('x'.repeat(16))).toBe('x'.repeat(16))
    expect(normalizeName('😀'.repeat(16))).toBe('😀'.repeat(16))
    expect(normalizeName('😀'.repeat(17))).toBeNull()
  })
})

describe('client messages', () => {
  it('accepts every valid message', () => {
    expect(valid({ type: 'create', name: ' Sam ' })).toEqual({ ok: true, value: { type: 'create', name: 'Sam' } })
    expect(valid({ type: 'join', code: 'abcd23', name: 'Sam' })).toEqual({ ok: true, value: { type: 'join', code: 'ABCD23', name: 'Sam' } })
    expect(valid({ type: 'resume', code: 'abcd23', token })).toEqual({ ok: true, value: { type: 'resume', code: 'ABCD23', token } })
    expect(valid({ type: 'action', handId: 3, seq: 9, action: 'fold' }).ok).toBe(true)
    expect(valid({ type: 'action', handId: 0, seq: 0, action: 'check' }).ok).toBe(true)
    expect(valid({ type: 'action', handId: 3, seq: 9, action: 'call' }).ok).toBe(true)
    expect(valid({ type: 'action', handId: 3, seq: 9, action: 'raise', to: 120 })).toEqual({ ok: true, value: { type: 'action', handId: 3, seq: 9, action: 'raise', to: 120 } })
    expect(valid({ type: 'removeSeat', seat: 7 }).ok).toBe(true)
    expect(valid({ type: 'sitOut', value: true }).ok).toBe(true)
    for (const type of ['start', 'addBot', 'rebuy', 'leave', 'ping']) expect(valid({ type })).toEqual({ ok: true, value: { type } })
  })

  it('rejects unknown, malformed, extra-key and mistyped messages', () => {
    const bad: unknown[] = [
      null, undefined, 5, 'ping', [], [{ type: 'ping' }], {}, { type: 5 }, { type: 'nope' }, { type: 'ping', extra: 1 }, { type: 'start', __proto__: { x: 1 }, y: 1 },
      { type: 'create' }, { type: 'create', name: '' }, { type: 'create', name: 'x'.repeat(17) }, { type: 'create', name: 'A', extra: true },
      { type: 'join', code: 'ABCD23' }, { type: 'join', name: 'A' }, { type: 'join', code: 'bad', name: 'A' }, { type: 'join', code: 'ABCD23', name: 'A', token },
      { type: 'resume', code: 'ABCD23' }, { type: 'resume', code: 'ABCD23', token: 'short' }, { type: 'resume', code: 'ABCD23', token: `${token}!` },
      { type: 'action', handId: 1, seq: 1 }, { type: 'action', handId: 1, action: 'fold' }, { type: 'action', seq: 1, action: 'fold' },
      { type: 'action', handId: 1, seq: 1, action: 'allin' }, { type: 'action', handId: '1', seq: 1, action: 'fold' }, { type: 'action', handId: -1, seq: 1, action: 'fold' },
      { type: 'action', handId: 1.5, seq: 1, action: 'fold' }, { type: 'action', handId: 1, seq: NaN, action: 'fold' }, { type: 'action', handId: 1, seq: Infinity, action: 'fold' },
      { type: 'action', handId: 1, seq: 1, action: 'raise' }, { type: 'action', handId: 1, seq: 1, action: 'raise', to: 0 },
      { type: 'action', handId: 1, seq: 1, action: 'raise', to: -5 }, { type: 'action', handId: 1, seq: 1, action: 'raise', to: 1.5 },
      { type: 'action', handId: 1, seq: 1, action: 'raise', to: NaN }, { type: 'action', handId: 1, seq: 1, action: 'raise', to: '50' },
      { type: 'action', handId: 1, seq: 1, action: 'raise', to: 1e300 }, { type: 'action', handId: 1, seq: 1, action: 'raise', to: undefined },
      { type: 'action', handId: 1, seq: 1, action: 'fold', to: 50 }, { type: 'action', handId: 1, seq: 1, action: 'call', to: 0 },
      { type: 'removeSeat' }, { type: 'removeSeat', seat: 8 }, { type: 'removeSeat', seat: -1 }, { type: 'removeSeat', seat: 1.5 }, { type: 'removeSeat', seat: '1' },
      { type: 'sitOut' }, { type: 'sitOut', value: 'yes' }, { type: 'sitOut', value: 1 }, { type: 'sitOut', value: true, extra: 1 },
    ]
    for (const message of bad) expect(valid(message).ok, JSON.stringify(message)).toBe(false)
  })

  it('rejects prototype tricks and objects that merely inherit the keys', () => {
    expect(valid(JSON.parse('{"type":"ping","__proto__":{"a":1}}')).ok).toBe(false)
    expect(valid(Object.create({ type: 'ping' })).ok).toBe(false)
    expect(valid(JSON.parse('{"type":"create","name":"A","constructor":1}')).ok).toBe(false)
  })

  it('parses frames defensively', () => {
    expect(parseClientFrame('{"type":"ping"}')).toEqual({ ok: true, value: { type: 'ping' } })
    expect(parseClientFrame('{not json').ok).toBe(false)
    expect(parseClientFrame('x'.repeat(5000)).ok).toBe(false)
    expect(parseClientFrame(`{"type":"create","name":"${'x'.repeat(2000)}"}`).ok).toBe(false)
    expect(parseClientFrame(new Uint8Array(3)).ok).toBe(false)
    expect(parseClientFrame('null').ok).toBe(false)
  })
})

const view: TableView = {
  code: 'ABCD23', smallBlind: 10, bigBlind: 20, maxSeats: 8, phase: 'preflop', handId: 1, seq: 4, board: [],
  pots: [{ amount: 0, seats: [0, 1] }], potTotal: 30,
  seats: [
    { seat: 0, name: 'Ann', isBot: false, isHost: true, connected: true, sittingOut: false, stack: 1990, bet: 10, folded: false, allIn: false, inHand: true, isButton: true, blind: 'sb', cardCount: 2, cards: null, lastAction: { kind: 'smallBlind', amount: 10 } },
    { seat: 1, name: 'Bot', isBot: true, isHost: false, connected: true, sittingOut: false, stack: 1980, bet: 20, folded: false, allIn: false, inHand: true, isButton: false, blind: 'bb', cardCount: 2, cards: null, lastAction: null },
    null,
  ],
  turn: 0, you: 0, yourCards: ['Ah', 'Kd'], legal: { canCheck: false, callAmount: 10, canRaise: true, minRaiseTo: 40, maxRaiseTo: 2000 },
  turnMsLeft: 29_000, turnMs: 30_000, nextHandMs: null, startingStack: 2000, yourHand: 'High card, ace', timeBanks: 2, canTimeBank: true, canShow: false,
  result: {
    handId: 0, showdown: true, board: ['2c', '7d', '9h', 'Js', '3c'], pots: [{ amount: 40, winners: [{ seat: 0, name: 'Ann', amount: 40, hand: 'Pair of aces' }] }],
    uncalled: { seat: 1, amount: 5 }, revealed: [{ seat: 0, name: 'Ann', cards: ['Ah', 'Ad'], hand: 'Pair of aces', best: ['Ah', 'Ad', 'Js', '9h', '7d'] }],
  },
  isHost: true, canStart: false, canRebuy: false,
}

describe('server messages and views', () => {
  it('accepts every server message and a complete table view', () => {
    expect(isTableView(view)).toBe(true)
    expect(parseServerMessage({ type: 'welcome', code: 'ABCD23', token, seat: 2 }).ok).toBe(true)
    expect(parseServerMessage({ type: 'state', table: view }).ok).toBe(true)
    expect(parseServerMessage({ type: 'error', code: 'notYourTurn', message: 'Not your turn.' }).ok).toBe(true)
    expect(parseServerMessage({ type: 'closed', reason: 'Table closed.' }).ok).toBe(true)
    expect(parseServerMessage({ type: 'pong' }).ok).toBe(true)
    expect(isTableView({ ...view, result: null, legal: null, you: null, yourCards: [] })).toBe(true)
  })

  it('rejects malformed server messages and views, including extra keys such as tokens', () => {
    expect(isTableView({ ...view, token })).toBe(false)
    expect(isTableView({ ...view, deck: ['Ah'] })).toBe(false)
    expect(isTableView({ ...view, board: ['Xx'] })).toBe(false)
    expect(isTableView({ ...view, phase: 'showdown' })).toBe(false)
    expect(isTableView({ ...view, seats: [{ ...view.seats[0], token }] })).toBe(false)
    expect(isTableView({ ...view, seats: [{ ...view.seats[0], cards: ['Ah', 'Ad', 'Kd'] }] })).toBe(false)
    expect(isTableView({ ...view, seats: [{ ...view.seats[0], stack: -1 }] })).toBe(false)
    expect(isTableView({ ...view, code: 'abcd23' })).toBe(false)
    expect(isTableView({ ...view, turn: 9 })).toBe(false)
    expect(isTableView(null)).toBe(false)
    expect(parseServerMessage({ type: 'welcome', code: 'ABCD23', token, seat: 2, extra: 1 }).ok).toBe(false)
    expect(parseServerMessage({ type: 'welcome', code: 'ABCD23', token: 'x', seat: 2 }).ok).toBe(false)
    expect(parseServerMessage({ type: 'error', code: 'madeUp', message: 'x' }).ok).toBe(false)
    expect(parseServerMessage({ type: 'state' }).ok).toBe(false)
    expect(parseServerMessage({ type: 'pong', extra: true }).ok).toBe(false)
    expect(parseServerMessage('pong').ok).toBe(false)
    expect(parseServerMessage({ type: 'create', name: 'A' }).ok).toBe(false)
  })
})

describe('table options, time bank, show and reactions', () => {
  const options = { turnSeconds: 15, stack: 5000 }
  it('accepts valid create options and refuses everything else', () => {
    expect(valid({ type: 'create', name: 'Sam', options })).toEqual({ ok: true, value: { type: 'create', name: 'Sam', options } })
    expect(valid({ type: 'create', name: 'Sam' })).toEqual({ ok: true, value: { type: 'create', name: 'Sam' } })
    const bad: unknown[] = [
      { type: 'create', name: 'Sam', options: null }, { type: 'create', name: 'Sam', options: {} }, { type: 'create', name: 'Sam', options: { turnSeconds: 15 } },
      { type: 'create', name: 'Sam', options: { turnSeconds: 20, stack: 2000 } }, { type: 'create', name: 'Sam', options: { turnSeconds: 30, stack: 3000 } },
      { type: 'create', name: 'Sam', options: { turnSeconds: '30', stack: 2000 } }, { type: 'create', name: 'Sam', options: { ...options, extra: 1 } },
      { type: 'create', name: 'Sam', options: [15, 1000] }, { type: 'create', name: 'Sam', options: undefined }, { type: 'create', name: 'Sam', extra: 1, options },
    ]
    for (const message of bad) expect(valid(message).ok, JSON.stringify(message)).toBe(false)
    for (const turnSeconds of [15, 30, 60]) for (const stack of [1000, 2000, 5000]) expect(valid({ type: 'create', name: 'S', options: { turnSeconds, stack } }).ok).toBe(true)
  })

  it('validates timeBank, show and react exactly', () => {
    expect(valid({ type: 'timeBank', handId: 4, seq: 9 }).ok).toBe(true)
    expect(valid({ type: 'show', handId: 4 }).ok).toBe(true)
    for (const id of REACTIONS) expect(valid({ type: 'react', id })).toEqual({ ok: true, value: { type: 'react', id } })
    expect(REACTIONS).toHaveLength(8)
    const bad: unknown[] = [
      { type: 'timeBank' }, { type: 'timeBank', handId: 1 }, { type: 'timeBank', handId: 1, seq: -1 }, { type: 'timeBank', handId: 1.5, seq: 1 }, { type: 'timeBank', handId: 1, seq: 1, x: 1 },
      { type: 'show' }, { type: 'show', handId: '1' }, { type: 'show', handId: 1, seq: 1 }, { type: 'show', handId: NaN },
      { type: 'react' }, { type: 'react', id: 'hello' }, { type: 'react', id: 'WOW' }, { type: 'react', id: 'wow', text: 'hi' }, { type: 'react', id: ['wow'] },
    ]
    for (const message of bad) expect(valid(message).ok, JSON.stringify(message)).toBe(false)
  })

  it('validates the reaction server message and the new view fields', () => {
    expect(parseServerMessage({ type: 'reaction', seat: 2, id: 'wow' }).ok).toBe(true)
    expect(parseServerMessage({ type: 'reaction', seat: 9, id: 'wow' }).ok).toBe(false)
    expect(parseServerMessage({ type: 'reaction', seat: 2, id: 'nope' }).ok).toBe(false)
    expect(parseServerMessage({ type: 'reaction', seat: 2, id: 'wow', text: 'x' }).ok).toBe(false)
    expect(isTableView({ ...view, turnMs: null, yourHand: null, canShow: true })).toBe(true)
    for (const patch of [{ turnMs: -1 }, { yourHand: 5 }, { timeBanks: 99 }, { canTimeBank: 1 }, { canShow: 'no' }, { startingStack: 1.5 }]) expect(isTableView({ ...view, ...patch }), JSON.stringify(patch)).toBe(false)
    const { turnMs: _omitted, ...missing } = view
    expect(isTableView(missing)).toBe(false)
  })
})
