import { createHash, randomBytes as nodeRandomBytes, timingSafeEqual } from 'node:crypto'
import { decide, newStyle } from './bot.ts'
import type { BotStyle } from './bot.ts'
import { defaultRandomInt } from './cards.ts'
import type { RandomInt } from './cards.ts'
import {
  act, addPlayer, canStartHand, createTable, rebuy, removePlayer, setConnected, setHost, setSittingOut, showCards, startHand, timeoutAction, viewFor,
} from './engine.ts'
import type { Action, Outcome, TableState } from './engine.ts'
import { CLOSE, NEXT_HAND_MS, SEAT_RELEASE_MS, TIME_BANKS_MAX, TIME_BANK_MS, TIME_BANK_REGAIN_HANDS, TURN_MS, generateCode, normalizeName } from '../../src/games/poker/protocol.ts'
import type { ClientMessage, ErrorCode, ServerMessage, TableSettings } from '../../src/games/poker/protocol.ts'

// Live tables, seats, timers, reconnects and the host role. It knows nothing about sockets: each connection is a Sink.
export type Sink = { send(message: ServerMessage): void; close(code: number, reason: string): void }
export type Session = { readonly code: string; readonly seat: number; handle(message: ClientMessage): void; disconnect(): void }
export type Failure = { ok: false; error: { code: ErrorCode; message: string } }
export type EnterResult = { ok: true; session: Session } | Failure
export type Clock = { now(): number; setTimeout(fn: () => void, ms: number): unknown; clearTimeout(handle: unknown): void }
export type Tuning = {
  turnMs: number; nextHandMs: number; seatReleaseMs: number; hostAwayMs: number; emptyCloseMs: number
  botDelayMs: [number, number]; runoutExtraMs: number; resumeDelayMs: number
}
export type ManagerOptions = {
  clock?: Clock; randomInt?: RandomInt; randomBytes?: (size: number) => Uint8Array
  maxTables?: number; maxTablesPerIp?: number; createsPerHour?: number; failuresPerWindow?: number; failureWindowMs?: number
  tuning?: Partial<Tuning>
}
export type TableManager = {
  create(ip: string, name: string, sink: Sink, settings?: TableSettings): EnterResult
  join(ip: string, code: string, name: string, sink: Sink): EnterResult
  resume(ip: string, code: string, token: string, sink: Sink): EnterResult
  close(reason: string, code?: number): void
  tableCount(): number
  /** Server-side truth for tests and diagnostics; never send it to a client. */
  debugState(code: string): TableState | null
}

const systemClock: Clock = {
  now: () => Date.now(),
  setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
  clearTimeout: handle => globalThis.clearTimeout(handle as ReturnType<typeof setTimeout>),
}
const botNames = ['Ada', 'Grace', 'Linus', 'Alan', 'Margaret', 'Dennis', 'Barbara', 'Ken', 'Radia', 'Edsger', 'Hedy', 'Donald']
const hash = (token: string) => createHash('sha256').update(token).digest()
const fail = (code: ErrorCode, message: string): Failure => ({ ok: false, error: { code, message } })
const notFound = () => fail('notFound', 'That table or seat is not available.')
const running = (s: TableState) => s.phase === 'preflop' || s.phase === 'flop' || s.phase === 'turn' || s.phase === 'river'

type Human = {
  tokenHash: Uint8Array; sink: Sink | null; away: number | null; timeouts: number; releaseTimer: unknown; ip: string
  banks: number; dealt: number; reactions: number[]
}
type Table = {
  code: string; state: TableState; humans: Map<number, Human>; bots: Map<number, BotStyle>
  started: boolean; closed: boolean; creatorIp: string; turnLength: number; turnTotal: number; bankKey: string
  turnKey: string; turnDeadline: number | null; turnTimer: unknown; botTimer: unknown; botKey: string
  nextHandAt: number | null; nextTimer: unknown; pendingAt: number | null; closeTimer: unknown; hostTimer: unknown
}

export function createTableManager(options: ManagerOptions = {}): TableManager {
  const clock = options.clock ?? systemClock
  const randomInt = options.randomInt ?? defaultRandomInt
  const randomBytes = options.randomBytes ?? nodeRandomBytes
  const maxTables = options.maxTables ?? 50
  const maxTablesPerIp = options.maxTablesPerIp ?? 10
  const createsPerHour = options.createsPerHour ?? 30
  const failuresPerWindow = options.failuresPerWindow ?? 12
  const failureWindowMs = options.failureWindowMs ?? 10 * 60_000
  const tune: Tuning = {
    turnMs: TURN_MS, nextHandMs: NEXT_HAND_MS, seatReleaseMs: SEAT_RELEASE_MS, hostAwayMs: 30_000, emptyCloseMs: 5 * 60_000,
    botDelayMs: [1000, 2500], runoutExtraMs: 1200, resumeDelayMs: 2000, ...options.tuning,
  }
  const tables = new Map<string, Table>()
  const failures = new Map<string, { count: number; resetAt: number }>()
  const creates = new Map<string, number[]>()
  let closing = false

  const clear = (handle: unknown) => { if (handle !== null && handle !== undefined) clock.clearTimeout(handle) }
  const send = (sink: Sink | null, message: ServerMessage) => { try { sink?.send(message) } catch { /* a broken connection is handled by its own close */ } }
  const closeSink = (sink: Sink | null, code: number, reason: string) => { try { sink?.close(code, reason) } catch { /* already gone */ } }
  const humanConnected = (t: Table) => [...t.humans.values()].some(human => human.sink !== null)

  function throttled(ip: string) {
    const entry = failures.get(ip)
    if (!entry) return false
    if (clock.now() >= entry.resetAt) { failures.delete(ip); return false }
    return entry.count >= failuresPerWindow
  }
  function recordFailure(ip: string) {
    const now = clock.now()
    const entry = failures.get(ip)
    if (entry && now < entry.resetAt) entry.count++
    else {
      if (failures.size >= 5000) for (const [key, value] of failures) { if (now >= value.resetAt) failures.delete(key) }
      if (failures.size >= 5000) failures.delete(failures.keys().next().value as string)
      failures.set(ip, { count: 1, resetAt: now + failureWindowMs })
    }
  }

  // Busted bots are topped up when the next hand begins; whether a hand can start is judged as if that had already happened.
  function withBotRebuys(t: Table) {
    let s = t.state
    for (const seat of t.bots.keys()) {
      if (s.seats[seat]?.stack === 0) { const bought = rebuy(s, seat); if (bought.ok) s = bought.state }
    }
    return s
  }

  function broadcast(t: Table) {
    const now = clock.now()
    for (const [seat, human] of t.humans) {
      if (!human.sink) continue
      send(human.sink, {
        type: 'state',
        table: viewFor(t.state, seat, {
          turnMs: t.turnDeadline === null ? null : t.turnTotal,
          timeBanks: human.banks,
          canTimeBank: t.turnDeadline !== null && t.bankKey !== t.turnKey && human.banks > 0,
          turnMsLeft: t.turnDeadline === null ? null : Math.max(0, t.turnDeadline - now),
          nextHandMs: t.nextHandAt === null ? null : Math.max(0, t.nextHandAt - now),
          startable: canStartHand(withBotRebuys(t)),
        }),
      })
    }
  }

  function update(t: Table, next: TableState) {
    const prev = t.state
    t.state = next
    if (next.handId !== prev.handId && running(next)) {
      // A time bank comes back for every ten hands a person is dealt into.
      for (const [seat, human] of t.humans) {
        if (next.seats[seat]?.inHand && ++human.dealt % TIME_BANK_REGAIN_HANDS === 0) human.banks = Math.min(TIME_BANKS_MAX, human.banks + 1)
      }
    }
    if (running(prev) && next.phase === 'complete') {
      const missing = next.result?.showdown ? (prev.board.length === 0 ? 3 : 5 - prev.board.length) : 0
      t.pendingAt = clock.now() + tune.nextHandMs + missing * tune.runoutExtraMs
    }
    settle(t)
  }
  const apply = (t: Table, outcome: Outcome) => { if (outcome.ok) update(t, outcome.state); return outcome }

  function settle(t: Table) {
    if (t.closed) return
    const s = t.state
    if (running(s) && s.turn !== null) {
      const key = `${s.handId}:${s.seq}`
      if (key !== t.turnKey) {
        clear(t.turnTimer)
        clear(t.botTimer)
        t.botKey = ''
        t.turnKey = key
        t.turnTotal = t.turnLength
        t.turnDeadline = clock.now() + t.turnLength
        t.turnTimer = clock.setTimeout(() => onTurnTimeout(t, key), t.turnLength)
      }
      if (t.bots.has(s.turn) && t.botKey !== key) {
        t.botKey = key
        const [low, high] = tune.botDelayMs
        t.botTimer = clock.setTimeout(() => onBotTurn(t, key), low + randomInt(high - low + 1))
      }
    } else {
      clear(t.turnTimer)
      clear(t.botTimer)
      t.turnKey = ''
      t.botKey = ''
      t.turnDeadline = null
    }
    if (running(s)) { clear(t.nextTimer); t.nextTimer = null; t.nextHandAt = null }
    else scheduleHand(t)
    ensureHost(t)
    armClose(t)
    broadcast(t)
  }

  function scheduleHand(t: Table) {
    if (t.nextTimer) return
    if (!t.started || !canStartHand(withBotRebuys(t)) || !humanConnected(t)) { t.nextHandAt = null; return }
    // The usual pause after a hand, or a short one when play resumes after that pause has already passed.
    const left = t.pendingAt === null ? -1 : t.pendingAt - clock.now()
    const delay = left >= 0 ? left : tune.resumeDelayMs
    t.nextHandAt = clock.now() + delay
    t.nextTimer = clock.setTimeout(() => { t.nextTimer = null; t.nextHandAt = null; beginHand(t) }, delay)
  }

  function beginHand(t: Table) {
    if (t.closed || running(t.state) || !humanConnected(t)) { settle(t); return }
    const s = withBotRebuys(t)
    const started = startHand(s, randomInt)
    if (started.ok) update(t, started.state)
    else { t.state = s; settle(t) }
  }

  function onTurnTimeout(t: Table, key: string) {
    if (t.closed || t.turnKey !== key) return
    const seat = t.state.turn
    if (seat === null) return
    const human = t.humans.get(seat)
    const result = act(t.state, seat, timeoutAction(t.state, seat))
    if (!result.ok) return
    let next = result.state
    if (human && ++human.timeouts >= 2) { const out = setSittingOut(next, seat, true); if (out.ok) next = out.state }
    update(t, next)
  }

  function onBotTurn(t: Table, key: string) {
    if (t.closed || t.turnKey !== key) return
    const seat = t.state.turn
    const style = seat === null ? undefined : t.bots.get(seat)
    if (seat === null || !style) return
    let action: Action
    try { action = decide(viewFor(t.state, seat), randomInt, style) ?? timeoutAction(t.state, seat) } catch { action = timeoutAction(t.state, seat) }
    let result = act(t.state, seat, action, { handId: t.state.handId, seq: t.state.seq })
    if (!result.ok) result = act(t.state, seat, timeoutAction(t.state, seat))
    if (result.ok) update(t, result.state)
  }

  function ensureHost(t: Table) {
    clear(t.hostTimer)
    t.hostTimer = null
    const host = t.state.host
    const human = host === null ? undefined : t.humans.get(host)
    const candidate = () => [...t.humans].find(([, other]) => other.sink !== null)?.[0]
    if (human && human.sink) return
    if (human && human.away !== null && clock.now() - human.away < tune.hostAwayMs) {
      t.hostTimer = clock.setTimeout(() => { t.hostTimer = null; ensureHost(t); broadcast(t) }, tune.hostAwayMs - (clock.now() - human.away))
      return
    }
    const next = candidate()
    if (next !== undefined && next !== host) { const moved = setHost(t.state, next); if (moved.ok) t.state = moved.state }
  }

  function armClose(t: Table) {
    if (humanConnected(t)) { clear(t.closeTimer); t.closeTimer = null; return }
    if (t.closeTimer) return
    t.closeTimer = clock.setTimeout(() => closeTable(t, 'The table closed after sitting empty.', CLOSE.TABLE_CLOSED), tune.emptyCloseMs)
  }

  function closeTable(t: Table, reason: string, code: number) {
    if (t.closed) return
    t.closed = true
    for (const handle of [t.turnTimer, t.botTimer, t.nextTimer, t.closeTimer, t.hostTimer]) clear(handle)
    for (const human of t.humans.values()) {
      clear(human.releaseTimer)
      send(human.sink, { type: 'closed', reason })
      closeSink(human.sink, code, reason)
      human.sink = null
    }
    tables.delete(t.code)
  }

  function release(t: Table, seat: number) {
    const human = t.humans.get(seat)
    if (!human) return
    clear(human.releaseTimer)
    t.humans.delete(seat)
    apply(t, removePlayer(t.state, seat))
    if (!t.closed && !t.humans.size && !t.bots.size) closeTable(t, 'The table is empty.', CLOSE.TABLE_CLOSED)
  }

  function uniqueName(t: Table, wanted: string) {
    const taken = new Set(t.state.seats.flatMap(seat => (seat ? [seat.name.toLowerCase()] : [])))
    if (!taken.has(wanted.toLowerCase())) return wanted
    for (let n = 2; n < 100; n++) {
      const name = `${[...wanted].slice(0, 16 - String(n).length - 1).join('')} ${n}`
      if (!taken.has(name.toLowerCase())) return name
    }
    return wanted
  }

  function seatHuman(t: Table, ip: string, name: string, sink: Sink): EnterResult {
    const added = addPlayer(t.state, { name: uniqueName(t, name), connected: true })
    if (!added.ok) return fail(added.error.code, added.error.message)
    const token = Buffer.from(randomBytes(24)).toString('base64url')
    t.state = added.state
    t.humans.set(added.seat, { tokenHash: hash(token), sink, away: null, timeouts: 0, releaseTimer: null, ip, banks: TIME_BANKS_MAX, dealt: 0, reactions: [] })
    send(sink, { type: 'welcome', code: t.code, token, seat: added.seat })
    settle(t)
    return { ok: true, session: sessionFor(t, added.seat, sink) }
  }

  function error(sink: Sink, code: ErrorCode, message: string) { send(sink, { type: 'error', code, message }) }

  function sessionFor(t: Table, seat: number, sink: Sink): Session {
    const current = () => { const human = t.humans.get(seat); return !t.closed && human && human.sink === sink ? human : null }
    const hostOnly = () => {
      if (t.state.host === seat) return true
      error(sink, 'notHost', 'Only the host can do that.')
      return false
    }
    const report = (outcome: Outcome) => { if (!outcome.ok) error(sink, outcome.error.code, outcome.error.message) }
    function handle(message: ClientMessage) {
      const human = current()
      if (!human) return
      switch (message.type) {
        case 'action': {
          const action: Action = message.action === 'raise' ? { type: 'raise', to: message.to as number } : { type: message.action }
          const result = act(t.state, seat, action, { handId: message.handId, seq: message.seq })
          if (result.ok) { human.timeouts = 0; update(t, result.state) } else report(result)
          return
        }
        case 'start': {
          if (!hostOnly()) return
          if (running(t.state)) { error(sink, 'handInProgress', 'A hand is already in progress.'); return }
          if (!canStartHand(withBotRebuys(t))) { error(sink, 'notEnoughPlayers', 'At least two players with chips are needed.'); return }
          t.started = true
          clear(t.nextTimer)
          t.nextTimer = null
          t.pendingAt = null
          beginHand(t)
          return
        }
        case 'addBot': {
          if (!hostOnly()) return
          const used = new Set(t.state.seats.flatMap(s => (s ? [s.name] : [])))
          const free = botNames.filter(n => !used.has(`Bot ${n}`))
          const name = `Bot ${free.length ? free[randomInt(free.length)] : String(1 + randomInt(99))}`
          const added = addPlayer(t.state, { name, isBot: true })
          if (!added.ok) { report(added); return }
          t.bots.set(added.seat, newStyle(randomInt))
          update(t, added.state)
          return
        }
        case 'removeSeat': {
          if (!hostOnly()) return
          if (message.seat === seat) { error(sink, 'illegalAction', 'Use leave to leave the table.'); return }
          const target = t.humans.get(message.seat)
          if (!target && !t.bots.has(message.seat)) { error(sink, 'noSuchSeat', 'There is nobody in that seat.'); return }
          if (target) {
            clear(target.releaseTimer)
            t.humans.delete(message.seat)
            send(target.sink, { type: 'closed', reason: 'The host removed you from the table.' })
            closeSink(target.sink, CLOSE.REMOVED, 'The host removed you from the table.')
          }
          t.bots.delete(message.seat)
          apply(t, removePlayer(t.state, message.seat))
          return
        }
        case 'sitOut': {
          const result = setSittingOut(t.state, seat, message.value)
          if (!message.value) human.timeouts = 0
          if (result.ok) update(t, result.state)
          return
        }
        case 'rebuy': {
          const result = rebuy(t.state, seat)
          if (result.ok) update(t, result.state); else report(result)
          return
        }
        case 'leave': {
          clear(human.releaseTimer)
          t.humans.delete(seat)
          send(sink, { type: 'closed', reason: 'You left the table.' })
          closeSink(sink, CLOSE.LEFT, 'You left the table.')
          apply(t, removePlayer(t.state, seat))
          if (!t.closed && !t.humans.size && !t.bots.size) closeTable(t, 'The table is empty.', CLOSE.TABLE_CLOSED)
          else if (!t.closed) ensureHost(t)
          return
        }
        case 'timeBank': {
          const key = `${t.state.handId}:${t.state.seq}`
          if (message.handId !== t.state.handId || message.seq !== t.state.seq) { error(sink, 'stale', 'That turn has already passed.'); return }
          if (!running(t.state) || t.state.turn !== seat || t.turnKey !== key) { error(sink, 'notYourTurn', 'It is not your turn.'); return }
          if (t.bankKey === key) { error(sink, 'illegalAction', 'You already used extra time this turn.'); return }
          if (human.banks < 1) { error(sink, 'illegalAction', 'You have no extra time left.'); return }
          human.banks--
          t.bankKey = key
          t.turnTotal += TIME_BANK_MS
          t.turnDeadline = (t.turnDeadline ?? clock.now()) + TIME_BANK_MS
          clear(t.turnTimer)
          t.turnTimer = clock.setTimeout(() => onTurnTimeout(t, key), Math.max(0, t.turnDeadline - clock.now()))
          broadcast(t)
          return
        }
        case 'show': {
          const result = showCards(t.state, seat, message.handId)
          if (result.ok) update(t, result.state); else report(result)
          return
        }
        case 'react': {
          const now = clock.now()
          human.reactions = human.reactions.filter(time => now - time < 60_000)
          const last = human.reactions[human.reactions.length - 1]
          if ((last !== undefined && now - last < 2000) || human.reactions.length >= 10) { error(sink, 'rateLimited', 'Slow down on the reactions.'); return }
          human.reactions.push(now)
          for (const other of t.humans.values()) send(other.sink, { type: 'reaction', seat, id: message.id })
          return
        }
        case 'ping': return
        default:
          error(sink, 'alreadySeated', 'You are already at a table.')
      }
    }
    function disconnect() {
      const human = current()
      if (!human) return
      human.sink = null
      human.away = clock.now()
      human.releaseTimer = clock.setTimeout(() => release(t, seat), tune.seatReleaseMs)
      apply(t, setConnected(t.state, seat, false))
    }
    return { code: t.code, seat, handle, disconnect }
  }

  function create(ip: string, rawName: string, sink: Sink, settings?: TableSettings): EnterResult {
    const name = normalizeName(rawName)
    if (!name) return fail('badMessage', 'Choose a nickname of 1 to 16 characters.')
    if (closing) return fail('serverBusy', 'The server is restarting. Try again in a moment.')
    const now = clock.now()
    const recent = (creates.get(ip) ?? []).filter(time => now - time < 3_600_000)
    const mine = [...tables.values()].filter(t => t.creatorIp === ip).length
    if (tables.size >= maxTables) return fail('tooManyTables', 'The server has no room for another table right now.')
    if (mine >= maxTablesPerIp || recent.length >= createsPerHour) return fail('tooManyTables', 'You have created too many tables. Try again later.')
    let code = ''
    for (let i = 0; i < 20 && (!code || tables.has(code)); i++) code = generateCode(randomInt)
    if (tables.has(code)) return fail('serverBusy', 'Could not allocate a table code. Try again.')
    recent.push(now)
    creates.set(ip, recent)
    if (creates.size > 5000) for (const [key, times] of creates) { if (!times.some(time => now - time < 3_600_000)) creates.delete(key) }
    const t: Table = {
      code, state: createTable({ code, ...(settings ? { startingStack: settings.stack } : {}) }), turnLength: settings ? settings.turnSeconds * 1000 : tune.turnMs, turnTotal: 0, bankKey: '', humans: new Map(), bots: new Map(), started: false, closed: false, creatorIp: ip,
      turnKey: '', turnDeadline: null, turnTimer: null, botTimer: null, botKey: '', nextHandAt: null, nextTimer: null, pendingAt: null, closeTimer: null, hostTimer: null,
    }
    tables.set(code, t)
    const result = seatHuman(t, ip, name, sink)
    if (!result.ok) closeTable(t, 'Could not create the table.', CLOSE.TABLE_CLOSED)
    return result
  }

  function join(ip: string, code: string, rawName: string, sink: Sink): EnterResult {
    if (closing) return fail('serverBusy', 'The server is restarting. Try again in a moment.')
    if (throttled(ip)) return fail('rateLimited', 'Too many wrong codes. Wait a few minutes and try again.')
    const name = normalizeName(rawName)
    if (!name) return fail('badMessage', 'Choose a nickname of 1 to 16 characters.')
    const t = tables.get(code)
    if (!t) { recordFailure(ip); return notFound() }
    return seatHuman(t, ip, name, sink)
  }

  function resume(ip: string, code: string, token: string, sink: Sink): EnterResult {
    if (closing) return fail('serverBusy', 'The server is restarting. Try again in a moment.')
    if (throttled(ip)) return fail('rateLimited', 'Too many failed attempts. Wait a few minutes and try again.')
    const t = tables.get(code)
    const wanted = hash(token)
    let seat = -1
    // Every seat is compared, in constant time each, so the answer does not depend on which seat matched.
    if (t) for (const [index, human] of t.humans) { if (timingSafeEqual(human.tokenHash, wanted) && seat < 0) seat = index }
    if (!t || seat < 0) { recordFailure(ip); return notFound() }
    const human = t.humans.get(seat)!
    const old = human.sink
    clear(human.releaseTimer)
    human.releaseTimer = null
    human.away = null
    human.sink = sink
    if (old) {
      send(old, { type: 'closed', reason: 'This seat was opened in another window.' })
      closeSink(old, CLOSE.REPLACED, 'This seat was opened in another window.')
    }
    send(sink, { type: 'welcome', code: t.code, token, seat })
    const connected = setConnected(t.state, seat, true)
    if (connected.ok) t.state = connected.state
    ensureHost(t)
    settle(t)
    return { ok: true, session: sessionFor(t, seat, sink) }
  }

  return {
    create, join, resume,
    close(reason, code = CLOSE.GOING_AWAY) {
      closing = true
      for (const t of [...tables.values()]) closeTable(t, reason, code)
    },
    tableCount: () => tables.size,
    debugState: code => tables.get(code)?.state ?? null,
  }
}
