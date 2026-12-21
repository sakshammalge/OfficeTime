import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTableManager } from './tables.ts'
import type { ManagerOptions, Session, Sink, TableManager } from './tables.ts'
import { CLOSE, NEXT_HAND_MS, SEAT_RELEASE_MS, TURN_MS, isToken, normalizeCode } from '../../src/games/poker/protocol.ts'
import type { ClientMessage, ServerMessage, TableView } from '../../src/games/poker/protocol.ts'

function rng(seed: number) {
  let a = seed
  return (n: number) => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n)
  }
}
type Probe = Sink & { messages: ServerMessage[]; closed: { code: number; reason: string } | null }
const probe = (): Probe => {
  const p: Probe = { messages: [], closed: null, send: m => { if (!p.closed) p.messages.push(m) }, close: (code, reason) => { p.closed ??= { code, reason } } }
  return p
}
const view = (p: Probe): TableView => {
  const states = p.messages.filter(m => m.type === 'state')
  return (states[states.length - 1] as { table: TableView }).table
}
const errors = (p: Probe) => p.messages.flatMap(m => (m.type === 'error' ? [m.code] : []))
const welcome = (p: Probe) => p.messages.find(m => m.type === 'welcome') as Extract<ServerMessage, { type: 'welcome' }>

let manager: TableManager
let n = 0
const make = (options: ManagerOptions = {}) => (manager = createTableManager({ randomInt: rng(42), ...options }))
type Player = { sink: Probe; session: Session; token: string; seat: number }
function enter(result: ReturnType<TableManager['create']>, sink: Probe): Player {
  if (!result.ok) throw new Error(result.error.code)
  const w = welcome(sink)
  return { sink, session: result.session, token: w.token, seat: w.seat }
}
const host = (ip = `1.1.1.${++n}`) => { const sink = probe(); return enter(manager.create(ip, 'Host', sink), sink) }
const guest = (code: string, name = 'Guest', ip = `2.2.2.${++n}`) => { const sink = probe(); return enter(manager.join(ip, code, name, sink), sink) }
const codeOf = (p: Player) => p.session.code
const send = (p: Player, message: ClientMessage) => p.session.handle(message)
// Acts for whoever is on turn: check or call.
function actFor(p: Player) {
  const v = view(p.sink)
  if (v.turn !== p.seat || !v.legal) return false
  send(p, { type: 'action', handId: v.handId, seq: v.seq, action: v.legal.canCheck ? 'check' : 'call' })
  return true
}
function playHand(players: Player[]) {
  for (let i = 0; i < 80 && view(players[0].sink).phase !== 'complete'; i++) players.forEach(actFor)
}

beforeEach(() => { vi.useFakeTimers(); n = 0 })
afterEach(() => {
  manager?.close('test over')
  expect(vi.getTimerCount(), 'no leaked timers').toBe(0)
  vi.useRealTimers()
})

describe('creating, joining and tokens', () => {
  it('seats the creator as host and sends each token only to its owner', () => {
    make()
    const a = host()
    expect(normalizeCode(codeOf(a))).toBe(codeOf(a))
    expect(isToken(a.token)).toBe(true)
    expect(a.token.length).toBeGreaterThanOrEqual(32)
    const b = guest(codeOf(a))
    expect(view(a.sink)).toMatchObject({ isHost: true, you: a.seat })
    expect(view(b.sink)).toMatchObject({ isHost: false, you: b.seat })
    expect(a.token).not.toBe(b.token)
    for (const [p, other] of [[a, b], [b, a]] as const) {
      const text = JSON.stringify(p.sink.messages.filter(m => m.type !== 'welcome'))
      expect(text).not.toContain(p.token)
      expect(text).not.toContain(other.token)
    }
    expect(JSON.stringify(a.sink.messages)).not.toContain(b.token)
    expect(view(a.sink).seats.filter(Boolean)).toHaveLength(2)
  })

  it('gives duplicate nicknames a number and rejects invalid ones', () => {
    make()
    const a = host()
    const b = guest(codeOf(a), 'Host')
    expect(view(b.sink).seats[b.seat]!.name).toBe('Host 2')
    const bad = probe()
    expect(manager.join('9.9.9.9', codeOf(a), '​', bad)).toMatchObject({ ok: false, error: { code: 'badMessage' } })
  })

  it('answers unknown codes and bad tokens the same way and throttles guessing per address', () => {
    make()
    const a = host()
    const code = codeOf(a)
    const unknown = manager.resume('8.8.8.8', 'ZZZZZZ', a.token, probe())
    const wrong = manager.resume('8.8.8.8', code, 'x'.repeat(32), probe())
    const missing = manager.join('8.8.8.8', 'ZZZZZY', 'Eve', probe())
    expect(unknown).toEqual(wrong)
    expect(missing).toEqual(unknown)
    for (let i = 0; i < 9; i++) manager.join('8.8.8.8', `QQQQQ${i + 2}`, 'Eve', probe())
    expect(manager.join('8.8.8.8', 'ABCDE2', 'Eve', probe())).toMatchObject({ ok: false, error: { code: 'rateLimited' } })
    expect(manager.resume('8.8.8.8', code, a.token, probe())).toMatchObject({ ok: false, error: { code: 'rateLimited' } })
    expect(manager.join('8.8.4.4', 'ABCDE2', 'Eve', probe())).toMatchObject({ ok: false, error: { code: 'notFound' } })
    vi.advanceTimersByTime(11 * 60_000)
    expect(manager.resume('8.8.8.8', code, a.token, probe()).ok).toBe(true)
  })

  it('limits tables overall and per address', () => {
    make({ maxTables: 3, maxTablesPerIp: 2 })
    expect(manager.create('1.1.1.1', 'A', probe()).ok).toBe(true)
    expect(manager.create('1.1.1.1', 'A', probe()).ok).toBe(true)
    expect(manager.create('1.1.1.1', 'A', probe())).toMatchObject({ ok: false, error: { code: 'tooManyTables' } })
    expect(manager.create('1.1.1.2', 'B', probe()).ok).toBe(true)
    expect(manager.create('1.1.1.3', 'C', probe())).toMatchObject({ ok: false, error: { code: 'tooManyTables' } })
    expect(manager.tableCount()).toBe(3)
  })

  it('fills at eight seats and by default allows 50 tables', () => {
    make()
    const a = host()
    for (let i = 0; i < 7; i++) guest(codeOf(a), `G${i}`)
    expect(manager.join('3.3.3.3', codeOf(a), 'Ninth', probe())).toMatchObject({ ok: false, error: { code: 'tableFull' } })
    manager.close('x')
    make()
    for (let i = 0; i < 50; i++) expect(manager.create(`10.0.${i}.1`, 'P', probe()).ok).toBe(true)
    expect(manager.create('10.9.9.9', 'P', probe())).toMatchObject({ ok: false, error: { code: 'tooManyTables' } })
  })
})

describe('host powers and hands', () => {
  it('lets only the host start and add bots, and starting needs two eligible players', () => {
    make()
    const a = host()
    const b = guest(codeOf(a))
    send(b, { type: 'start' })
    send(b, { type: 'addBot' })
    send(b, { type: 'removeSeat', seat: a.seat })
    expect(errors(b.sink)).toEqual(['notHost', 'notHost', 'notHost'])
    send(a, { type: 'removeSeat', seat: a.seat })
    expect(errors(a.sink)).toEqual(['illegalAction'])
    send(a, { type: 'addBot' })
    expect(view(a.sink).seats.filter(s => s?.isBot)).toHaveLength(1)
    expect(view(a.sink).seats.find(s => s?.isBot)!.name).toMatch(/^Bot /)
    const solo = host()
    send(solo, { type: 'start' })
    expect(errors(solo.sink)).toEqual(['notEnoughPlayers'])
    send(a, { type: 'start' })
    expect(view(a.sink).phase).toBe('preflop')
    send(a, { type: 'start' })
    expect(errors(a.sink)).toEqual(['illegalAction', 'handInProgress'])
  })

  it('starts the next hand automatically after the delay, longer when the board was run out', () => {
    make()
    const a = host()
    const b = guest(codeOf(a))
    send(a, { type: 'start' })
    playHand([a, b])
    expect(view(a.sink)).toMatchObject({ phase: 'complete', handId: 1 })
    expect(view(a.sink).nextHandMs).toBeGreaterThan(NEXT_HAND_MS - 1)
    vi.advanceTimersByTime(NEXT_HAND_MS - 1)
    expect(view(a.sink).handId).toBe(1)
    vi.advanceTimersByTime(1)
    expect(view(a.sink)).toMatchObject({ handId: 2, phase: 'preflop' })
    // everyone all-in preflop: the board is run out, so the reveal gets extra time
    const turn = (p: Player) => { const v = view(p.sink); return v.turn === p.seat ? v : null }
    const first = [a, b].find(turn)!
    const v = turn(first)!
    send(first, { type: 'action', handId: v.handId, seq: v.seq, action: 'raise', to: v.legal!.maxRaiseTo })
    const second = [a, b].find(turn)!
    const w = turn(second)!
    send(second, { type: 'action', handId: w.handId, seq: w.seq, action: 'call' })
    expect(view(a.sink).phase).toBe('complete')
    expect(view(a.sink).nextHandMs).toBeGreaterThan(NEXT_HAND_MS + 3000)
  })

  it('waits when fewer than two can play, and resumes by itself when enough can', () => {
    make()
    const a = host()
    const b = guest(codeOf(a))
    send(a, { type: 'start' })
    send(b, { type: 'sitOut', value: true })
    playHand([a, b])
    vi.advanceTimersByTime(20_000)
    expect(view(a.sink)).toMatchObject({ phase: 'complete', handId: 1, nextHandMs: null })
    send(b, { type: 'sitOut', value: false })
    expect(view(a.sink).nextHandMs).not.toBeNull()
    vi.advanceTimersByTime(5000)
    expect(view(a.sink).handId).toBe(2)
  })

  it('players who join mid-hand wait for the next one', () => {
    make()
    const a = host()
    const b = guest(codeOf(a))
    send(a, { type: 'start' })
    const c = guest(codeOf(a), 'Late')
    expect(view(c.sink)).toMatchObject({ phase: 'preflop', yourCards: [] })
    expect(view(c.sink).seats[c.seat]!.inHand).toBe(false)
    playHand([a, b])
    vi.advanceTimersByTime(NEXT_HAND_MS)
    expect(view(c.sink).yourCards).toHaveLength(2)
  })

  it('rejects stale and illegal actions with typed errors and ignores nobody else', () => {
    make()
    const a = host()
    const b = guest(codeOf(a))
    send(a, { type: 'start' })
    const v = view(a.sink)
    const actor = v.turn === a.seat ? a : b
    const other = actor === a ? b : a
    send(actor, { type: 'action', handId: v.handId, seq: v.seq - 1, action: 'call' })
    send(other, { type: 'action', handId: v.handId, seq: v.seq, action: 'call' })
    send(actor, { type: 'action', handId: v.handId, seq: v.seq, action: 'check' })
    send(actor, { type: 'action', handId: v.handId, seq: v.seq, action: 'raise', to: 5 })
    expect(errors(actor.sink)).toEqual(['stale', 'illegalAction', 'belowMinimum'])
    expect(errors(other.sink)).toEqual(['notYourTurn'])
    expect(view(a.sink).seq).toBe(v.seq)
  })

  it('bots play after a short delay and top up when broke', () => {
    make()
    const a = host()
    send(a, { type: 'addBot' })
    send(a, { type: 'addBot' })
    send(a, { type: 'start' })
    for (let i = 0; i < 400 && view(a.sink).phase !== 'complete'; i++) {
      actFor(a)
      vi.advanceTimersByTime(500)
    }
    expect(view(a.sink).phase).toBe('complete')
    const state = manager.debugState(codeOf(a))!
    state.seats.forEach(p => { if (p?.isBot) p.stack = 0 }) // server-side truth, mutated only to set up the test
    vi.advanceTimersByTime(NEXT_HAND_MS + 10_000)
    const bots = manager.debugState(codeOf(a))!.seats.filter(p => p?.isBot)
    expect(bots.every(p => p!.stack > 0)).toBe(true)
  })
})

describe('timers and presence', () => {
  it('acts for a slow player: check when possible, otherwise fold, and sits out after two in a row', () => {
    make()
    const a = host()
    const b = guest(codeOf(a))
    send(a, { type: 'start' })
    const first = view(a.sink)
    const slow = first.turn === a.seat ? a : b
    const fast = slow === a ? b : a
    expect(first.turnMsLeft).toBe(TURN_MS)
    vi.advanceTimersByTime(TURN_MS)
    expect(view(fast.sink).phase).toBe('complete') // heads-up small blind folded
    expect(view(fast.sink).seats[slow.seat]!.folded).toBe(true)
    expect(view(fast.sink).seats[slow.seat]!.sittingOut).toBe(false)
    vi.advanceTimersByTime(NEXT_HAND_MS)
    for (let i = 0; i < 30 && view(fast.sink).seats[slow.seat]!.sittingOut === false; i++) {
      const v = view(fast.sink)
      if (v.phase === 'complete') { vi.advanceTimersByTime(NEXT_HAND_MS); continue }
      if (v.turn === fast.seat) actFor(fast)
      else vi.advanceTimersByTime(TURN_MS)
    }
    expect(view(fast.sink).seats[slow.seat]!.sittingOut).toBe(true)
  })

  it('acting resets the timeout count', () => {
    make()
    const a = host()
    const b = guest(codeOf(a))
    send(a, { type: 'start' })
    const slow = view(a.sink).turn === a.seat ? a : b
    vi.advanceTimersByTime(TURN_MS) // first timeout: folds the small blind
    vi.advanceTimersByTime(NEXT_HAND_MS)
    playHand([a, b]) // slow acts normally in this hand
    vi.advanceTimersByTime(NEXT_HAND_MS)
    expect(view(a.sink).turn).toBe(slow.seat)
    vi.advanceTimersByTime(TURN_MS) // one timeout again, not two in a row
    expect(view(a.sink).seats[slow.seat]!.sittingOut).toBe(false)
  })

  it('keeps a disconnected seat, runs its clock, resumes on the same seat and replaces a second connection', () => {
    make()
    const a = host()
    const b = guest(codeOf(a))
    send(a, { type: 'start' })
    const gone = view(a.sink).turn === a.seat ? b : a
    const stay = gone === a ? b : a
    gone.session.disconnect()
    expect(view(stay.sink).seats[gone.seat]!.connected).toBe(false)
    vi.advanceTimersByTime(TURN_MS)
    expect(view(stay.sink).seats[gone.seat]).not.toBeNull()
    const back = probe()
    const again = enter(manager.resume('5.5.5.5', codeOf(a), gone.token, back), back)
    expect(again.seat).toBe(gone.seat)
    expect(view(back).you).toBe(gone.seat)
    expect(view(stay.sink).seats[gone.seat]!.connected).toBe(true)
    const third = probe()
    enter(manager.resume('5.5.5.5', codeOf(a), gone.token, third), third)
    expect(back.closed).toMatchObject({ code: CLOSE.REPLACED })
    expect(back.messages.at(-1)).toMatchObject({ type: 'closed' })
    again.session.disconnect() // the replaced connection closing later must not mark the seat away
    expect(view(stay.sink).seats[gone.seat]!.connected).toBe(true)
    expect(JSON.stringify(third.messages.filter(m => m.type !== 'welcome'))).not.toContain(gone.token)
  })

  it('releases a seat after five minutes away and then refuses the token', () => {
    make()
    const a = host()
    const b = guest(codeOf(a))
    b.session.disconnect()
    vi.advanceTimersByTime(SEAT_RELEASE_MS - 1)
    expect(view(a.sink).seats[b.seat]).not.toBeNull()
    vi.advanceTimersByTime(1)
    expect(view(a.sink).seats[b.seat]).toBeNull()
    expect(manager.resume('6.6.6.6', codeOf(a), b.token, probe())).toMatchObject({ ok: false, error: { code: 'notFound' } })
  })

  it('does not leave a returning player sat out unless they had timed out twice', () => {
    make()
    const a = host()
    const b = guest(codeOf(a))
    b.session.disconnect()
    const back = probe()
    enter(manager.resume('7.7.7.7', codeOf(a), b.token, back), back)
    expect(view(back).seats[b.seat]!.sittingOut).toBe(false)
  })

  it('passes the host to a connected human after 30 seconds away, or at once when the host leaves', () => {
    make()
    const a = host()
    const b = guest(codeOf(a))
    const c = guest(codeOf(a))
    a.session.disconnect()
    vi.advanceTimersByTime(29_999)
    expect(view(b.sink).seats[a.seat]!.isHost).toBe(true)
    vi.advanceTimersByTime(1)
    expect(view(b.sink).seats[b.seat]!.isHost).toBe(true)
    expect(view(b.sink).isHost).toBe(true)
    send(b, { type: 'leave' })
    expect(b.sink.closed).toMatchObject({ code: CLOSE.LEFT })
    expect(view(c.sink).isHost).toBe(true)
    expect(view(c.sink).seats[a.seat]!.isHost).toBe(false)
  })

  it('never starts a hand with no connected human and carries on when one returns', () => {
    make()
    const a = host()
    const b = guest(codeOf(a))
    send(a, { type: 'start' })
    playHand([a, b])
    a.session.disconnect()
    b.session.disconnect()
    vi.advanceTimersByTime(NEXT_HAND_MS * 3)
    expect(manager.debugState(codeOf(a))!.handId).toBe(1)
    const back = probe()
    enter(manager.resume('4.4.4.4', codeOf(a), a.token, back), back)
    vi.advanceTimersByTime(10_000)
    expect(view(back).handId).toBe(2)
  })

  it('closes a table that has had no connected human for five minutes', () => {
    make()
    const a = host()
    send(a, { type: 'addBot' })
    a.session.disconnect()
    vi.advanceTimersByTime(5 * 60_000 - 1)
    expect(manager.tableCount()).toBe(1)
    vi.advanceTimersByTime(1)
    expect(manager.tableCount()).toBe(0)
    expect(manager.resume('4.4.4.4', codeOf(a), a.token, probe())).toMatchObject({ ok: false })
  })
})

describe('seats and leaving', () => {
  it('lets the host remove a player or bot, closing the removed player and voiding their token', () => {
    make()
    const a = host()
    const b = guest(codeOf(a))
    send(a, { type: 'addBot' })
    const bot = view(a.sink).seats.find(s => s?.isBot)!.seat
    send(a, { type: 'removeSeat', seat: bot })
    send(a, { type: 'removeSeat', seat: b.seat })
    expect(b.sink.closed).toMatchObject({ code: CLOSE.REMOVED })
    expect(view(a.sink).seats.filter(Boolean)).toHaveLength(1)
    expect(manager.resume('4.4.4.4', codeOf(a), b.token, probe()).ok).toBe(false)
    send(a, { type: 'removeSeat', seat: 6 })
    expect(errors(a.sink)).toEqual(['noSuchSeat'])
  })

  it('folds a leaving player mid-hand and frees the seat afterwards', () => {
    make()
    const a = host()
    const b = guest(codeOf(a))
    const c = guest(codeOf(a))
    send(a, { type: 'start' })
    send(c, { type: 'leave' })
    expect(c.sink.closed).toMatchObject({ code: CLOSE.LEFT })
    playHand([a, b])
    expect(view(a.sink).seats[c.seat]).toBeNull()
  })

  it('supports rebuy only when broke and sit-out toggling', () => {
    make()
    const a = host()
    const b = guest(codeOf(a))
    send(b, { type: 'rebuy' })
    expect(errors(b.sink)).toEqual(['cannotRebuy'])
    manager.debugState(codeOf(a))!.seats[b.seat]!.stack = 0
    send(b, { type: 'sitOut', value: true })
    expect(view(a.sink).seats[b.seat]!.sittingOut).toBe(true)
    send(b, { type: 'rebuy' })
    expect(view(b.sink).seats[b.seat]!.stack).toBe(2000)
  })

  it('rejects messages from a connection that has been replaced', () => {
    make()
    const a = host()
    const fresh = probe()
    enter(manager.resume('4.4.4.4', codeOf(a), a.token, fresh), fresh)
    const before = a.sink.messages.length
    send(a, { type: 'addBot' })
    expect(view(fresh).seats.filter(s => s?.isBot)).toHaveLength(0)
    expect(a.sink.messages.length).toBe(before)
  })
})

describe('shutdown', () => {
  it('tells everyone, closes them politely and refuses new tables', () => {
    make()
    const a = host()
    const b = guest(codeOf(a))
    manager.close('The server is restarting.')
    for (const p of [a, b]) {
      expect(p.sink.messages.at(-1)).toEqual({ type: 'closed', reason: 'The server is restarting.' })
      expect(p.sink.closed).toMatchObject({ code: CLOSE.GOING_AWAY })
    }
    expect(manager.create('1.2.3.4', 'X', probe())).toMatchObject({ ok: false, error: { code: 'serverBusy' } })
    expect(manager.tableCount()).toBe(0)
  })
})

describe('busted players against a bot', () => {
  const shove = (p: Player) => {
    const v = view(p.sink)
    if (v.turn !== p.seat || !v.legal) return
    const action = v.legal.canRaise ? { action: 'raise' as const, to: v.legal.maxRaiseTo } : { action: v.legal.canCheck ? 'check' as const : 'call' as const }
    send(p, { type: 'action', handId: v.handId, seq: v.seq, ...action })
  }
  // Both players shove until one busts, then stops at the end of that hand (before the pause elapses).
  function playUntilBust(a: Player, who: 'bot' | 'human') {
    for (let i = 0; i < 4000; i++) {
      const v = view(a.sink)
      const seats = v.seats.filter(Boolean)
      const bust = seats.find(s => s!.stack === 0)
      if (v.phase === 'complete' && bust && bust.isBot === (who === 'bot')) return v
      if (v.phase === 'complete' && v.canRebuy) send(a, { type: 'rebuy' })
      shove(a)
      vi.advanceTimersByTime(400)
    }
    throw new Error('nobody busted')
  }

  it('starts the next hand by itself when the only opponent is a bot that busted, topping it up to a full stack', () => {
    make()
    const a = host()
    send(a, { type: 'addBot' })
    send(a, { type: 'start' })
    const v = playUntilBust(a, 'bot')
    const hand = v.handId
    expect(v.seats.find(s => s?.isBot)!.stack).toBe(0)
    vi.advanceTimersByTime(NEXT_HAND_MS + 5000)
    const next = view(a.sink)
    expect(next.handId).toBe(hand + 1)
    expect(next.seats.find(s => s?.isBot)!.stack + next.seats.find(s => s?.isBot)!.bet).toBeGreaterThan(0)
  })

  it('lets the host start with a busted bot and reports canStart truthfully', () => {
    make()
    const a = host()
    send(a, { type: 'addBot' })
    const bot = view(a.sink).seats.find(s => s?.isBot)!.seat
    manager.debugState(codeOf(a))!.seats[bot]!.stack = 0
    send(a, { type: 'sitOut', value: true })
    expect(view(a.sink).canStart).toBe(false)
    send(a, { type: 'sitOut', value: false })
    expect(view(a.sink).canStart).toBe(true)
    expect(view(a.sink).seats[bot]!.stack).toBe(0)
    send(a, { type: 'start' })
    expect(errors(a.sink)).toEqual([])
    expect(view(a.sink).handId).toBe(1)
  })

  it('waits while a busted human has no chips, then resumes after the human rebuys', () => {
    make()
    const a = host()
    send(a, { type: 'addBot' })
    send(a, { type: 'start' })
    const v = playUntilBust(a, 'human')
    expect(v.canRebuy).toBe(true)
    expect(v.canStart).toBe(false)
    vi.advanceTimersByTime(NEXT_HAND_MS * 10)
    expect(view(a.sink).handId).toBe(v.handId)
    send(a, { type: 'rebuy' })
    vi.advanceTimersByTime(NEXT_HAND_MS + 5000)
    expect(view(a.sink).handId).toBe(v.handId + 1)
  })
})

const hostWith = (settings: Parameters<TableManager['create']>[3], ip = `1.2.3.${++n}`) => { const sink = probe(); return enter(manager.create(ip, 'Host', sink, settings), sink) }
const turnOf = (a: Player, b: Player) => (view(a.sink).turn === a.seat ? a : b)
const reactions = (p: Probe) => p.messages.filter(m => m.type === 'reaction')

describe('table options', () => {
  it('uses 30 seconds and 2000 chips by default, and the chosen turn length and stack otherwise', () => {
    make()
    const plain = host()
    expect(view(plain.sink)).toMatchObject({ startingStack: 2000, turnMs: null })
    send(plain, { type: 'addBot' })
    send(plain, { type: 'start' })
    expect(view(plain.sink)).toMatchObject({ turnMs: TURN_MS, turnMsLeft: TURN_MS })
    const a = hostWith({ turnSeconds: 15, stack: 1000 })
    const b = guest(codeOf(a))
    expect(view(b.sink).seats[b.seat]!.stack).toBe(1000)
    expect(view(b.sink).startingStack).toBe(1000)
    send(a, { type: 'start' })
    const first = view(a.sink)
    expect(first).toMatchObject({ turnMs: 15_000, turnMsLeft: 15_000 })
    vi.advanceTimersByTime(14_999)
    expect(view(a.sink).phase).toBe('preflop')
    vi.advanceTimersByTime(1)
    expect(view(a.sink).phase).toBe('complete')
  })

  it('tops up bots and rebuys humans to the table stack', () => {
    make()
    const a = hostWith({ turnSeconds: 60, stack: 5000 })
    send(a, { type: 'addBot' })
    expect(view(a.sink).seats.find(s => s?.isBot)!.stack).toBe(5000)
    manager.debugState(codeOf(a))!.seats[a.seat]!.stack = 0
    send(a, { type: 'rebuy' })
    expect(view(a.sink).seats[a.seat]!.stack).toBe(5000)
    expect(view(a.sink).turnMs).toBeNull()
    send(a, { type: 'start' })
    expect(view(a.sink).turnMs).toBe(60_000)
    const bot = view(a.sink).seats.find(s => s?.isBot)!.seat
    manager.debugState(codeOf(a))!.seats[bot]!.stack = 0
    for (let i = 0; i < 300 && view(a.sink).phase !== 'complete'; i++) { actFor(a); vi.advanceTimersByTime(300) }
    manager.debugState(codeOf(a))!.seats[bot]!.stack = 0
    vi.advanceTimersByTime(NEXT_HAND_MS + 100)
    expect(manager.debugState(codeOf(a))!.seats[bot]!.stack).toBeGreaterThan(2500) // topped up to the table stack (5000), not 2000
    expect(manager.debugState(codeOf(a))!.startingStack).toBe(5000)
  })
})

describe('time bank', () => {
  it('extends the current turn once without changing seq, and the timeout still fires afterwards', () => {
    make()
    const a = host()
    const b = guest(codeOf(a))
    send(a, { type: 'start' })
    const v = view(a.sink)
    const actor = turnOf(a, b)
    const other = actor === a ? b : a
    expect(view(actor.sink)).toMatchObject({ timeBanks: 2, canTimeBank: true })
    expect(view(other.sink)).toMatchObject({ timeBanks: 2, canTimeBank: false })
    send(other, { type: 'timeBank', handId: v.handId, seq: v.seq })
    send(actor, { type: 'timeBank', handId: v.handId, seq: v.seq - 1 })
    expect(errors(other.sink)).toEqual(['notYourTurn'])
    expect(errors(actor.sink)).toEqual(['stale'])
    vi.advanceTimersByTime(10_000)
    send(actor, { type: 'timeBank', handId: v.handId, seq: v.seq })
    const after = view(actor.sink)
    expect(after).toMatchObject({ seq: v.seq, turn: actor.seat, turnMs: TURN_MS + 30_000, timeBanks: 1, canTimeBank: false })
    expect(after.turnMsLeft).toBe(TURN_MS + 20_000)
    expect(view(other.sink)).toMatchObject({ turnMs: TURN_MS + 30_000, timeBanks: 2 })
    send(actor, { type: 'timeBank', handId: v.handId, seq: v.seq })
    expect(errors(actor.sink)).toEqual(['stale', 'illegalAction'])
    vi.advanceTimersByTime(TURN_MS + 19_999)
    expect(view(a.sink).phase).toBe('preflop')
    vi.advanceTimersByTime(1)
    expect(view(a.sink).phase).toBe('complete') // timed out all the same
    expect(view(actor.sink).seats[actor.seat]!.folded).toBe(true)
    expect(view(actor.sink)).toMatchObject({ turnMs: null, canTimeBank: false })
  })

  it('is refused when none are left', () => {
    make()
    const a = host()
    const b = guest(codeOf(a))
    send(a, { type: 'start' })
    const x = turnOf(a, b)
    const y = x === a ? b : a
    const bank = () => { const v = view(x.sink); send(x, { type: 'timeBank', handId: v.handId, seq: v.seq }) }
    let used = 0
    for (let i = 0; i < 60 && view(a.sink).phase !== 'complete'; i++) {
      if (view(x.sink).turn === x.seat) { bank(); if (view(x.sink).timeBanks < 2 - used) used++; actFor(x) } else actFor(y)
    }
    expect(used).toBe(2)
    expect(view(x.sink).timeBanks).toBe(0)
    expect(errors(x.sink)).toContain('illegalAction')
    expect(errors(x.sink).filter(code => code === 'illegalAction').length).toBeGreaterThanOrEqual(1)
  })

  it('does not stop timeouts from counting: two in a row still sit the player out', () => {
    make()
    const a = host()
    const b = guest(codeOf(a))
    send(a, { type: 'start' })
    const slow = turnOf(a, b)
    for (let i = 0; i < 12 && !view(a.sink).seats[slow.seat]!.sittingOut; i++) {
      const v = view(slow.sink)
      if (v.turn === slow.seat && v.canTimeBank) send(slow, { type: 'timeBank', handId: v.handId, seq: v.seq })
      vi.advanceTimersByTime(TURN_MS + 31_000)
      if (view(a.sink).phase === 'complete') vi.advanceTimersByTime(NEXT_HAND_MS)
      const w = view(a.sink)
      if (w.turn !== null && w.turn !== slow.seat) actFor(slow === a ? b : a)
    }
    expect(view(a.sink).seats[slow.seat]!.sittingOut).toBe(true)
  })

  it('comes back one per ten hands dealt, to a maximum of two, and survives a resume', () => {
    make()
    const a = host()
    const b = guest(codeOf(a))
    send(a, { type: 'start' })
    for (let i = 0; i < 20 && view(a.sink).timeBanks === 2; i++) {
      const v = view(a.sink)
      if (v.turn === a.seat) send(a, { type: 'timeBank', handId: v.handId, seq: v.seq })
      actFor(a); actFor(b)
    }
    expect(view(a.sink).timeBanks).toBe(1)
    a.session.disconnect()
    const again = probe()
    const resumed = enter(manager.resume('9.9.9.9', codeOf(a), a.token, again), again)
    expect(view(again).timeBanks).toBe(1)
    const act = () => { actFor(resumed); actFor(b) }
    const toHand = (hand: number) => {
      for (let guard = 0; guard < 800 && view(again).handId < hand; guard++) {
        if (view(again).phase === 'complete') vi.advanceTimersByTime(NEXT_HAND_MS + 5000)
        act()
      }
      expect(view(again).handId).toBeGreaterThanOrEqual(hand)
    }
    toHand(9)
    expect(view(again).timeBanks).toBe(1)
    toHand(10)
    expect(view(again).timeBanks).toBe(2)
    toHand(22)
    expect(view(again).timeBanks).toBe(2)
  })

  it('leaves bots and their timers alone', () => {
    make()
    const a = host()
    send(a, { type: 'addBot' })
    send(a, { type: 'start' })
    for (let i = 0; i < 40 && view(a.sink).turn !== a.seat; i++) vi.advanceTimersByTime(500)
    const v = view(a.sink)
    send(a, { type: 'timeBank', handId: v.handId, seq: v.seq })
    expect(view(a.sink).seq).toBe(v.seq)
    actFor(a)
    const seq = view(a.sink).seq
    for (let i = 0; i < 40 && view(a.sink).seq === seq && view(a.sink).phase !== 'complete'; i++) vi.advanceTimersByTime(200)
    expect(view(a.sink).seq).not.toBe(seq)
  })
})

describe('showing cards', () => {
  // The first player to act folds, so the hand ends without a showdown.
  function foldWin(a: Player, b: Player) {
    send(a, { type: 'start' })
    const loser = turnOf(a, b)
    const winner = loser === a ? b : a
    const v = view(loser.sink)
    send(loser, { type: 'action', handId: v.handId, seq: v.seq, action: 'fold' })
    return { loser, winner, handId: v.handId }
  }
  const cardsOf = (p: Player) => manager.debugState(codeOf(p))!.seats[p.seat]!.cards

  it('lets either player reveal their own cards after an uncalled win, and only that', () => {
    make()
    const a = host()
    const b = guest(codeOf(a))
    const { loser, winner, handId } = foldWin(a, b)
    expect(view(a.sink).phase).toBe('complete')
    expect(view(a.sink).result!.showdown).toBe(false)
    for (const p of [a, b]) { expect(view(p.sink).canShow).toBe(true); expect(view(p.sink).seats.every(s => !s || s.cards === null)).toBe(true) }
    send(loser, { type: 'show', handId: handId + 1 })
    expect(errors(loser.sink)).toEqual(['stale'])
    send(loser, { type: 'show', handId })
    expect(view(winner.sink).seats[loser.seat]!.cards).toEqual(cardsOf(loser))
    expect(view(loser.sink).seats[winner.seat]!.cards).toBeNull()
    expect(view(loser.sink).canShow).toBe(false)
    expect(JSON.stringify(view(loser.sink).seats[winner.seat])).not.toContain(cardsOf(winner)[0])
    send(loser, { type: 'show', handId })
    expect(errors(loser.sink)).toEqual(['stale', 'illegalAction'])
    send(winner, { type: 'show', handId })
    expect(view(loser.sink).seats[winner.seat]!.cards).toEqual(cardsOf(winner))
    vi.advanceTimersByTime(NEXT_HAND_MS)
    expect(view(a.sink)).toMatchObject({ phase: 'preflop', canShow: false })
    expect(view(a.sink).seats.every(s => !s || s.cards === null)).toBe(true)
    send(loser, { type: 'show', handId })
    expect(errors(loser.sink).at(-1)).toBe('noHandInProgress')
    send(loser, { type: 'show', handId: view(a.sink).handId })
    expect(errors(loser.sink).at(-1)).toBe('noHandInProgress')
  })

  it('keeps shown cards across a resume and shows nothing a player did not choose to show', () => {
    make()
    const a = host()
    const b = guest(codeOf(a))
    const { loser, winner, handId } = foldWin(a, b)
    send(loser, { type: 'show', handId })
    winner.session.disconnect()
    const again = probe()
    enter(manager.resume('9.9.9.9', codeOf(a), winner.token, again), again)
    expect(view(again).seats[loser.seat]!.cards).toEqual(cardsOf(loser))
    expect(view(again).seats[winner.seat]!.cards).toBeNull()
    expect(view(again)).toMatchObject({ canShow: true })
    expect(view(again).yourHand).not.toBeNull()
  })

  it('ignores a player who has left and never shows for bots', () => {
    make()
    const a = host()
    const b = guest(codeOf(a))
    const { loser, handId } = foldWin(a, b)
    const stayer = loser === a ? b : a
    send(loser, { type: 'leave' })
    const before = stayer.sink.messages.length
    send(loser, { type: 'show', handId })
    expect(stayer.sink.messages.length).toBe(before)
    manager.close('x')
    make()
    const solo = host()
    send(solo, { type: 'addBot' })
    send(solo, { type: 'start' })
    for (let i = 0; i < 40 && view(solo.sink).turn !== solo.seat; i++) vi.advanceTimersByTime(300)
    const v = view(solo.sink)
    send(solo, { type: 'action', handId: v.handId, seq: v.seq, action: 'fold' })
    expect(view(solo.sink).result!.showdown).toBe(false)
    expect(view(solo.sink).seats.find(s => s?.isBot)!.cards).toBeNull()
    vi.advanceTimersByTime(NEXT_HAND_MS * 2)
    expect(view(solo.sink).seats.find(s => s?.isBot)!.cards).toBeNull()
  })
})

describe('reactions', () => {
  it('goes to everyone seated, with no free text', () => {
    make()
    const a = host()
    const b = guest(codeOf(a))
    send(a, { type: 'react', id: 'wow' })
    for (const p of [a, b]) expect(reactions(p.sink)).toEqual([{ type: 'reaction', seat: a.seat, id: 'wow' }])
    expect(a.sink.closed).toBeNull()
  })

  it('limits each seat to one every two seconds and ten a minute, telling only the sender', () => {
    make()
    const a = host()
    const b = guest(codeOf(a))
    send(a, { type: 'react', id: 'wow' })
    vi.advanceTimersByTime(1999)
    send(a, { type: 'react', id: 'laugh' })
    expect(errors(a.sink)).toEqual(['rateLimited'])
    expect(errors(b.sink)).toEqual([])
    expect(reactions(b.sink)).toHaveLength(1)
    vi.advanceTimersByTime(1)
    send(a, { type: 'react', id: 'laugh' })
    expect(reactions(b.sink)).toHaveLength(2)
    send(b, { type: 'react', id: 'thanks' }) // another seat has its own allowance
    expect(reactions(a.sink)).toHaveLength(3)
    for (let i = 0; i < 8; i++) { vi.advanceTimersByTime(2000); send(a, { type: 'react', id: 'hurry' }) }
    expect(reactions(b.sink).filter(m => (m as { seat: number }).seat === a.seat)).toHaveLength(10)
    vi.advanceTimersByTime(2000)
    send(a, { type: 'react', id: 'hurry' })
    expect(errors(a.sink)).toEqual(['rateLimited', 'rateLimited'])
    vi.advanceTimersByTime(60_000)
    send(a, { type: 'react', id: 'hurry' })
    expect(errors(a.sink)).toHaveLength(2)
    expect(a.sink.closed).toBeNull()
  })
})
