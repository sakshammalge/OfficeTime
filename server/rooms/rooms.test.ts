import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRoomManager } from './rooms.ts'
import type { EnterResult, RoomManager, RoomManagerOptions, Session, Sink } from './rooms.ts'
import { assertSecret, fleetA, fleetB } from './test-utils.ts'
import { CLOSE, SEAT_RELEASE_MS, isToken, normalizeCode } from '../../src/games/poker/protocol.ts'
import { NEXT_WORD_MS } from '../../src/games/online/protocol.ts'
import type { RoomClientMessage, RoomGame, RoomServerMessage, RoomSettings, RoomView } from '../../src/games/online/protocol.ts'

function rng(seed: number) {
  let a = seed
  return (n: number) => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n)
  }
}
type Probe = Sink & { frames: string[]; closed: { code: number; reason: string } | null }
const probe = (): Probe => {
  const p: Probe = { frames: [], closed: null, send: m => { if (!p.closed) p.frames.push(JSON.stringify(m)) }, close: (code, reason) => { p.closed ??= { code, reason } } }
  return p
}
const messages = (p: Probe) => p.frames.map(f => JSON.parse(f) as RoomServerMessage)
const view = (p: Probe): RoomView => messages(p).flatMap(m => (m.type === 'state' ? [m.room] : [])).at(-1)!
const board = <K extends RoomGame>(p: Probe) => view(p).board as Extract<NonNullable<RoomView['board']>, { kind: K }>
const errors = (p: Probe) => messages(p).flatMap(m => (m.type === 'error' ? [m.code] : []))

let manager: RoomManager
let n = 0
const make = (options: RoomManagerOptions = {}) => (manager = createRoomManager({ randomInt: rng(7), ...options }))
type Player = { sink: Probe; session: Session; token: string; seat: number; code: string }
function enter(result: EnterResult, sink: Probe): Player {
  if (!result.ok) throw new Error(result.error.code)
  const w = messages(sink).find(m => m.type === 'welcome') as Extract<RoomServerMessage, { type: 'welcome' }>
  return { sink, session: result.session, token: w.token, seat: w.seat, code: w.code }
}
const defaults: Record<RoomGame, RoomSettings> = { battleship: {}, hangman: { rounds: 1 }, whodunit: { category: 'bollywood' }, fourrow: {}, dots: { size: 'small' } }
const host = (game: RoomGame, name = 'Ann', ip = `1.1.1.${++n}`) => { const sink = probe(); return enter(manager.create(ip, game, name, defaults[game], sink), sink) }
const guest = (game: RoomGame, code: string, name = 'Bo', ip = `2.2.2.${++n}`) => { const sink = probe(); return enter(manager.join(ip, game, code, name, sink), sink) }
const resume = (p: Player) => { const sink = probe(); return enter(manager.resume('7.7.7.7', p.code, p.token, sink), sink) }
const send = (p: Player, message: RoomClientMessage) => p.session.handle(message)
const place = (p: Player, fleet = fleetA) => send(p, { type: 'place', match: view(p.sink).match, fleet })
const fire = (p: Player, cell: number) => send(p, { type: 'fire', match: view(p.sink).match, seq: board<'battleship'>(p.sink).seq, cell })
const word = (p: Player, text: string) => send(p, { type: 'word', match: view(p.sink).match, seq: board<'hangman'>(p.sink).seq, word: text })
const letters = (p: Player, text: string) => { for (const letter of text) send(p, { type: 'letter', match: view(p.sink).match, turn: board<'hangman'>(p.sink).turn, letter }) }

beforeEach(() => { vi.useFakeTimers(); n = 0 })
afterEach(() => {
  manager?.close('test over')
  expect(vi.getTimerCount(), 'no leaked timers').toBe(0)
  vi.useRealTimers()
})

describe('seats and two-player matches', () => {
  it('starts by itself when the second player sits down, and both must ask for another', () => {
    make()
    const a = host('battleship')
    expect(normalizeCode(a.code)).toBe(a.code)
    expect(isToken(a.token)).toBe(true)
    expect(view(a.sink)).toMatchObject({ phase: 'lobby', match: 0, board: null, canStart: false, isHost: true })
    send(a, { type: 'start' })
    send(a, { type: 'ready' })
    expect(errors(a.sink)).toEqual(['illegalAction', 'illegalAction'])
    const b = guest('battleship', a.code)
    expect(view(b.sink)).toMatchObject({ phase: 'playing', match: 1, board: { stage: 'placing' } })
    expect(manager.join('3.3.3.3', 'battleship', a.code, 'Cy', probe())).toMatchObject({ ok: false, error: { code: 'roomFull' } })
    place(a)
    place(b, fleetB)
    expect(board<'battleship'>(a.sink).turn).toBe(a.seat)
    const sweep = fleetB.flatMap(s => s.cells)
    sweep.forEach((cell, i) => { fire(a, cell); if (i < sweep.length - 1) fire(b, 30 + i) })
    expect(view(b.sink)).toMatchObject({ phase: 'finished', result: { winners: [{ seat: a.seat, name: 'Ann' }], reason: 'played', leaver: null } })
    expect(view(a.sink).players.map(p => p.wins)).toEqual([1, 0])
    send(a, { type: 'ready' })
    expect(view(b.sink)).toMatchObject({ ready: [a.seat], match: 1 })
    send(b, { type: 'ready' })
    expect(view(a.sink)).toMatchObject({ ready: [], match: 2, phase: 'playing', result: null })
    place(a)
    place(b, fleetB)
    expect(board<'battleship'>(a.sink).turn).toBe(b.seat) // the starter alternates
    send(a, { type: 'fire', match: 1, seq: board<'battleship'>(a.sink).seq, cell: 1 })
    send(a, { type: 'word', match: 2, seq: board<'battleship'>(a.sink).seq, word: 'cat' })
    expect(errors(a.sink).slice(2)).toEqual(['stale', 'illegalAction'])
  })

  it('gives the match to the one who stays, then starts afresh with a newcomer', () => {
    make()
    const a = host('whodunit')
    const b = guest('whodunit', a.code)
    send(a, { type: 'pick', match: 1, candidate: 'Rekha' })
    send(b, { type: 'leave' })
    expect(b.sink.closed!.code).toBe(CLOSE.LEFT)
    expect(view(a.sink)).toMatchObject({ phase: 'finished', result: { winners: [{ seat: 0, name: 'Ann' }], reason: 'left', leaver: 'Bo' }, players: [{ wins: 1 }] })
    send(a, { type: 'pick', match: 1, candidate: 'Kajol' })
    send(a, { type: 'ready' })
    expect(errors(a.sink)).toEqual(['illegalAction', 'notEnoughPlayers'])
    const c = guest('whodunit', a.code, 'Cy')
    expect(view(c.sink)).toMatchObject({ phase: 'playing', match: 2, result: null, board: { stage: 'picking', yourSecret: null, picked: [] } })
  })

  it('keeps an away seat for five minutes, resumes it, replaces a second window and moves the host', () => {
    make()
    const a = host('battleship')
    const b = guest('battleship', a.code)
    place(a)
    a.session.disconnect()
    expect(view(b.sink).players[0]).toMatchObject({ connected: false, isHost: true })
    vi.advanceTimersByTime(30_000)
    expect(view(b.sink)).toMatchObject({ isHost: true })
    vi.advanceTimersByTime(SEAT_RELEASE_MS - 31_000)
    const again = resume(a)
    expect(again.seat).toBe(a.seat)
    expect(view(again.sink)).toMatchObject({ isHost: false, board: { yourFleet: fleetA } })
    const third = resume(again)
    expect(again.sink.closed!.code).toBe(CLOSE.REPLACED)
    send(again, { type: 'leave' }) // the replaced window has no say
    expect(view(third.sink).players).toHaveLength(2)
    third.session.disconnect()
    vi.advanceTimersByTime(SEAT_RELEASE_MS)
    expect(view(b.sink)).toMatchObject({ phase: 'finished', result: { reason: 'left', leaver: 'Ann' } })
    expect(manager.resume('7.7.7.7', a.code, a.token, probe())).toMatchObject({ ok: false, error: { code: 'notFound' } })
  })

  it('keeps host powers with the host', () => {
    make()
    const a = host('whodunit')
    const b = guest('whodunit', a.code)
    send(b, { type: 'remove', seat: a.seat })
    send(b, { type: 'settings', settings: { category: 'sitcoms' } })
    expect(errors(b.sink)).toEqual(['notHost', 'notHost'])
    send(a, { type: 'settings', settings: { category: 'sitcoms' } })
    send(a, { type: 'remove', seat: a.seat })
    send(a, { type: 'remove', seat: 5 })
    expect(errors(a.sink)).toEqual(['illegalAction', 'illegalAction', 'illegalAction'])
    send(a, { type: 'remove', seat: b.seat })
    expect(b.sink.closed!.code).toBe(CLOSE.REMOVED)
    send(a, { type: 'settings', settings: { rounds: 1 } })
    expect(errors(a.sink).at(-1)).toBe('badMessage')
    send(a, { type: 'settings', settings: { category: 'sitcoms' } })
    expect(view(a.sink).settings).toEqual({ category: 'sitcoms' })
    guest('whodunit', a.code, 'Cy')
    expect(board<'whodunit'>(a.sink).category).toBe('sitcoms')
    send(a, { type: 'create', game: 'hangman', name: 'x', settings: { rounds: 1 } })
    expect(errors(a.sink).at(-1)).toBe('alreadyInRoom')
  })
})

describe('hangman rooms', () => {
  it('waits for the host, reveals on a timer, handles late joiners and keeps every secret', () => {
    make()
    const a = host('hangman')
    send(a, { type: 'start' })
    expect(errors(a.sink)).toEqual(['notEnoughPlayers'])
    const b = guest('hangman', a.code)
    expect(view(a.sink)).toMatchObject({ phase: 'lobby', canStart: true })
    expect(view(b.sink).canStart).toBe(false)
    const c = guest('hangman', a.code, 'Cy')
    send(b, { type: 'start' })
    send(a, { type: 'start' })
    expect(view(c.sink)).toMatchObject({ phase: 'playing', canStart: false, board: { setter: a.seat, turns: 3 } })
    word(a, 'walrus')
    send(b, { type: 'skip', match: 1, seq: board<'hangman'>(b.sink).seq })
    send(b, { type: 'ready' })
    expect(errors(b.sink)).toEqual(['notHost', 'notHost', 'illegalAction'])
    const d = guest('hangman', a.code, 'Di')
    letters(b, 'WZ')
    const before = c.sink.frames.length
    letters(b, 'W') // a repeat tells nobody anything
    expect(c.sink.frames).toHaveLength(before)
    const back = resume(b)
    expect(board<'hangman'>(back.sink)).toMatchObject({ guesses: ['W', 'Z'], word: null })
    letters(c, 'Q')
    const sent = (...all: string[]) => new Map([[1, new Set(all)]])
    const others = (p: Player) => [a, b, c, d].filter(o => o.seat !== p.seat).map(o => o.token)
    assertSecret(back.sink.frames, { token: b.token, otherTokens: others(b), words: ['WALRUS'], letters: sent('W', 'Z') })
    assertSecret(c.sink.frames, { token: c.token, otherTokens: others(c), words: ['WALRUS'], letters: sent('Q') })
    assertSecret(d.sink.frames, { token: d.token, otherTokens: others(d), words: ['WALRUS'], letters: sent() })
    send(a, { type: 'remove', seat: d.seat }) // somebody leaving mid-word opens nothing
    assertSecret(c.sink.frames, { token: c.token, otherTokens: others(c), words: ['WALRUS'], letters: sent('Q') })
    letters(back, 'ALRUS')
    send(a, { type: 'skip', match: 1, seq: board<'hangman'>(a.sink).seq })
    expect(board<'hangman'>(c.sink)).toMatchObject({ stage: 'reveal', word: 'WALRUS', nextMs: NEXT_WORD_MS })
    vi.advanceTimersByTime(NEXT_WORD_MS - 1)
    expect(board<'hangman'>(c.sink).stage).toBe('reveal')
    vi.advanceTimersByTime(1)
    expect(board<'hangman'>(c.sink)).toMatchObject({ stage: 'setting', setter: b.seat, turn: 2, nextMs: null })
    // the setter of this turn walks off: on to the next one
    send(back, { type: 'leave' })
    expect(board<'hangman'>(c.sink)).toMatchObject({ stage: 'setting', setter: c.seat, turn: 3, turns: 3 })
    word(c, 'ox')
    letters(a, 'OX')
    vi.advanceTimersByTime(NEXT_WORD_MS)
    expect(view(c.sink)).toMatchObject({ phase: 'finished', canStart: false, result: { winners: [{ seat: a.seat, name: 'Ann' }], reason: 'played' } })
    expect(view(a.sink)).toMatchObject({ canStart: true })
    send(a, { type: 'start' })
    expect(view(c.sink)).toMatchObject({ phase: 'playing', match: 2, board: { turn: 1, recap: [] } })
    send(c, { type: 'leave' })
    expect(view(a.sink)).toMatchObject({ phase: 'finished', result: { reason: 'left', leaver: 'Cy', winners: [{ seat: a.seat, name: 'Ann' }] } })
    expect(view(a.sink).players[0].wins).toBe(2)
  })

  it('seats eight and no more', () => {
    make()
    const a = host('hangman')
    for (let i = 0; i < 7; i++) guest('hangman', a.code, `G${i}`)
    expect(manager.join('3.3.3.3', 'hangman', a.code, 'Ninth', probe())).toMatchObject({ ok: false, error: { code: 'roomFull' } })
    expect(view(a.sink).players).toHaveLength(8)
  })
})

const drop = (p: Player, column: number) => send(p, { type: 'drop', match: view(p.sink).match, seq: board<'fourrow'>(p.sink).seq, column })
const line = (p: Player, edge: number) => send(p, { type: 'line', match: view(p.sink).match, seq: board<'dots'>(p.sink).seq, edge })

describe('four in a row rooms', () => {
  it('starts with two, alternates who starts and forfeits a leaver', () => {
    make()
    const a = host('fourrow')
    send(a, { type: 'start' })
    expect(errors(a.sink)).toEqual(['illegalAction'])
    const b = guest('fourrow', a.code)
    expect(manager.join('3.3.3.3', 'fourrow', a.code, 'Cy', probe())).toMatchObject({ ok: false, error: { code: 'roomFull' } })
    expect(view(b.sink)).toMatchObject({ phase: 'playing', canStart: false, board: { first: a.seat, turn: a.seat } })
    for (const column of [0, 1, 0, 1, 0, 1, 0]) drop(board<'fourrow'>(a.sink).turn === a.seat ? a : b, column)
    expect(view(b.sink)).toMatchObject({ phase: 'finished', result: { winners: [{ seat: a.seat, name: 'Ann' }], reason: 'played', leaver: null } })
    send(a, { type: 'ready' })
    send(b, { type: 'ready' })
    expect(view(a.sink)).toMatchObject({ match: 2, board: { first: b.seat, turn: b.seat, last: null } })
    send(a, { type: 'leave' })
    expect(view(b.sink)).toMatchObject({ phase: 'finished', result: { winners: [{ seat: b.seat, name: 'Bo' }], reason: 'left', leaver: 'Ann' } })
  })
})

describe('dots and boxes rooms', () => {
  it('waits for the host, lets a newcomer watch and gives a freed seat none of the old boxes', () => {
    make()
    const a = host('dots')
    send(a, { type: 'start' })
    expect(errors(a.sink)).toEqual(['notEnoughPlayers'])
    const b = guest('dots', a.code)
    expect(view(a.sink)).toMatchObject({ phase: 'lobby', canStart: true })
    const c = guest('dots', a.code, 'Cy')
    send(b, { type: 'start' })
    send(a, { type: 'start' })
    expect(view(c.sink)).toMatchObject({ phase: 'playing', canStart: false, board: { turn: 0, size: 'small' } })
    send(a, { type: 'settings', settings: { size: 'large' } })
    expect(errors(a.sink).at(-1)).toBe('illegalAction')
    const d = guest('dots', a.code, 'Di')
    expect(board<'dots'>(d.sink).slots.map(s => s.name)).toEqual(['Ann', 'Bo', 'Cy'])
    line(d, 0)
    expect(errors(d.sink)).toEqual(['illegalAction'])
    line(a, 0); line(b, 3); line(c, 12); line(a, 13) // Ann closes a box and keeps the turn
    line(a, 1)
    expect(board<'dots'>(d.sink)).toMatchObject({ turn: 1, slots: [{ boxes: 1 }, { boxes: 0 }, { boxes: 0 }] })
    send(b, { type: 'leave' }) // on their own turn
    expect(view(a.sink)).toMatchObject({ phase: 'playing', result: null, board: { turn: 2 } })
    const e = guest('dots', a.code, 'Ed')
    expect(e.seat).toBe(b.seat)
    line(e, 2)
    expect(errors(e.sink)).toEqual(['illegalAction'])
    expect(board<'dots'>(e.sink).slots[1]).toEqual({ seat: null, name: 'Bo', boxes: 0 })
    send(a, { type: 'leave' })
    // two watchers are still seated, but only Cy is left playing
    expect(view(c.sink)).toMatchObject({ phase: 'finished', result: { winners: [{ seat: c.seat, name: 'Cy' }], reason: 'left', leaver: 'Ann' } })
    expect(view(c.sink).players.find(p => p.seat === c.seat)!.wins).toBe(1)
    expect(view(e.sink)).toMatchObject({ isHost: true, canStart: true })
    send(e, { type: 'ready' })
    expect(errors(e.sink).at(-1)).toBe('illegalAction')
    send(e, { type: 'start' })
    expect(view(d.sink)).toMatchObject({ phase: 'playing', match: 2, result: null, board: { turn: 1 } })
    expect(board<'dots'>(d.sink).slots.map(s => s.name)).toEqual(['Ed', 'Cy', 'Di'])
    expect(board<'dots'>(d.sink).edges.every(edge => edge === null)).toBe(true)
    for (let edge = 0; edge < 24; edge++) line([e, c, d].find(p => p.seat === board<'dots'>(d.sink).slots[board<'dots'>(d.sink).turn!].seat)!, edge)
    expect(view(d.sink)).toMatchObject({ phase: 'finished', result: { reason: 'played', leaver: null } })
    expect(view(d.sink).result!.winners.length).toBeGreaterThan(0)
  })

  it('seats six and no more', () => {
    make()
    const a = host('dots')
    for (let i = 0; i < 5; i++) guest('dots', a.code, `G${i}`)
    expect(manager.join('3.3.3.3', 'dots', a.code, 'Seventh', probe())).toMatchObject({ ok: false, error: { code: 'roomFull' } })
    send(a, { type: 'start' })
    expect(board<'dots'>(a.sink).slots).toHaveLength(6)
  })
})

describe('limits and lifetimes', () => {
  it('names the right game for a code and throttles only wrong codes', () => {
    make()
    const a = host('hangman')
    for (let i = 0; i < 20; i++) {
      expect(manager.join('8.8.8.8', 'battleship', a.code, 'Eve', probe())).toMatchObject({
        ok: false, error: { code: 'wrongGame', message: 'That code is for a Hangman room. Open Hangman to join it.' },
      })
    }
    for (let i = 0; i < 11; i++) manager.join('8.8.8.8', 'hangman', 'QQQQQQ', 'Eve', probe())
    expect(manager.resume('8.8.8.8', a.code, 'x'.repeat(32), probe())).toEqual(manager.resume('6.6.6.6', 'ZZZZZZ', a.token, probe()))
    expect(manager.join('8.8.8.8', 'hangman', a.code, 'Eve', probe())).toMatchObject({ ok: false, error: { code: 'rateLimited' } })
    vi.advanceTimersByTime(10 * 60_000)
    expect(manager.join('8.8.8.8', 'hangman', a.code, 'Eve', probe()).ok).toBe(true)
  })

  it('limits rooms overall, per address and per hour, and checks names and settings', () => {
    make({ maxRooms: 3, maxRoomsPerIp: 2 })
    const open = (ip: string) => manager.create(ip, 'battleship', 'A', {}, probe())
    expect(open('1.1.1.1').ok && open('1.1.1.1').ok).toBe(true)
    expect(open('1.1.1.1')).toMatchObject({ ok: false, error: { code: 'tooManyRooms' } })
    expect(open('1.1.1.2').ok).toBe(true)
    expect(open('1.1.1.3')).toMatchObject({ ok: false, error: { code: 'tooManyRooms' } })
    expect(manager.create('4.4.4.4', 'hangman', 'A', {}, probe())).toMatchObject({ ok: false, error: { code: 'badMessage' } })
    expect(manager.create('4.4.4.4', 'battleship', '\u200b', {}, probe())).toMatchObject({ ok: false, error: { code: 'badMessage' } })
    manager.close('x')
    make({ createsPerHour: 2, maxRoomsPerIp: 10 })
    expect(open('1.1.1.1').ok && open('1.1.1.1').ok).toBe(true)
    expect(open('1.1.1.1')).toMatchObject({ ok: false, error: { code: 'tooManyRooms' } })
    vi.advanceTimersByTime(3_600_000)
    expect(open('1.1.1.1').ok).toBe(true)
  })

  it('numbers a repeated nickname', () => {
    make()
    const a = host('battleship', 'Sam')
    const b = guest('battleship', a.code, 'sam')
    expect(view(b.sink).players[1].name).toBe('sam 2')
  })

  it('closes an empty room after five minutes and a quiet one after two hours', () => {
    make()
    const a = host('battleship')
    a.session.disconnect()
    vi.advanceTimersByTime(5 * 60_000)
    expect(manager.roomCount()).toBe(0)
    const b = host('battleship')
    const c = guest('battleship', b.code)
    vi.advanceTimersByTime(3_600_000)
    place(b)
    vi.advanceTimersByTime(2 * 3_600_000 - 1)
    place(c, fleetA.slice(1)) // a refused message does not count
    expect(manager.roomCount()).toBe(1)
    vi.advanceTimersByTime(1)
    expect(manager.roomCount()).toBe(0)
    expect(c.sink.closed!.code).toBe(CLOSE.TABLE_CLOSED)
  })

  it('closes when the last player leaves', () => {
    make()
    const a = host('hangman')
    send(a, { type: 'leave' })
    expect(manager.roomCount()).toBe(0)
  })
})
