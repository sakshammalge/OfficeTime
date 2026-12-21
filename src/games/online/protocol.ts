// Shared by the browser and the server: types, constants and strict validators for online rooms. No Node imports.
import { battleshipFleet } from '../rules.ts'
import type { ShipId, ShipPlacement } from '../rules.ts'
import { cleanLine, isToken, normalizeCode, normalizeName } from '../poker/protocol.ts'
import type { Parsed } from '../poker/protocol.ts'

export const ROOM_GAMES = ['battleship', 'hangman', 'whodunit'] as const
export type RoomGame = typeof ROOM_GAMES[number]
export const ROOM_LIMITS: Record<RoomGame, { min: number; max: number }> = {
  battleship: { min: 2, max: 2 }, hangman: { min: 2, max: 8 }, whodunit: { min: 2, max: 2 },
}
export const HANGMAN_ROUNDS = [1, 2, 3, 5] as const
export const WHODUNIT_CATEGORIES = ['bollywood', 'cricketers', 'superheroes', 'sitcoms', 'harry-potter'] as const
export type WhodunitCategoryId = typeof WHODUNIT_CATEGORIES[number]
export const QUESTION_MAX = 120
export const SECRET_MAX = 100
export const NEXT_WORD_MS = 7_000

// Battleship has nothing to choose, so its settings are an empty object.
export type RoomSettings = { rounds?: typeof HANGMAN_ROUNDS[number]; category?: WhodunitCategoryId }
export type Answer = 'yes' | 'no' | 'unsure'

export type RoomPlayer = { seat: number; name: string; connected: boolean; isHost: boolean; wins: number }
export type RoomResult = {
  winners: { seat: number; name: string }[] // more than one is a tie
  reason: 'played' | 'left'                 // 'left': somebody gave up their seat and the match could not go on
  leaver: string | null
}
export type BattleshipView = {
  kind: 'battleship'; stage: 'placing' | 'battle' | 'over'; seq: number; turn: number | null
  locked: number[]                    // seats whose fleet is placed
  yourFleet: ShipPlacement[] | null   // null until you lock it in
  yourShots: number[]; yourHits: number[]; theirShots: number[]
  enemySunk: ShipPlacement[]
  enemyFleet: ShipPlacement[] | null  // only once the match is over
  log: { seat: number; cell: number; hit: boolean; sunk: ShipId | null }[] // newest last, at most 6
}
export type HangmanStatus = 'playing' | 'solved' | 'out' | 'waiting' // 'waiting' joined after this word began
export type HangmanView = {
  kind: 'hangman'; stage: 'setting' | 'guessing' | 'reveal' | 'over'; seq: number
  turn: number; turns: number         // which word this is, from 1
  setter: number | null; setterName: string
  mask: string[]                      // your own view of the word; empty while it is being set
  guesses: string[]; wrong: string[]  // yours only
  word: string | null                 // for the setter, and for everyone in 'reveal' and 'over'
  progress: { seat: number; status: HangmanStatus; wrong: number }[] // every guesser; letters are never shared
  scores: { seat: number; name: string; points: number }[]
  recap: { word: string; setterName: string; solvedBy: string[] }[]  // finished words
  nextMs: number | null               // time left in 'reveal'
}
export type WhodunitView = {
  kind: 'whodunit'; stage: 'picking' | 'asking' | 'answering' | 'over'; seq: number
  category: WhodunitCategoryId
  seed: number                        // both players shuffle the board with it, so the order matches
  turn: number | null                 // whose turn it is to ask, also while the other player answers
  picked: number[]; yourSecret: string | null
  question: string | null             // waiting for an answer
  history: { seat: number; question: string; answer: Answer }[] // seat asked it; newest last
  guess: { seat: number; candidate: string; correct: boolean } | null
  secrets: { seat: number; candidate: string }[] | null         // only once the match is over
}
export type RoomBoard = BattleshipView | HangmanView | WhodunitView
export type RoomView = {
  code: string; game: RoomGame; phase: 'lobby' | 'playing' | 'finished'
  match: number                       // 0 before the first match; every game message names the match it is for
  you: number; isHost: boolean; canStart: boolean
  players: RoomPlayer[]; settings: RoomSettings
  ready: number[]                     // seats that asked for another match (two-player games)
  board: RoomBoard | null; result: RoomResult | null
}

export const ROOM_ERROR_CODES = [
  'badMessage', 'notFound', 'wrongGame', 'roomFull', 'notHost', 'notInRoom', 'alreadyInRoom', 'notYourTurn', 'stale', 'illegalAction',
  'notEnoughPlayers', 'rateLimited', 'tooManyRooms', 'serverBusy',
] as const
export type RoomErrorCode = typeof ROOM_ERROR_CODES[number]

export type RoomGameMessage =
  | { type: 'place'; match: number; fleet: ShipPlacement[] }
  | { type: 'fire'; match: number; seq: number; cell: number }
  | { type: 'word'; match: number; seq: number; word: string }
  | { type: 'letter'; match: number; turn: number; letter: string } // no seq: several people guess at once
  | { type: 'skip'; match: number; seq: number }                    // host only: end this word
  | { type: 'pick'; match: number; candidate: string }
  | { type: 'ask'; match: number; seq: number; question: string }
  | { type: 'answer'; match: number; seq: number; answer: Answer }
  | { type: 'guess'; match: number; seq: number; candidate: string }
export type RoomClientMessage =
  | { type: 'create'; game: RoomGame; name: string; settings: RoomSettings }
  | { type: 'join'; game: RoomGame; code: string; name: string }
  | { type: 'resume'; code: string; token: string }
  | { type: 'settings'; settings: RoomSettings } // host only, between matches
  | { type: 'start' }                            // host only: Hangman, which waits for the group to gather
  | { type: 'ready' }                            // two-player games: play again
  | { type: 'remove'; seat: number }             // host only
  | { type: 'leave' } | { type: 'ping' }
  | RoomGameMessage
export type RoomServerMessage =
  | { type: 'welcome'; code: string; token: string; seat: number }
  | { type: 'state'; room: RoomView }
  | { type: 'error'; code: RoomErrorCode; message: string }
  | { type: 'closed'; reason: string }
  | { type: 'pong' }

export const ROOM_MAX_FRAME_CHARS = 1024
export const HISTORY_MAX = 80
export const LOG_MAX = 6

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const exact = (v: unknown, keys: string[]): v is Record<string, unknown> =>
  isObject(v) && Object.keys(v).length === keys.length && keys.every(key => Object.hasOwn(v, key))
const member = <T extends string | number>(list: readonly T[], v: unknown): v is T => (list as readonly unknown[]).includes(v)
const isNat = (v: unknown, max = Number.MAX_SAFE_INTEGER): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && v <= max
const isSeat = (v: unknown): v is number => isNat(v, ROOM_LIMITS.hangman.max - 1)
const isText = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max
const isBool = (v: unknown): v is boolean => typeof v === 'boolean'
const list = (v: unknown, max: number, item: (entry: unknown) => boolean) => Array.isArray(v) && v.length <= max && v.every(item)
const orNull = (v: unknown, item: (value: unknown) => boolean) => v === null || item(v)
const shipIds = battleshipFleet.map(ship => ship.id)

export function normalizeQuestion(value: unknown): string | null {
  const text = cleanLine(value, QUESTION_MAX * 4)
  if (text === null) return null
  const length = [...text].length
  return length < 1 || length > QUESTION_MAX || /\p{M}{4,}/u.test(text) ? null : text
}

export function isRoomSettings(game: RoomGame, v: unknown): v is RoomSettings {
  if (game === 'battleship') return exact(v, [])
  if (game === 'hangman') return exact(v, ['rounds']) && member(HANGMAN_ROUNDS, v.rounds)
  return exact(v, ['category']) && member(WHODUNIT_CATEGORIES, v.category)
}

// Shape only: whether the ships make a legal fleet is for the server's rules to decide.
const isShip = (v: unknown) => exact(v, ['id', 'cells']) && member(shipIds, v.id) && list(v.cells, 5, cell => isNat(cell, 99))
const isFleet = (v: unknown) => list(v, shipIds.length, isShip)

const bad = (error: string): { ok: false; error: string } => ({ ok: false, error })

export function parseRoomClientMessage(value: unknown): Parsed<RoomClientMessage> {
  if (!isObject(value) || typeof value.type !== 'string') return bad('Message must be an object with a type.')
  const type = value.type
  const ok = (message: RoomClientMessage): Parsed<RoomClientMessage> => ({ ok: true, value: message })
  const invalid = () => bad(`Invalid ${type.slice(0, 16)} message.`)
  const has = (...keys: string[]) => exact(value, ['type', ...keys])
  const { match, seq } = value
  switch (type) {
    case 'create': {
      const { game, settings } = value
      const name = has('game', 'name', 'settings') ? normalizeName(value.name) : null
      return name && member(ROOM_GAMES, game) && isRoomSettings(game, settings) ? ok({ type, game, name, settings }) : invalid()
    }
    case 'join': {
      const { game } = value
      const code = has('game', 'code', 'name') ? normalizeCode(value.code) : null
      const name = code ? normalizeName(value.name) : null
      return code && name && member(ROOM_GAMES, game) ? ok({ type, game, code, name }) : invalid()
    }
    case 'resume': {
      const code = has('code', 'token') ? normalizeCode(value.code) : null
      return code && isToken(value.token) ? ok({ type, code, token: value.token }) : invalid()
    }
    case 'settings': {
      // The message cannot know its room's game: any one game's shape passes here, the server checks it fits.
      const settings = value.settings
      return has('settings') && ROOM_GAMES.some(game => isRoomSettings(game, settings)) ? ok({ type, settings: settings as RoomSettings }) : invalid()
    }
    case 'start': case 'ready': case 'leave': case 'ping':
      return has() ? ok({ type }) : invalid()
    case 'remove':
      return has('seat') && isSeat(value.seat) ? ok({ type, seat: value.seat }) : invalid()
    case 'place':
      return has('match', 'fleet') && isNat(match) && isFleet(value.fleet) ? ok({ type, match, fleet: value.fleet as ShipPlacement[] }) : invalid()
    case 'fire':
      return has('match', 'seq', 'cell') && isNat(match) && isNat(seq) && isNat(value.cell, 99) ? ok({ type, match, seq, cell: value.cell }) : invalid()
    case 'word':
      return has('match', 'seq', 'word') && isNat(match) && isNat(seq) && isText(value.word, 200) ? ok({ type, match, seq, word: value.word }) : invalid()
    case 'letter':
      return has('match', 'turn', 'letter') && isNat(match) && isNat(value.turn) && typeof value.letter === 'string' && /^[A-Za-z]$/.test(value.letter)
        ? ok({ type, match, turn: value.turn, letter: value.letter.toUpperCase() }) : invalid()
    case 'skip':
      return has('match', 'seq') && isNat(match) && isNat(seq) ? ok({ type, match, seq }) : invalid()
    case 'pick':
      return has('match', 'candidate') && isNat(match) && isText(value.candidate, SECRET_MAX) ? ok({ type, match, candidate: value.candidate }) : invalid()
    case 'ask': {
      const question = has('match', 'seq', 'question') ? normalizeQuestion(value.question) : null
      return question && isNat(match) && isNat(seq) ? ok({ type, match, seq, question }) : invalid()
    }
    case 'answer':
      return has('match', 'seq', 'answer') && isNat(match) && isNat(seq) && member(['yes', 'no', 'unsure'] as const, value.answer)
        ? ok({ type, match, seq, answer: value.answer }) : invalid()
    case 'guess':
      return has('match', 'seq', 'candidate') && isNat(match) && isNat(seq) && isText(value.candidate, SECRET_MAX)
        ? ok({ type, match, seq, candidate: value.candidate }) : invalid()
    default: return bad('Unknown message type.')
  }
}

export function parseRoomClientFrame(text: unknown): Parsed<RoomClientMessage> {
  if (typeof text !== 'string' || text.length > ROOM_MAX_FRAME_CHARS) return bad('Message is too large.')
  try { return parseRoomClientMessage(JSON.parse(text)) } catch { return bad('Message is not valid JSON.') }
}

const isName = (v: unknown) => isText(v, 64)
const isCell = (v: unknown) => isNat(v, 99)
const isCells = (v: unknown) => list(v, 100, isCell)
const isLetter = (v: unknown) => typeof v === 'string' && /^[A-Z]$/.test(v)
const isSeats = (v: unknown) => list(v, ROOM_LIMITS.hangman.max, isSeat)
const perSeat = (v: unknown, item: (entry: unknown) => boolean) => list(v, ROOM_LIMITS.hangman.max, item)
const isCandidate = (v: unknown) => isText(v, SECRET_MAX)
const isQuestion = (v: unknown) => isText(v, QUESTION_MAX * 2)

function isBattleship(v: Record<string, unknown>) {
  return exact(v, ['kind', 'stage', 'seq', 'turn', 'locked', 'yourFleet', 'yourShots', 'yourHits', 'theirShots', 'enemySunk', 'enemyFleet', 'log']) &&
    member(['placing', 'battle', 'over'] as const, v.stage) && isNat(v.seq) && orNull(v.turn, isSeat) && isSeats(v.locked) &&
    orNull(v.yourFleet, isFleet) && isCells(v.yourShots) && isCells(v.yourHits) && isCells(v.theirShots) && isFleet(v.enemySunk) && orNull(v.enemyFleet, isFleet) &&
    list(v.log, LOG_MAX, e => exact(e, ['seat', 'cell', 'hit', 'sunk']) && isSeat(e.seat) && isCell(e.cell) && isBool(e.hit) && orNull(e.sunk, id => member(shipIds, id)))
}
function isHangman(v: Record<string, unknown>) {
  return exact(v, ['kind', 'stage', 'seq', 'turn', 'turns', 'setter', 'setterName', 'mask', 'guesses', 'wrong', 'word', 'progress', 'scores', 'recap', 'nextMs']) &&
    member(['setting', 'guessing', 'reveal', 'over'] as const, v.stage) && isNat(v.seq) && isNat(v.turn) && isNat(v.turns) && orNull(v.setter, isSeat) && isName(v.setterName) &&
    list(v.mask, 200, c => isText(c, 1)) && list(v.guesses, 26, isLetter) && list(v.wrong, 26, isLetter) && orNull(v.word, w => isText(w, 200)) &&
    perSeat(v.progress, p => exact(p, ['seat', 'status', 'wrong']) && isSeat(p.seat) && member(['playing', 'solved', 'out', 'waiting'] as const, p.status) && isNat(p.wrong, 26)) &&
    perSeat(v.scores, s => exact(s, ['seat', 'name', 'points']) && isSeat(s.seat) && isName(s.name) && isNat(s.points)) &&
    list(v.recap, 40, r => exact(r, ['word', 'setterName', 'solvedBy']) && isText(r.word, 200) && isName(r.setterName) && perSeat(r.solvedBy, isName)) &&
    orNull(v.nextMs, ms => isNat(ms))
}
function isWhodunit(v: Record<string, unknown>) {
  return exact(v, ['kind', 'stage', 'seq', 'category', 'seed', 'turn', 'picked', 'yourSecret', 'question', 'history', 'guess', 'secrets']) &&
    member(['picking', 'asking', 'answering', 'over'] as const, v.stage) && isNat(v.seq) && member(WHODUNIT_CATEGORIES, v.category) && isNat(v.seed) &&
    orNull(v.turn, isSeat) && isSeats(v.picked) && orNull(v.yourSecret, isCandidate) && orNull(v.question, isQuestion) &&
    list(v.history, HISTORY_MAX, h => exact(h, ['seat', 'question', 'answer']) && isSeat(h.seat) && isQuestion(h.question) && member(['yes', 'no', 'unsure'] as const, h.answer)) &&
    orNull(v.guess, g => exact(g, ['seat', 'candidate', 'correct']) && isSeat(g.seat) && isCandidate(g.candidate) && isBool(g.correct)) &&
    orNull(v.secrets, secrets => perSeat(secrets, s => exact(s, ['seat', 'candidate']) && isSeat(s.seat) && isCandidate(s.candidate)))
}
const boardChecks: Record<RoomGame, (v: Record<string, unknown>) => boolean> = { battleship: isBattleship, hangman: isHangman, whodunit: isWhodunit }

export function isRoomView(v: unknown): v is RoomView {
  return exact(v, ['code', 'game', 'phase', 'match', 'you', 'isHost', 'canStart', 'players', 'settings', 'ready', 'board', 'result']) &&
    normalizeCode(v.code) === v.code && member(ROOM_GAMES, v.game) && member(['lobby', 'playing', 'finished'] as const, v.phase) && isNat(v.match) &&
    isSeat(v.you) && isBool(v.isHost) && isBool(v.canStart) && isRoomSettings(v.game, v.settings) && isSeats(v.ready) &&
    perSeat(v.players, p => exact(p, ['seat', 'name', 'connected', 'isHost', 'wins']) && isSeat(p.seat) && isName(p.name) && isBool(p.connected) && isBool(p.isHost) && isNat(p.wins)) &&
    (v.board === null || (isObject(v.board) && v.board.kind === v.game && boardChecks[v.game](v.board))) &&
    orNull(v.result, r => exact(r, ['winners', 'reason', 'leaver']) && member(['played', 'left'] as const, r.reason) && orNull(r.leaver, isName) &&
      perSeat(r.winners, w => exact(w, ['seat', 'name']) && isSeat(w.seat) && isName(w.name)))
}

export function parseRoomServerMessage(value: unknown): Parsed<RoomServerMessage> {
  if (!isObject(value) || typeof value.type !== 'string') return bad('Message must be an object with a type.')
  const ok = (message: RoomServerMessage): Parsed<RoomServerMessage> => ({ ok: true, value: message })
  switch (value.type) {
    case 'welcome':
      return exact(value, ['type', 'code', 'token', 'seat']) && normalizeCode(value.code) === value.code && isToken(value.token) && isSeat(value.seat)
        ? ok({ type: 'welcome', code: value.code as string, token: value.token, seat: value.seat }) : bad('Invalid welcome message.')
    case 'state':
      return exact(value, ['type', 'room']) && isRoomView(value.room) ? ok({ type: 'state', room: value.room }) : bad('Invalid state message.')
    case 'error':
      return exact(value, ['type', 'code', 'message']) && member(ROOM_ERROR_CODES, value.code) && isText(value.message, 300)
        ? ok({ type: 'error', code: value.code, message: value.message }) : bad('Invalid error message.')
    case 'closed':
      return exact(value, ['type', 'reason']) && isText(value.reason, 300) ? ok({ type: 'closed', reason: value.reason }) : bad('Invalid closed message.')
    case 'pong':
      return exact(value, ['type']) ? ok({ type: 'pong' }) : bad('Invalid pong message.')
    default: return bad('Unknown message type.')
  }
}
