import { createHash, randomBytes as nodeRandomBytes, timingSafeEqual } from 'node:crypto'
import { createHourlyLimit, createThrottle } from '../entry-limits.ts'
import { defaultRandomInt } from '../poker/cards.ts'
import type { RandomInt } from '../poker/cards.ts'
import * as battleship from './battleship.ts'
import * as dots from './dots.ts'
import * as fourrow from './fourrow.ts'
import * as hangman from './hangman.ts'
import * as whodunit from './whodunit.ts'
import type { Move } from './match.ts'
import { CLOSE, SEAT_RELEASE_MS, generateCode, normalizeName } from '../../src/games/poker/protocol.ts'
import { NEXT_WORD_MS, ROOM_LIMITS, isGroupGame, isRoomSettings } from '../../src/games/online/protocol.ts'
import type { RoomClientMessage, RoomErrorCode, RoomGame, RoomGameMessage, RoomResult, RoomServerMessage, RoomSettings, RoomView } from '../../src/games/online/protocol.ts'

// Live rooms, seats, timers, reconnects and the host role. Like the poker tables it knows nothing about sockets.
export type Sink = { send(message: RoomServerMessage): void; close(code: number, reason: string): void }
export type Session = { readonly code: string; readonly seat: number; handle(message: RoomClientMessage): void; disconnect(): void }
export type Failure = { ok: false; error: { code: RoomErrorCode; message: string } }
export type EnterResult = { ok: true; session: Session } | Failure
export type Clock = { now(): number; setTimeout(fn: () => void, ms: number): unknown; clearTimeout(handle: unknown): void }
export type Tuning = { nextWordMs: number; seatReleaseMs: number; hostAwayMs: number; emptyCloseMs: number; idleCloseMs: number }
export type RoomManagerOptions = {
  clock?: Clock; randomInt?: RandomInt; randomBytes?: (size: number) => Uint8Array
  maxRooms?: number; maxRoomsPerIp?: number; createsPerHour?: number; failuresPerWindow?: number; failureWindowMs?: number
  tuning?: Partial<Tuning>
}
export type Board =
  | { game: 'battleship'; state: battleship.BattleshipState }
  | { game: 'hangman'; state: hangman.HangmanState }
  | { game: 'whodunit'; state: whodunit.WhodunitState }
  | { game: 'fourrow'; state: fourrow.FourRowState }
  | { game: 'dots'; state: dots.DotsMatch }
export type RoomManager = {
  create(ip: string, game: RoomGame, name: string, settings: RoomSettings, sink: Sink): EnterResult
  join(ip: string, game: RoomGame, code: string, name: string, sink: Sink): EnterResult
  resume(ip: string, code: string, token: string, sink: Sink): EnterResult
  close(reason: string, code?: number): void
  roomCount(): number
  /** For the code-only lookup, which shares the wrong-code budget with join and resume. */
  gameOf(code: string): RoomGame | null
  throttled(ip: string): boolean
  miss(ip: string): void
  /** Server-side truth for tests and diagnostics; never send it to a client. */
  debugState(code: string): Board | null
}

const systemClock: Clock = {
  now: () => Date.now(),
  setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
  clearTimeout: handle => globalThis.clearTimeout(handle as ReturnType<typeof setTimeout>),
}
const titles: Record<RoomGame, string> = { battleship: 'Battleship', hangman: 'Hangman', whodunit: 'Whodunit', fourrow: 'Four in a Row', dots: 'Dots & Boxes' }
const hash = (token: string) => createHash('sha256').update(token).digest()
const fail = (code: RoomErrorCode, message: string): Failure => ({ ok: false, error: { code, message } })
const notFound = () => fail('notFound', 'That room or seat is not available.')
const badName = () => fail('badMessage', 'Choose a nickname of 1 to 16 characters.')
const badSettings = 'Those settings do not fit this game.'

type Engine<S> = {
  apply(state: S, seat: number, message: RoomGameMessage): Move<S>
  leave(state: S, seat: number): S
  viewFor(state: S, seat: number, nextMs: number | null): NonNullable<RoomView['board']>
}
type StateOf<G extends RoomGame> = Extract<Board, { game: G }>['state']
const engines: { [G in RoomGame]: Engine<StateOf<G>> } = { battleship, hangman, whodunit, fourrow, dots }
// A board's state always belongs to the engine its own game names, which the type system cannot follow.
const engineFor = (game: RoomGame) => engines[game] as unknown as Engine<unknown>
const withState = (board: Board, state: unknown) => ({ game: board.game, state }) as Board

type Member = { name: string; tokenHash: Uint8Array; sink: Sink | null; away: number | null; releaseTimer: unknown; wins: number }
type Room = {
  code: string; game: RoomGame; settings: RoomSettings; members: Map<number, Member>; host: number; creatorIp: string; closed: boolean
  phase: RoomView['phase']; match: number; board: Board | null; result: RoomResult | null; ready: Set<number>
  closeTimer: unknown; idleTimer: unknown; hostTimer: unknown; revealTimer: unknown; revealKey: string; revealAt: number | null
}

export function createRoomManager(options: RoomManagerOptions = {}): RoomManager {
  const clock = options.clock ?? systemClock
  const randomInt = options.randomInt ?? defaultRandomInt
  const randomBytes = options.randomBytes ?? nodeRandomBytes
  const maxRooms = options.maxRooms ?? 50
  const maxRoomsPerIp = options.maxRoomsPerIp ?? 10
  const tune: Tuning = {
    nextWordMs: NEXT_WORD_MS, seatReleaseMs: SEAT_RELEASE_MS, hostAwayMs: 30_000, emptyCloseMs: 5 * 60_000, idleCloseMs: 2 * 3_600_000, ...options.tuning,
  }
  const rooms = new Map<string, Room>()
  const guesses = createThrottle(() => clock.now(), options.failuresPerWindow ?? 12, options.failureWindowMs ?? 10 * 60_000)
  const creates = createHourlyLimit(() => clock.now(), options.createsPerHour ?? 30)
  let closing = false

  const clear = (handle: unknown) => { if (handle !== null && handle !== undefined) clock.clearTimeout(handle) }
  const send = (sink: Sink | null, message: RoomServerMessage) => { try { sink?.send(message) } catch { /* a broken connection is handled by its own close */ } }
  const closeSink = (sink: Sink | null, code: number, reason: string) => { try { sink?.close(code, reason) } catch { /* already gone */ } }
  const error = (sink: Sink, code: RoomErrorCode, message: string) => send(sink, { type: 'error', code, message })
  const connected = (r: Room) => [...r.members.values()].some(member => member.sink !== null)
  const seated = (r: Room) => [...r.members].sort(([a], [b]) => a - b).map(([seat, member]) => ({ seat, name: member.name }))

  function boardView(r: Room, seat: number): RoomView['board'] {
    if (!r.board) return null
    return engineFor(r.board.game).viewFor(r.board.state, seat, r.revealAt === null ? null : Math.max(0, r.revealAt - clock.now()))
  }

  function broadcast(r: Room) {
    if (r.closed) return
    const players = seated(r).map(({ seat, name }) => {
      const member = r.members.get(seat)!
      return { seat, name, connected: member.sink !== null, isHost: seat === r.host, wins: member.wins }
    })
    for (const [seat, member] of r.members) {
      if (!member.sink) continue
      send(member.sink, {
        type: 'state',
        room: {
          code: r.code, game: r.game, phase: r.phase, match: r.match, you: seat, isHost: seat === r.host,
          canStart: seat === r.host && isGroupGame(r.game) && r.phase !== 'playing' && r.members.size >= ROOM_LIMITS[r.game].min,
          players, settings: r.settings, ready: [...r.ready], board: boardView(r, seat), result: r.result,
        },
      })
    }
  }

  function startMatch(r: Room) {
    const players = seated(r)
    r.match++
    r.phase = 'playing'
    r.result = null
    r.ready.clear()
    clear(r.revealTimer)
    r.revealKey = ''
    r.revealAt = null
    if (r.game === 'hangman') {
      r.board = { game: 'hangman', state: hangman.create(players, r.settings.rounds!) }
      return
    }
    if (r.game === 'dots') {
      r.board = { game: 'dots', state: dots.create(players, r.settings.size!, (r.match - 1) % players.length) }
      return
    }
    const seats: [number, number] = [players[0].seat, players[1].seat]
    const starter = seats[(r.match - 1) % 2]
    r.board = r.game === 'battleship'
      ? { game: 'battleship', state: battleship.create(seats, starter) }
      : r.game === 'fourrow'
        ? { game: 'fourrow', state: fourrow.create(seats, starter) }
        : { game: 'whodunit', state: whodunit.create(seats, starter, r.settings.category!, randomInt(1_000_000_000)) }
  }

  // Runs after anything that may have changed the board: records a result and keeps the reveal clock going.
  function settle(r: Room, leaver: string | null = null) {
    const board = r.board
    if (r.closed || !board) return
    if (r.phase === 'playing' && board.state.stage === 'over') {
      // A Dots & Boxes leave only ends the match when one player is left in it, however many are watching.
      const left = leaver !== null && (r.members.size < ROOM_LIMITS[r.game].min || board.game === 'dots')
      const winners = (board.state.winners ?? []).flatMap(seat => r.members.has(seat) ? [{ seat, name: r.members.get(seat)!.name }] : [])
      if (winners.length === 1) r.members.get(winners[0].seat)!.wins++
      r.phase = 'finished'
      r.result = { winners, reason: left ? 'left' : 'played', leaver: left ? leaver : null }
      r.ready.clear()
    }
    const key = board.game === 'hangman' && board.state.stage === 'reveal' ? `${r.match}:${board.state.index}` : ''
    if (key === r.revealKey) return
    clear(r.revealTimer)
    r.revealKey = key
    r.revealAt = key ? clock.now() + tune.nextWordMs : null
    r.revealTimer = key ? clock.setTimeout(() => {
      if (r.closed || r.revealKey !== key || r.board?.game !== 'hangman') return
      r.board = { game: 'hangman', state: hangman.next(r.board.state) }
      settle(r)
      broadcast(r)
    }, tune.nextWordMs) : null
  }

  function ensureHost(r: Room) {
    clear(r.hostTimer)
    r.hostTimer = null
    const host = r.members.get(r.host)
    if (host?.sink) return
    if (host && host.away !== null && clock.now() - host.away < tune.hostAwayMs) {
      r.hostTimer = clock.setTimeout(() => { r.hostTimer = null; ensureHost(r); broadcast(r) }, tune.hostAwayMs - (clock.now() - host.away))
      return
    }
    const next = seated(r).find(({ seat }) => r.members.get(seat)!.sink !== null)
    if (next) r.host = next.seat
    else if (!host) r.host = seated(r)[0]?.seat ?? r.host
  }

  function armClose(r: Room) {
    if (connected(r)) { clear(r.closeTimer); r.closeTimer = null; return }
    if (r.closeTimer) return
    r.closeTimer = clock.setTimeout(() => closeRoom(r, 'The room closed after sitting empty.', CLOSE.TABLE_CLOSED), tune.emptyCloseMs)
  }

  // Only accepted messages keep a room alive.
  function touch(r: Room) {
    clear(r.idleTimer)
    r.idleTimer = clock.setTimeout(() => closeRoom(r, 'The room closed after a long quiet spell.', CLOSE.TABLE_CLOSED), tune.idleCloseMs)
  }

  function closeRoom(r: Room, reason: string, code: number) {
    if (r.closed) return
    r.closed = true
    for (const handle of [r.closeTimer, r.idleTimer, r.hostTimer, r.revealTimer]) clear(handle)
    for (const member of r.members.values()) {
      clear(member.releaseTimer)
      send(member.sink, { type: 'closed', reason })
      closeSink(member.sink, code, reason)
      member.sink = null
    }
    rooms.delete(r.code)
  }

  // Someone gives up their seat: they left, were removed, or stayed away too long.
  function unseat(r: Room, seat: number, goodbye?: { code: number; reason: string }) {
    const member = r.members.get(seat)
    if (!member) return
    clear(member.releaseTimer)
    r.members.delete(seat)
    if (goodbye) {
      send(member.sink, { type: 'closed', reason: goodbye.reason })
      closeSink(member.sink, goodbye.code, goodbye.reason)
    }
    member.sink = null
    if (!r.members.size) { closeRoom(r, 'The room is empty.', CLOSE.TABLE_CLOSED); return }
    r.ready.clear()
    if (r.board) r.board = withState(r.board, engineFor(r.board.game).leave(r.board.state, seat))
    settle(r, member.name)
    ensureHost(r)
    armClose(r)
    broadcast(r)
  }

  function uniqueName(r: Room, wanted: string) {
    const taken = new Set([...r.members.values()].map(member => member.name.toLowerCase()))
    if (!taken.has(wanted.toLowerCase())) return wanted
    for (let n = 2; n < 100; n++) {
      const name = `${[...wanted].slice(0, 16 - String(n).length - 1).join('')} ${n}`
      if (!taken.has(name.toLowerCase())) return name
    }
    return wanted
  }

  function seatMember(r: Room, rawName: string, sink: Sink): EnterResult {
    let seat = 0
    while (r.members.has(seat)) seat++
    if (seat >= ROOM_LIMITS[r.game].max) return fail('roomFull', 'That room is full.')
    const name = uniqueName(r, rawName)
    const token = Buffer.from(randomBytes(24)).toString('base64url')
    r.members.set(seat, { name, tokenHash: hash(token), sink, away: null, releaseTimer: null, wins: 0 })
    r.ready.clear()
    send(sink, { type: 'welcome', code: r.code, token, seat })
    if (r.board?.game === 'hangman') r.board = { game: 'hangman', state: hangman.join(r.board.state, { seat, name }) }
    if (!isGroupGame(r.game) && r.phase !== 'playing' && r.members.size === ROOM_LIMITS[r.game].min) startMatch(r)
    settle(r)
    ensureHost(r)
    armClose(r)
    touch(r)
    broadcast(r)
    return { ok: true, session: sessionFor(r, seat, sink) }
  }

  function play(r: Room, seat: number, sink: Sink, message: RoomGameMessage) {
    if (message.match !== r.match) return error(sink, 'stale', 'That match has already finished.')
    const board = r.board
    if (!board) return error(sink, 'illegalAction', 'The match has not started yet.')
    if (message.type === 'skip' && seat !== r.host) return error(sink, 'notHost', 'Only the host can do that.')
    const move = engineFor(board.game).apply(board.state, seat, message)
    if (!move.ok) return error(sink, move.code, move.message)
    touch(r)
    // A repeated letter is accepted but changes nothing, so nobody needs telling.
    if (move.state === board.state) return
    r.board = withState(board, move.state)
    settle(r)
    broadcast(r)
  }

  function sessionFor(r: Room, seat: number, sink: Sink): Session {
    const current = () => { const member = r.members.get(seat); return !r.closed && member && member.sink === sink ? member : null }
    const hostOnly = () => {
      if (r.host === seat) return true
      error(sink, 'notHost', 'Only the host can do that.')
      return false
    }
    const accepted = () => { touch(r); broadcast(r) }
    function handle(message: RoomClientMessage) {
      if (!current()) return
      switch (message.type) {
        case 'settings': {
          if (!hostOnly()) return
          if (r.phase === 'playing') return error(sink, 'illegalAction', 'Settings can change between matches.')
          if (!isRoomSettings(r.game, message.settings)) return error(sink, 'badMessage', badSettings)
          r.settings = { ...message.settings }
          r.ready.clear()
          return accepted()
        }
        case 'start': {
          if (!isGroupGame(r.game)) return error(sink, 'illegalAction', 'This game starts by itself.')
          if (!hostOnly()) return
          if (r.phase === 'playing') return error(sink, 'illegalAction', 'A match is already in progress.')
          if (r.members.size < ROOM_LIMITS[r.game].min) return error(sink, 'notEnoughPlayers', 'At least two players are needed.')
          startMatch(r)
          return accepted()
        }
        case 'ready': {
          if (isGroupGame(r.game) || r.phase !== 'finished') return error(sink, 'illegalAction', 'There is no finished match to play again.')
          if (r.members.size < ROOM_LIMITS[r.game].min) return error(sink, 'notEnoughPlayers', 'Wait for another player to join.')
          r.ready.add(seat)
          if (r.ready.size >= r.members.size) startMatch(r)
          return accepted()
        }
        case 'remove': {
          if (!hostOnly()) return
          if (message.seat === seat) return error(sink, 'illegalAction', 'Use leave to leave the room.')
          if (!r.members.has(message.seat)) return error(sink, 'illegalAction', 'There is nobody in that seat.')
          touch(r)
          return unseat(r, message.seat, { code: CLOSE.REMOVED, reason: 'The host removed you from the room.' })
        }
        case 'leave':
          touch(r)
          return unseat(r, seat, { code: CLOSE.LEFT, reason: 'You left the room.' })
        case 'create': case 'join': case 'resume':
          return error(sink, 'alreadyInRoom', 'You are already in a room.')
        case 'ping': return
        default: return play(r, seat, sink, message)
      }
    }
    function disconnect() {
      const member = current()
      if (!member) return
      member.sink = null
      member.away = clock.now()
      member.releaseTimer = clock.setTimeout(() => unseat(r, seat), tune.seatReleaseMs)
      ensureHost(r)
      armClose(r)
      broadcast(r)
    }
    return { code: r.code, seat, handle, disconnect }
  }

  function create(ip: string, game: RoomGame, rawName: string, settings: RoomSettings, sink: Sink): EnterResult {
    const name = normalizeName(rawName)
    if (!name) return badName()
    if (!isRoomSettings(game, settings)) return fail('badMessage', badSettings)
    if (closing) return fail('serverBusy', 'The server is restarting. Try again in a moment.')
    const mine = [...rooms.values()].filter(r => r.creatorIp === ip).length
    if (rooms.size >= maxRooms) return fail('tooManyRooms', 'The server has no space for another room right now.')
    if (mine >= maxRoomsPerIp || creates.full(ip)) return fail('tooManyRooms', 'You have created too many rooms. Try again later.')
    let code = ''
    for (let i = 0; i < 20 && (!code || rooms.has(code)); i++) code = generateCode(randomInt)
    if (rooms.has(code)) return fail('serverBusy', 'Could not allocate a room code. Try again.')
    creates.add(ip)
    const r: Room = {
      code, game, settings: { ...settings }, members: new Map(), host: 0, creatorIp: ip, closed: false, phase: 'lobby', match: 0, board: null, result: null,
      ready: new Set(), closeTimer: null, idleTimer: null, hostTimer: null, revealTimer: null, revealKey: '', revealAt: null,
    }
    rooms.set(code, r)
    return seatMember(r, name, sink)
  }

  function join(ip: string, game: RoomGame, code: string, rawName: string, sink: Sink): EnterResult {
    if (closing) return fail('serverBusy', 'The server is restarting. Try again in a moment.')
    if (guesses.throttled(ip)) return fail('rateLimited', 'Too many wrong codes. Wait a few minutes and try again.')
    const name = normalizeName(rawName)
    if (!name) return badName()
    const r = rooms.get(code)
    if (!r) { guesses.fail(ip); return notFound() }
    if (r.game !== game) return fail('wrongGame', `That code is for a ${titles[r.game]} room. Open ${titles[r.game]} to join it.`)
    return seatMember(r, name, sink)
  }

  function resume(ip: string, code: string, token: string, sink: Sink): EnterResult {
    if (closing) return fail('serverBusy', 'The server is restarting. Try again in a moment.')
    if (guesses.throttled(ip)) return fail('rateLimited', 'Too many failed attempts. Wait a few minutes and try again.')
    const r = rooms.get(code)
    const wanted = hash(token)
    let seat = -1
    // Every seat is compared, in constant time each, so the answer does not depend on which seat matched.
    if (r) for (const [index, member] of r.members) { if (timingSafeEqual(member.tokenHash, wanted) && seat < 0) seat = index }
    if (!r || seat < 0) { guesses.fail(ip); return notFound() }
    const member = r.members.get(seat)!
    const old = member.sink
    clear(member.releaseTimer)
    member.releaseTimer = null
    member.away = null
    member.sink = sink
    if (old) {
      send(old, { type: 'closed', reason: 'This seat was opened in another window.' })
      closeSink(old, CLOSE.REPLACED, 'This seat was opened in another window.')
    }
    send(sink, { type: 'welcome', code: r.code, token, seat })
    ensureHost(r)
    armClose(r)
    touch(r)
    broadcast(r)
    return { ok: true, session: sessionFor(r, seat, sink) }
  }

  return {
    create, join, resume,
    close(reason, code = CLOSE.GOING_AWAY) {
      closing = true
      for (const r of [...rooms.values()]) closeRoom(r, reason, code)
    },
    roomCount: () => rooms.size,
    gameOf: code => rooms.get(code)?.game ?? null,
    throttled: ip => guesses.throttled(ip),
    miss: ip => guesses.fail(ip),
    debugState: code => rooms.get(code)?.board ?? null,
  }
}
