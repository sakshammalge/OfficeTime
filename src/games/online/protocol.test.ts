import { describe, expect, it } from 'vitest'
import { dots, fourrow, room } from './test-rooms.ts'
import {
  QUESTION_MAX, ROOM_MAX_FRAME_CHARS, isRoomSettings, isRoomView, normalizeQuestion, parseRoomClientFrame, parseRoomServerMessage,
} from './protocol.ts'
import type { RoomClientMessage, RoomView } from './protocol.ts'

const frame = (value: unknown) => parseRoomClientFrame(JSON.stringify(value))
const fleet = [
  { id: 'carrier', cells: [90, 91, 92, 93, 94] }, { id: 'battleship', cells: [70, 71, 72, 73] }, { id: 'cruiser', cells: [50, 51, 52] },
  { id: 'submarine', cells: [30, 31, 32] }, { id: 'destroyer', cells: [10, 11] },
] as const
const good: RoomClientMessage[] = [
  { type: 'create', game: 'battleship', name: 'Ann', settings: {} },
  { type: 'create', game: 'hangman', name: 'Ann', settings: { rounds: 3 } },
  { type: 'create', game: 'whodunit', name: 'Ann', settings: { category: 'harry-potter' } },
  { type: 'join', game: 'hangman', code: 'ABCDEF', name: 'Bo' },
  { type: 'resume', code: 'ABCDEF', token: 'x'.repeat(32) },
  { type: 'settings', settings: {} }, { type: 'settings', settings: { rounds: 5 } }, { type: 'settings', settings: { category: 'sitcoms' } },
  { type: 'start' }, { type: 'ready' }, { type: 'leave' }, { type: 'ping' }, { type: 'remove', seat: 7 },
  { type: 'place', match: 1, fleet: fleet.map(ship => ({ id: ship.id, cells: [...ship.cells] })) },
  { type: 'fire', match: 1, seq: 2, cell: 99 }, { type: 'word', match: 1, seq: 0, word: 'ice cream' }, { type: 'letter', match: 1, turn: 1, letter: 'Q' },
  { type: 'skip', match: 1, seq: 3 }, { type: 'pick', match: 1, candidate: 'Rekha' }, { type: 'ask', match: 1, seq: 2, question: 'Is it tall?' },
  { type: 'answer', match: 1, seq: 3, answer: 'unsure' }, { type: 'guess', match: 1, seq: 4, candidate: 'Kajol' },
  { type: 'create', game: 'fourrow', name: 'Ann', settings: {} }, { type: 'create', game: 'dots', name: 'Ann', settings: { size: 'large' } },
  { type: 'settings', settings: { size: 'small' } }, { type: 'drop', match: 1, seq: 0, column: 6 }, { type: 'line', match: 1, seq: 0, edge: 111 },
]

describe('client messages', () => {
  it('accepts every well-formed message, and a full fleet fits in a frame', () => {
    for (const message of good) {
      expect(JSON.stringify(message).length).toBeLessThanOrEqual(ROOM_MAX_FRAME_CHARS)
      expect(frame(message)).toEqual({ ok: true, value: message })
    }
  })

  it('refuses extra or missing keys on every message', () => {
    for (const message of good) {
      expect(frame({ ...message, extra: 1 }).ok).toBe(false)
      for (const key of Object.keys(message)) expect(frame(Object.fromEntries(Object.entries(message).filter(([k]) => k !== key))).ok).toBe(false)
      expect(parseRoomClientFrame(JSON.stringify(message).replace('{', '{"__proto__":{"a":1},')).ok).toBe(false)
    }
  })

  it('refuses hostile values', () => {
    const bad = [
      null, [], 'x', { type: 7 }, { type: '__proto__' }, { type: 'constructor' }, { type: 'toString' },
      { type: 'create', game: '__proto__', name: 'A', settings: {} }, { type: 'create', game: 'battleship', name: 'A', settings: { rounds: 1 } },
      { type: 'create', game: 'hangman', name: 'A', settings: {} }, { type: 'create', game: 'hangman', name: 'A', settings: { rounds: 4 } },
      { type: 'create', game: 'whodunit', name: 'A', settings: { category: 'constructor' } }, { type: 'create', game: 'hangman', name: '\u200b', settings: { rounds: 1 } },
      { type: 'settings', settings: { rounds: 1, category: 'sitcoms' } }, { type: 'settings', settings: null }, { type: 'remove', seat: 8 }, { type: 'remove', seat: -1 },
      { type: 'fire', match: 1, seq: 0, cell: 100 }, { type: 'fire', match: 1, seq: 0, cell: 1.5 }, { type: 'fire', match: '1', seq: 0, cell: 1 },
      { type: 'letter', match: 1, turn: 1, letter: 'ab' }, { type: 'letter', match: 1, turn: 1, letter: '1' },
      { type: 'place', match: 1, fleet: [{ id: '__proto__', cells: [1] }] }, { type: 'place', match: 1, fleet: [{ id: 'carrier', cells: [100] }] },
      { type: 'place', match: 1, fleet: [{ id: 'carrier', cells: [1], more: 1 }] }, { type: 'place', match: 1, fleet: Array(6).fill(fleet[4]) },
      { type: 'ask', match: 1, seq: 0, question: '\u200b \u202e' }, { type: 'ask', match: 1, seq: 0, question: 'a'.repeat(QUESTION_MAX + 1) },
      { type: 'answer', match: 1, seq: 0, answer: 'maybe' }, { type: 'pick', match: 1, candidate: 'x'.repeat(101) },
      { type: 'create', game: 'dots', name: 'A', settings: {} }, { type: 'create', game: 'dots', name: 'A', settings: { size: 'huge' } },
      { type: 'create', game: 'dots', name: 'A', settings: { size: 'constructor' } }, { type: 'create', game: 'fourrow', name: 'A', settings: { size: 'small' } },
      { type: 'drop', match: 1, seq: 0, column: 7 }, { type: 'drop', match: 1, seq: 0, column: -1 }, { type: 'line', match: 1, seq: 0, edge: 112 }, { type: 'line', match: 1, seq: 0, edge: '1' },
    ]
    for (const message of bad) expect(frame(message).ok, JSON.stringify(message)).toBe(false)
    expect(parseRoomClientFrame('{').ok).toBe(false)
    expect(parseRoomClientFrame(' '.repeat(ROOM_MAX_FRAME_CHARS) + '{"type":"ping"}').ok).toBe(false)
    expect(parseRoomClientFrame(7).ok).toBe(false)
  })

  it('cleans questions the way nicknames are cleaned', () => {
    expect(normalizeQuestion('  Is\u200b it\n\u202e a   man? ')).toBe('Is it a man?')
    expect(normalizeQuestion('😀'.repeat(QUESTION_MAX))).toHaveLength(QUESTION_MAX * 2)
    expect(normalizeQuestion(12)).toBeNull()
    expect(normalizeQuestion('\ud800')).toBeNull()
  })

  it('knows which settings belong to which game', () => {
    expect(isRoomSettings('battleship', {})).toBe(true)
    expect(isRoomSettings('hangman', { rounds: 2 })).toBe(true)
    expect(isRoomSettings('whodunit', { rounds: 2 })).toBe(false)
  })
})

describe('server messages', () => {
  const view: RoomView = {
    code: 'ABCDEF', game: 'battleship', phase: 'playing', match: 1, you: 0, isHost: true, canStart: false,
    players: [{ seat: 0, name: 'A', connected: true, isHost: true, wins: 0 }], settings: {}, ready: [], result: null,
    board: { kind: 'battleship', stage: 'placing', seq: 0, turn: null, locked: [], yourFleet: null, yourShots: [], yourHits: [], theirShots: [], enemySunk: [], enemyFleet: null, log: [] },
  }
  it('accepts a good view and refuses anything extra or mismatched', () => {
    expect(parseRoomServerMessage({ type: 'state', room: view }).ok).toBe(true)
    expect(isRoomView({ ...view, extra: 1 })).toBe(false)
    expect(isRoomView({ ...view, game: 'hangman', settings: { rounds: 1 } })).toBe(false)
    expect(isRoomView({ ...view, board: { ...view.board, fleets: {} } })).toBe(false)
    expect(isRoomView({ ...view, players: [{ ...view.players[0], token: 't' }] })).toBe(false)
    expect(parseRoomServerMessage({ type: 'welcome', code: 'ABCDEF', token: 'x'.repeat(32), seat: 0 }).ok).toBe(true)
    expect(parseRoomServerMessage({ type: 'error', code: 'nope', message: 'x' }).ok).toBe(false)
    expect(parseRoomServerMessage({ type: 'closed', reason: 'bye' }).ok).toBe(true)
    expect(parseRoomServerMessage({ type: 'pong' }).ok).toBe(true)
  })
})

describe('grid game views', () => {
  const four = (board: object) => isRoomView(room({ game: 'fourrow', board: board as RoomView['board'] }))
  const boxes = (board: object) => isRoomView(room({ game: 'dots', settings: { size: 'small' }, board: board as RoomView['board'] }))

  it('holds four in a row to 42 cells of seats', () => {
    expect(four(fourrow())).toBe(true)
    for (const bad of [{ cells: Array(41).fill(null) }, { cells: Array(42).fill(8) }, { last: 42 }, { line: [42] }, { turn: -1 }, { first: null }, { extra: 1 }])
      expect(four({ ...fourrow(), ...bad }), JSON.stringify(bad)).toBe(false)
  })

  it('holds dots and boxes to the size of its grid and its slots', () => {
    expect(boxes(dots())).toBe(true)
    expect(boxes(dots({ size: 'large', edges: Array(112).fill(1), boxes: Array(49).fill(0), last: 111 }))).toBe(true)
    const slot = dots().slots[0]
    for (const bad of [
      { size: 'medium' }, { size: 'constructor' }, { edges: Array(23).fill(null) }, { boxes: Array(10).fill(null) }, { edges: Array(24).fill(2) }, { turn: 2 }, { last: 24 },
      { slots: [slot] }, { slots: Array(7).fill(slot) }, { slots: [slot, { ...slot, boxes: 10 }] }, { slots: [slot, { ...slot, token: 't' }] },
    ]) expect(boxes({ ...dots(), ...bad }), JSON.stringify(bad)).toBe(false)
  })
})
