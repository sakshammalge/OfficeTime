// Shared by the browser and the server: types, constants and strict validators. No Node imports.

export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const CODE_LENGTH = 6
export const DEFAULT_STACK = 2000
export const DEFAULT_SMALL_BLIND = 10
export const DEFAULT_BIG_BLIND = 20
export const MIN_SEATS = 2
export const MAX_SEATS = 8
export const TURN_MS = 30_000
export const NEXT_HAND_MS = 6_000
export const SEAT_RELEASE_MS = 5 * 60_000
export const NAME_MAX = 16
export const MAX_FRAME_CHARS = 1024

// WebSocket close codes the server uses. The server sends a 'closed' message with a readable reason first.
export const CLOSE = {
  GOING_AWAY: 1001,        // server restarting: reconnect with 'resume' after a short, growing delay
  TOO_BIG: 1009,           // a frame was too large (the client sent something it should not)
  POLICY: 1008,            // sending too fast or too much: do not reconnect automatically
  REPLACED: 4001,          // the same seat was opened elsewhere: do not reconnect, tell the player
  TABLE_CLOSED: 4002,      // table closed (idle): forget the saved session, return to the lobby
  REMOVED: 4003,           // the host removed you: forget the saved session, return to the lobby
  LEFT: 4004,              // you left: forget the saved session, return to the lobby
  UNAUTHENTICATED: 4005,   // no create/join/resume within 30 s: the client may open a new connection
  BAD_MESSAGE: 4006,       // too many invalid messages: do not reconnect automatically
  SLOW: 4007,              // could not keep up with updates: reconnect with 'resume'
} as const

export const TURN_SECONDS = [15, 30, 60] as const
export const STACK_SIZES = [1000, 2000, 5000] as const
export type TableSettings = { turnSeconds: typeof TURN_SECONDS[number]; stack: typeof STACK_SIZES[number] }
export const TIME_BANK_MS = 30_000
export const TIME_BANKS_MAX = 2
export const TIME_BANK_REGAIN_HANDS = 10
export const REACTIONS = ['niceHand', 'goodGame', 'wow', 'unlucky', 'thinking', 'hurry', 'laugh', 'thanks'] as const
export type ReactionId = typeof REACTIONS[number]

export type Phase = 'waiting' | 'preflop' | 'flop' | 'turn' | 'river' | 'complete'
export type ActionType = 'fold' | 'check' | 'call' | 'raise'
export type LastAction = { kind: 'fold' | 'check' | 'call' | 'bet' | 'raise' | 'smallBlind' | 'bigBlind'; amount: number }
export type PotView = { amount: number; seats: number[] }
export type LegalView = { canCheck: boolean; callAmount: number; canRaise: boolean; minRaiseTo: number; maxRaiseTo: number }
export type SeatView = {
  seat: number; name: string; isBot: boolean; isHost: boolean; connected: boolean; sittingOut: boolean
  stack: number; bet: number; folded: boolean; allIn: boolean; inHand: boolean; isButton: boolean
  blind: 'sb' | 'bb' | null; cardCount: number; cards: string[] | null; lastAction: LastAction | null
}
export type PotWinner = { seat: number; name: string; amount: number; hand: string | null }
export type PotResult = { amount: number; winners: PotWinner[] }
export type RevealedHand = { seat: number; name: string; cards: string[]; hand: string; best: string[] }
export type HandResult = {
  handId: number; showdown: boolean; board: string[]; pots: PotResult[]
  uncalled: { seat: number; amount: number } | null; revealed: RevealedHand[]
}
export type TableView = {
  code: string; smallBlind: number; bigBlind: number; maxSeats: number
  phase: Phase; handId: number; seq: number; board: string[]
  pots: PotView[]; potTotal: number
  seats: (SeatView | null)[]; turn: number | null
  you: number | null; yourCards: string[]; legal: LegalView | null
  turnMsLeft: number | null; turnMs: number | null; nextHandMs: number | null
  startingStack: number; yourHand: string | null; timeBanks: number; canTimeBank: boolean; canShow: boolean
  result: HandResult | null; isHost: boolean; canStart: boolean; canRebuy: boolean
}

export const ERROR_CODES = [
  'noSuchSeat', 'notYourTurn', 'noHandInProgress', 'handInProgress', 'stale', 'illegalAction', 'invalidAmount',
  'raiseNotAllowed', 'belowMinimum', 'aboveMaximum', 'notEnoughPlayers', 'tableFull', 'cannotRebuy',
  'badMessage', 'notFound', 'badToken', 'notHost', 'notSeated', 'alreadySeated', 'rateLimited', 'tooManyTables', 'serverBusy', 'forbidden',
] as const
export type ErrorCode = typeof ERROR_CODES[number]

export type ClientMessage =
  | { type: 'create'; name: string; options?: TableSettings }
  | { type: 'join'; code: string; name: string }
  | { type: 'resume'; code: string; token: string }
  | { type: 'action'; handId: number; seq: number; action: ActionType; to?: number }
  | { type: 'start' } | { type: 'addBot' } | { type: 'removeSeat'; seat: number }
  | { type: 'sitOut'; value: boolean } | { type: 'rebuy' } | { type: 'leave' } | { type: 'ping' }
  | { type: 'timeBank'; handId: number; seq: number } | { type: 'show'; handId: number } | { type: 'react'; id: ReactionId }
export type ServerMessage =
  | { type: 'welcome'; code: string; token: string; seat: number }
  | { type: 'state'; table: TableView }
  | { type: 'error'; code: ErrorCode; message: string }
  | { type: 'closed'; reason: string }
  | { type: 'reaction'; seat: number; id: ReactionId }
  | { type: 'pong' }
export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string }

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const exact = (v: Record<string, unknown>, keys: string[]) => {
  const own = Object.keys(v)
  return own.length === keys.length && keys.every(key => Object.hasOwn(v, key))
}
const member = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === 'string' && (list as readonly string[]).includes(v)
const isNat = (v: unknown, max = Number.MAX_SAFE_INTEGER): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && v <= max
const isSeat = (v: unknown): v is number => isNat(v, MAX_SEATS - 1)
const isText = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max
const isCard = (v: unknown): v is string => typeof v === 'string' && /^[2-9TJQKA][cdhs]$/.test(v)
const isCards = (v: unknown, max: number): v is string[] => Array.isArray(v) && v.length <= max && v.every(isCard)

export function normalizeCode(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 32) return null
  const code = value.trim().toUpperCase()
  return code.length === CODE_LENGTH && [...code].every(char => CODE_ALPHABET.includes(char)) ? code : null
}

export function generateCode(randomInt: (maxExclusive: number) => number): string {
  let code = ''
  for (let i = 0; i < CODE_LENGTH; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]
  return code
}

export const isToken = (value: unknown): value is string => typeof value === 'string' && /^[A-Za-z0-9_-]{22,64}$/.test(value)

// Control, format (zero-width, bidi, joiners), line/paragraph separators, private-use and invisible filler characters are stripped.
const hidden = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Co}\p{Cn}ᅟᅠㅤﾠ⠀]/gu
// One line of typed text with hidden characters stripped and spaces collapsed; null if it is not usable text at all.
export function cleanLine(value: unknown, maxRaw: number): string | null {
  if (typeof value !== 'string' || value.length > maxRaw) return null
  const text = value.normalize('NFC')
  if (/\p{Cs}/u.test(text)) return null
  return text.replace(/[\p{Zs}\t-\r\u0085\u2028\u2029]/gu, ' ').replace(hidden, '').replace(/ +/g, ' ').trim()
}
export function normalizeName(value: unknown): string | null {
  const name = cleanLine(value, 64)
  if (name === null) return null
  const length = [...name].length
  if (length < 1 || length > NAME_MAX || /\p{M}{4,}/u.test(name)) return null
  return name
}

const bad = (error: string): { ok: false; error: string } => ({ ok: false, error })

export function parseClientMessage(value: unknown): Parsed<ClientMessage> {
  if (!isObject(value) || typeof value.type !== 'string') return bad('Message must be an object with a type.')
  const ok = (message: ClientMessage): Parsed<ClientMessage> => ({ ok: true, value: message })
  switch (value.type) {
    case 'create': {
      const hasOptions = Object.hasOwn(value, 'options')
      const name = exact(value, hasOptions ? ['type', 'name', 'options'] : ['type', 'name']) ? normalizeName(value.name) : null
      if (!name) return bad('Invalid create message.')
      if (!hasOptions) return ok({ type: 'create', name })
      const o = value.options
      if (!isObject(o) || !exact(o, ['turnSeconds', 'stack']) || !(TURN_SECONDS as readonly unknown[]).includes(o.turnSeconds) || !(STACK_SIZES as readonly unknown[]).includes(o.stack)) return bad('Invalid table options.')
      return ok({ type: 'create', name, options: { turnSeconds: o.turnSeconds as TableSettings['turnSeconds'], stack: o.stack as TableSettings['stack'] } })
    }
    case 'timeBank':
      return exact(value, ['type', 'handId', 'seq']) && isNat(value.handId) && isNat(value.seq) ? ok({ type: 'timeBank', handId: value.handId, seq: value.seq }) : bad('Invalid timeBank message.')
    case 'show':
      return exact(value, ['type', 'handId']) && isNat(value.handId) ? ok({ type: 'show', handId: value.handId }) : bad('Invalid show message.')
    case 'react':
      return exact(value, ['type', 'id']) && member(REACTIONS, value.id) ? ok({ type: 'react', id: value.id }) : bad('Invalid react message.')
    case 'join': {
      const code = exact(value, ['type', 'code', 'name']) ? normalizeCode(value.code) : null
      const name = code ? normalizeName(value.name) : null
      return code && name ? ok({ type: 'join', code, name }) : bad('Invalid join message.')
    }
    case 'resume': {
      const code = exact(value, ['type', 'code', 'token']) ? normalizeCode(value.code) : null
      return code && isToken(value.token) ? ok({ type: 'resume', code, token: value.token }) : bad('Invalid resume message.')
    }
    case 'action': {
      const hasTo = Object.hasOwn(value, 'to')
      if (!exact(value, hasTo ? ['type', 'handId', 'seq', 'action', 'to'] : ['type', 'handId', 'seq', 'action']) ||
        !isNat(value.handId) || !isNat(value.seq) || !member(['fold', 'check', 'call', 'raise'] as const, value.action) ||
        hasTo !== (value.action === 'raise') || (hasTo && !(isNat(value.to) && value.to > 0))) return bad('Invalid action message.')
      return ok(hasTo
        ? { type: 'action', handId: value.handId, seq: value.seq, action: value.action, to: value.to as number }
        : { type: 'action', handId: value.handId, seq: value.seq, action: value.action })
    }
    case 'removeSeat':
      return exact(value, ['type', 'seat']) && isSeat(value.seat) ? ok({ type: 'removeSeat', seat: value.seat }) : bad('Invalid removeSeat message.')
    case 'sitOut':
      return exact(value, ['type', 'value']) && typeof value.value === 'boolean' ? ok({ type: 'sitOut', value: value.value }) : bad('Invalid sitOut message.')
    case 'start': case 'addBot': case 'rebuy': case 'leave': case 'ping':
      return exact(value, ['type']) ? ok({ type: value.type }) : bad(`Invalid ${value.type} message.`)
    default: return bad('Unknown message type.')
  }
}

export function parseClientFrame(text: unknown): Parsed<ClientMessage> {
  if (typeof text !== 'string' || text.length > MAX_FRAME_CHARS) return bad('Message is too large.')
  try { return parseClientMessage(JSON.parse(text)) } catch { return bad('Message is not valid JSON.') }
}

const isLastAction = (v: unknown) => v === null || (isObject(v) && exact(v, ['kind', 'amount']) &&
  member(['fold', 'check', 'call', 'bet', 'raise', 'smallBlind', 'bigBlind'] as const, v.kind) && isNat(v.amount))
const isSeatView = (v: unknown) => v === null || (isObject(v) && exact(v, ['seat', 'name', 'isBot', 'isHost', 'connected', 'sittingOut', 'stack', 'bet',
  'folded', 'allIn', 'inHand', 'isButton', 'blind', 'cardCount', 'cards', 'lastAction']) &&
  isSeat(v.seat) && isText(v.name, 64) && ['isBot', 'isHost', 'connected', 'sittingOut', 'folded', 'allIn', 'inHand', 'isButton'].every(key => typeof v[key] === 'boolean') &&
  isNat(v.stack) && isNat(v.bet) && (v.blind === null || v.blind === 'sb' || v.blind === 'bb') && isNat(v.cardCount, 2) &&
  (v.cards === null || isCards(v.cards, 2)) && isLastAction(v.lastAction))
const isLegal = (v: unknown) => v === null || (isObject(v) && exact(v, ['canCheck', 'callAmount', 'canRaise', 'minRaiseTo', 'maxRaiseTo']) &&
  typeof v.canCheck === 'boolean' && typeof v.canRaise === 'boolean' && isNat(v.callAmount) && isNat(v.minRaiseTo) && isNat(v.maxRaiseTo))
const isSeatList = (v: unknown) => Array.isArray(v) && v.length <= MAX_SEATS && v.every(isSeat)
const isResult = (v: unknown) => v === null || (isObject(v) && exact(v, ['handId', 'showdown', 'board', 'pots', 'uncalled', 'revealed']) &&
  isNat(v.handId) && typeof v.showdown === 'boolean' && isCards(v.board, 5) &&
  Array.isArray(v.pots) && v.pots.length <= MAX_SEATS && v.pots.every(pot => isObject(pot) && exact(pot, ['amount', 'winners']) && isNat(pot.amount) &&
    Array.isArray(pot.winners) && pot.winners.length <= MAX_SEATS && pot.winners.every(w => isObject(w) && exact(w, ['seat', 'name', 'amount', 'hand']) &&
      isSeat(w.seat) && isText(w.name, 64) && isNat(w.amount) && (w.hand === null || isText(w.hand, 80)))) &&
  (v.uncalled === null || (isObject(v.uncalled) && exact(v.uncalled, ['seat', 'amount']) && isSeat(v.uncalled.seat) && isNat(v.uncalled.amount))) &&
  Array.isArray(v.revealed) && v.revealed.length <= MAX_SEATS && v.revealed.every(r => isObject(r) && exact(r, ['seat', 'name', 'cards', 'hand', 'best']) &&
    isSeat(r.seat) && isText(r.name, 64) && isCards(r.cards, 2) && isText(r.hand, 80) && isCards(r.best, 5)))

export function isTableView(v: unknown): v is TableView {
  return isObject(v) && exact(v, ['code', 'smallBlind', 'bigBlind', 'maxSeats', 'phase', 'handId', 'seq', 'board', 'pots', 'potTotal', 'seats', 'turn',
    'you', 'yourCards', 'legal', 'turnMsLeft', 'turnMs', 'nextHandMs', 'startingStack', 'yourHand', 'timeBanks', 'canTimeBank', 'canShow', 'result', 'isHost', 'canStart', 'canRebuy']) &&
    normalizeCode(v.code) === v.code && isNat(v.smallBlind) && isNat(v.bigBlind) && isNat(v.maxSeats, MAX_SEATS) &&
    member(['waiting', 'preflop', 'flop', 'turn', 'river', 'complete'] as const, v.phase) && isNat(v.handId) && isNat(v.seq) && isCards(v.board, 5) &&
    Array.isArray(v.pots) && v.pots.length <= MAX_SEATS && v.pots.every(pot => isObject(pot) && exact(pot, ['amount', 'seats']) && isNat(pot.amount) && isSeatList(pot.seats)) &&
    isNat(v.potTotal) && Array.isArray(v.seats) && v.seats.length <= MAX_SEATS && v.seats.every(isSeatView) &&
    (v.turn === null || isSeat(v.turn)) && (v.you === null || isSeat(v.you)) && isCards(v.yourCards, 2) && isLegal(v.legal) &&
    (v.turnMsLeft === null || isNat(v.turnMsLeft)) && (v.turnMs === null || isNat(v.turnMs)) && isNat(v.startingStack) && (v.yourHand === null || isText(v.yourHand, 80)) &&
    isNat(v.timeBanks, 10) && typeof v.canTimeBank === 'boolean' && typeof v.canShow === 'boolean' && (v.nextHandMs === null || isNat(v.nextHandMs)) && isResult(v.result) &&
    typeof v.isHost === 'boolean' && typeof v.canStart === 'boolean' && typeof v.canRebuy === 'boolean'
}

export function parseServerMessage(value: unknown): Parsed<ServerMessage> {
  if (!isObject(value) || typeof value.type !== 'string') return bad('Message must be an object with a type.')
  const ok = (message: ServerMessage): Parsed<ServerMessage> => ({ ok: true, value: message })
  switch (value.type) {
    case 'welcome':
      return exact(value, ['type', 'code', 'token', 'seat']) && normalizeCode(value.code) === value.code && isToken(value.token) && isSeat(value.seat)
        ? ok({ type: 'welcome', code: value.code as string, token: value.token, seat: value.seat }) : bad('Invalid welcome message.')
    case 'state':
      return exact(value, ['type', 'table']) && isTableView(value.table) ? ok({ type: 'state', table: value.table }) : bad('Invalid state message.')
    case 'error':
      return exact(value, ['type', 'code', 'message']) && member(ERROR_CODES, value.code) && isText(value.message, 300)
        ? ok({ type: 'error', code: value.code, message: value.message }) : bad('Invalid error message.')
    case 'closed':
      return exact(value, ['type', 'reason']) && isText(value.reason, 300) ? ok({ type: 'closed', reason: value.reason }) : bad('Invalid closed message.')
    case 'reaction':
      return exact(value, ['type', 'seat', 'id']) && isSeat(value.seat) && member(REACTIONS, value.id) ? ok({ type: 'reaction', seat: value.seat, id: value.id }) : bad('Invalid reaction message.')
    case 'pong':
      return exact(value, ['type']) ? ok({ type: 'pong' }) : bad('Invalid pong message.')
    default: return bad('Unknown message type.')
  }
}
