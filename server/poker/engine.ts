import { createDeck, defaultRandomInt, describeStartingHand, evaluateHand, shuffle } from './cards.ts'
import type { HandRank, RandomInt } from './cards.ts'
import { DEFAULT_BIG_BLIND, DEFAULT_SMALL_BLIND, DEFAULT_STACK, MAX_SEATS, MIN_SEATS } from '../../src/games/poker/protocol.ts'
import type { ErrorCode, HandResult, LastAction, LegalView, Phase, PotResult, PotView, SeatView, TableView } from '../../src/games/poker/protocol.ts'

// Pure No-Limit Hold'em. Every function takes a state and returns a NEW state (the input is never
// mutated); states are plain JSON so they can be stored or cloned. Failures return { ok: false } and
// leave the input untouched. The state holds the deck, so it must never be sent to clients: use viewFor.

export type PokerError = { code: ErrorCode; message: string }
export type Failure = { ok: false; error: PokerError }
export type Outcome = { ok: true; state: TableState } | Failure
export type AddOutcome = { ok: true; state: TableState; seat: number } | Failure
export type Action = { type: 'fold' } | { type: 'check' } | { type: 'call' } | { type: 'raise'; to: number }
export type ActionGuard = { handId: number; seq: number }
export type TableOptions = { code: string; smallBlind?: number; bigBlind?: number; maxSeats?: number; startingStack?: number }
export type PlayerOptions = { name: string; isBot?: boolean; connected?: boolean }
export type ViewExtras = {
  turnMsLeft?: number | null; turnMs?: number | null; nextHandMs?: number | null; startable?: boolean; timeBanks?: number; canTimeBank?: boolean
}
export type SeatState = {
  name: string; isBot: boolean; connected: boolean; sittingOut: boolean; leaving: boolean
  stack: number; bet: number; committed: number
  inHand: boolean; folded: boolean; allIn: boolean; acted: boolean; faced: number
  cards: string[]; revealed: boolean; lastAction: LastAction | null
}
export type TableState = {
  code: string; smallBlind: number; bigBlind: number; maxSeats: number; startingStack: number
  seats: (SeatState | null)[]; host: number | null; button: number
  handId: number; phase: Phase; deck: string[]; board: string[]
  turn: number | null; seq: number; currentBet: number; minRaise: number
  smallBlindSeat: number | null; bigBlindSeat: number | null; result: HandResult | null
}

const fail = (code: ErrorCode, message: string): Failure => ({ ok: false, error: { code, message } })
const isInt = (value: unknown, min: number): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= min
const running = (state: TableState) => state.phase === 'preflop' || state.phase === 'flop' || state.phase === 'turn' || state.phase === 'river'

export function createTable(options: TableOptions): TableState {
  const { smallBlind = DEFAULT_SMALL_BLIND, bigBlind = DEFAULT_BIG_BLIND, maxSeats = MAX_SEATS, startingStack = DEFAULT_STACK } = options
  if (!isInt(maxSeats, MIN_SEATS) || maxSeats > MAX_SEATS || !isInt(smallBlind, 1) || !isInt(bigBlind, smallBlind) || !isInt(startingStack, bigBlind)) {
    throw new RangeError('Invalid table options.')
  }
  return {
    code: options.code, smallBlind, bigBlind, maxSeats, startingStack,
    seats: Array.from({ length: maxSeats }, () => null), host: null, button: -1,
    handId: 0, phase: 'waiting', deck: [], board: [], turn: null, seq: 0, currentBet: 0, minRaise: bigBlind,
    smallBlindSeat: null, bigBlindSeat: null, result: null,
  }
}

// Seats that would be dealt into the next hand.
export const eligibleSeats = (state: TableState) =>
  state.seats.flatMap((seat, index) => (seat && !seat.sittingOut && !seat.leaving && seat.stack > 0 ? [index] : []))
export const canStartHand = (state: TableState) => !running(state) && eligibleSeats(state).length >= 2
const livePlayers = (state: TableState) => state.seats.flatMap((seat, index) => (seat?.inHand && !seat.folded ? [index] : []))
const actableCount = (state: TableState) => state.seats.filter(seat => seat?.inHand && !seat.folded && !seat.allIn).length

function fixHost(state: TableState) {
  if (state.host !== null && state.seats[state.host] && !state.seats[state.host]!.leaving) return
  const next = state.seats.findIndex(seat => seat && !seat.isBot && !seat.leaving)
  state.host = next < 0 ? null : next
}

export function addPlayer(state: TableState, player: PlayerOptions): AddOutcome {
  const seat = state.seats.findIndex(s => s === null)
  if (seat < 0) return fail('tableFull', 'The table is full.')
  if (typeof player.name !== 'string' || !player.name) return fail('invalidAmount', 'A player needs a name.')
  const next = structuredClone(state)
  next.seats[seat] = {
    name: player.name, isBot: !!player.isBot, connected: player.connected ?? true, sittingOut: false, leaving: false,
    stack: state.startingStack, bet: 0, committed: 0, inHand: false, folded: false, allIn: false, acted: false, faced: 0,
    cards: [], revealed: false, lastAction: null,
  }
  fixHost(next)
  return { ok: true, state: next, seat }
}

const seatOf = (state: TableState, seat: unknown) => (isInt(seat, 0) ? state.seats[seat] ?? null : null)

// Leaving mid-hand folds the seat (even out of turn); the seat is freed when the hand finishes.
export function removePlayer(state: TableState, seat: number): Outcome {
  const player = seatOf(state, seat)
  if (!player) return fail('noSuchSeat', 'There is nobody in that seat.')
  const next = structuredClone(state)
  const p = next.seats[seat]!
  if (running(next) && p.inHand) {
    p.leaving = true
    p.connected = false
    if (!p.folded) {
      p.folded = true
      p.lastAction = { kind: 'fold', amount: p.bet }
      const wasTurn = next.turn === seat
      if (wasTurn) next.turn = null
      advance(next, wasTurn ? seat + 1 : next.turn ?? seat + 1)
    }
  } else next.seats[seat] = null
  fixHost(next)
  return { ok: true, state: next }
}

function edit(state: TableState, seat: number, change: (player: SeatState) => void): Outcome {
  if (!seatOf(state, seat)) return fail('noSuchSeat', 'There is nobody in that seat.')
  const next = structuredClone(state)
  change(next.seats[seat]!)
  return { ok: true, state: next }
}
export const setSittingOut = (state: TableState, seat: number, value: boolean) => edit(state, seat, p => { p.sittingOut = value })
export const setConnected = (state: TableState, seat: number, value: boolean) => edit(state, seat, p => { p.connected = value })
export function setHost(state: TableState, seat: number): Outcome {
  const player = seatOf(state, seat)
  if (!player || player.isBot || player.leaving) return fail('noSuchSeat', 'That seat cannot host.')
  return { ok: true, state: { ...structuredClone(state), host: seat } }
}

export function rebuy(state: TableState, seat: number): Outcome {
  const player = seatOf(state, seat)
  if (!player) return fail('noSuchSeat', 'There is nobody in that seat.')
  if (player.stack !== 0 || player.leaving || (running(state) && player.inHand)) return fail('cannotRebuy', 'You can only rebuy with no chips, between hands.')
  return edit(state, seat, p => { p.stack = state.startingStack })
}

// Index of the first pool member after `from`, wrapping around.
const after = (pool: number[], from: number) => pool.find(index => index > from) ?? pool[0]

export function startHand(state: TableState, randomInt: RandomInt = defaultRandomInt): Outcome {
  if (running(state)) return fail('handInProgress', 'A hand is already in progress.')
  const pool = eligibleSeats(state)
  if (pool.length < 2) return fail('notEnoughPlayers', 'At least two players with chips are needed.')
  const s = structuredClone(state)
  const n = s.maxSeats
  s.button = after(pool, s.button)
  s.smallBlindSeat = pool.length === 2 ? s.button : after(pool, s.button)
  s.bigBlindSeat = after(pool, s.smallBlindSeat)
  s.handId++
  s.phase = 'preflop'
  s.board = []
  s.result = null
  s.deck = shuffle(createDeck(), randomInt)
  for (const seat of s.seats) {
    if (!seat) continue
    Object.assign(seat, { inHand: false, folded: false, allIn: false, acted: false, faced: 0, bet: 0, committed: 0, cards: [], revealed: false, lastAction: null })
  }
  const order = Array.from({ length: n }, (_, i) => (s.button + 1 + i) % n).filter(i => pool.includes(i))
  for (const i of order) s.seats[i]!.inHand = true
  for (let round = 0; round < 2; round++) for (const i of order) s.seats[i]!.cards.push(s.deck.pop()!)
  s.currentBet = s.bigBlind
  s.minRaise = s.bigBlind
  put(s, s.smallBlindSeat, s.smallBlind)
  s.seats[s.smallBlindSeat]!.lastAction = { kind: 'smallBlind', amount: s.seats[s.smallBlindSeat]!.bet }
  put(s, s.bigBlindSeat, s.bigBlind)
  s.seats[s.bigBlindSeat]!.lastAction = { kind: 'bigBlind', amount: s.seats[s.bigBlindSeat]!.bet }
  s.turn = null
  s.seq++
  advance(s, s.bigBlindSeat + 1)
  return { ok: true, state: s }
}

function put(s: TableState, seat: number, amount: number) {
  const p = s.seats[seat]!
  const paid = Math.min(amount, p.stack)
  p.stack -= paid
  p.bet += paid
  p.committed += paid
  if (p.stack === 0) p.allIn = true
}

// What a seat must match. With no other player able to act, a bet above the biggest live opponent bet could only
// be returned, so that is the most anyone is asked to call.
function betToMatch(s: TableState, index: number, othersCanAct: boolean) {
  if (othersCanAct) return s.currentBet
  let top = 0
  s.seats.forEach((o, i) => { if (i !== index && o?.inHand && !o.folded) top = Math.max(top, o.bet) })
  return Math.min(s.currentBet, top)
}

function needsAction(s: TableState, p: SeatState, index: number, actable: number) {
  return p.inHand && !p.folded && !p.allIn && (p.bet < betToMatch(s, index, actable >= 2) || (!p.acted && actable >= 2))
}

// Hand the turn to the next seat that must act (scanning from `from`, inclusive), closing betting rounds
// and running out the board as needed. Sets turn to null and finishes the hand when there is nobody left.
function advance(s: TableState, from: number) {
  for (;;) {
    if (livePlayers(s).length <= 1) return finish(s)
    const actable = actableCount(s)
    let next = -1
    for (let i = 0; i < s.maxSeats && next < 0; i++) {
      const index = (from + i) % s.maxSeats
      const p = s.seats[index]
      if (p && needsAction(s, p, index, actable)) next = index
    }
    if (next >= 0) {
      if (next !== s.turn) s.seq++
      s.turn = next
      return
    }
    if (s.phase === 'river') return finish(s)
    s.turn = null
    nextStreet(s)
    from = s.button + 1
  }
}

function nextStreet(s: TableState) {
  for (const p of s.seats) {
    if (!p) continue
    p.bet = 0
    p.acted = false
    p.faced = 0
    if (p.lastAction?.kind !== 'fold') p.lastAction = null
  }
  s.currentBet = 0
  s.minRaise = s.bigBlind
  s.deck.pop()
  const count = s.phase === 'preflop' ? 3 : 1
  for (let i = 0; i < count; i++) s.board.push(s.deck.pop()!)
  s.phase = s.phase === 'preflop' ? 'flop' : s.phase === 'flop' ? 'turn' : 'river'
}

// Main and side pots from total contributions. Folded chips stay in; slices nobody left can win merge into the previous pot.
function buildPots(s: TableState, contribution: (p: SeatState) => number) {
  const entries = s.seats.flatMap((p, index) => (p?.inHand && contribution(p) > 0 ? [{ index, amount: contribution(p), live: !p.folded }] : []))
  const levels = [...new Set(entries.map(e => e.amount))].sort((a, b) => a - b)
  const pots: { amount: number; eligible: number[] }[] = []
  let previous = 0
  let carry = 0
  for (const level of levels) {
    const amount = entries.reduce((sum, e) => sum + Math.max(0, Math.min(e.amount, level) - previous), 0) + carry
    const eligible = entries.filter(e => e.live && e.amount >= level).map(e => e.index)
    previous = level
    if (!eligible.length) {
      if (pots.length) pots[pots.length - 1].amount += amount
      else carry = amount
      continue
    }
    carry = 0
    const last = pots[pots.length - 1]
    if (last && last.eligible.length === eligible.length && last.eligible.every((v, i) => v === eligible[i])) last.amount += amount
    else pots.push({ amount, eligible })
  }
  // Only possible when everyone who contributed has folded: the remaining player takes the dead money.
  if (carry > 0) pots.push({ amount: carry, eligible: s.seats.flatMap((p, index) => (p?.inHand && !p.folded ? [index] : [])) })
  return pots
}

function finish(s: TableState) {
  const players = s.seats.flatMap((p, index) => (p?.inHand ? [index] : []))
  const alive = players.filter(i => !s.seats[i]!.folded)
  const byCommitted = [...players].sort((a, b) => s.seats[b]!.committed - s.seats[a]!.committed)
  let uncalled: HandResult['uncalled'] = null
  const top = byCommitted[0]
  if (top !== undefined && !s.seats[top]!.folded) {
    const excess = s.seats[top]!.committed - (s.seats[byCommitted[1]]?.committed ?? 0)
    if (excess > 0) {
      s.seats[top]!.committed -= excess
      s.seats[top]!.stack += excess
      uncalled = { seat: top, amount: excess }
    }
  }
  for (const p of s.seats) if (p) p.bet = 0
  const showdown = alive.length > 1
  const ranks = new Map<number, HandRank>()
  if (showdown) {
    while (s.board.length < 5) {
      s.deck.pop()
      for (let i = s.board.length === 0 ? 3 : 1; i > 0; i--) s.board.push(s.deck.pop()!)
    }
    for (const i of alive) {
      s.seats[i]!.revealed = true
      ranks.set(i, evaluateHand([...s.seats[i]!.cards, ...s.board]))
    }
  }
  const potResults: PotResult[] = []
  const tieOrder = (i: number) => (i - s.button - 1 + s.maxSeats) % s.maxSeats
  for (const pot of buildPots(s, p => p.committed)) {
    let winners = pot.eligible
    if (showdown) {
      const best = Math.max(...winners.map(i => ranks.get(i)!.score))
      winners = winners.filter(i => ranks.get(i)!.score === best)
    }
    winners = [...winners].sort((a, b) => tieOrder(a) - tieOrder(b))
    const share = Math.floor(pot.amount / winners.length)
    const odd = pot.amount - share * winners.length
    potResults.push({
      amount: pot.amount,
      winners: winners.map((i, k) => ({ seat: i, name: s.seats[i]!.name, amount: share + (k < odd ? 1 : 0), hand: showdown ? ranks.get(i)!.description : null })),
    })
  }
  for (const pot of potResults) for (const w of pot.winners) s.seats[w.seat]!.stack += w.amount
  s.result = {
    handId: s.handId, showdown, board: [...s.board], pots: potResults, uncalled,
    revealed: showdown ? alive.map(i => ({ seat: i, name: s.seats[i]!.name, cards: [...s.seats[i]!.cards], hand: ranks.get(i)!.description, best: [...ranks.get(i)!.best] })) : [],
  }
  for (const p of s.seats) if (p) p.committed = 0
  s.phase = 'complete'
  s.turn = null
  s.seq++
  s.currentBet = 0
  s.seats.forEach((p, i) => { if (p?.leaving) s.seats[i] = null })
  fixHost(s)
}

export function legalActions(state: TableState, seat: number): LegalView | null {
  const p = seatOf(state, seat)
  if (!p || !running(state) || state.turn !== seat) return null
  const maxRaiseTo = p.bet + p.stack
  const opponents = state.seats.some((o, i) => i !== seat && o?.inHand && !o.folded && !o.allIn)
  const toCall = Math.max(0, betToMatch(state, seat, opponents) - p.bet)
  const canRaise = opponents && maxRaiseTo > state.currentBet && (!p.acted || state.currentBet - p.faced >= state.minRaise)
  return {
    canCheck: toCall === 0, callAmount: Math.min(toCall, p.stack), canRaise,
    minRaiseTo: canRaise ? Math.min(state.currentBet + state.minRaise, maxRaiseTo) : 0, maxRaiseTo: canRaise ? maxRaiseTo : 0,
  }
}

// `guard` (handId + seq from the view the player acted on) rejects a late click that would land on a later turn.
export function act(state: TableState, seat: number, action: Action, guard?: ActionGuard): Outcome {
  if (!running(state)) return fail('noHandInProgress', 'No hand is in progress.')
  if (!seatOf(state, seat)) return fail('noSuchSeat', 'There is nobody in that seat.')
  if (guard && (guard.handId !== state.handId || guard.seq !== state.seq)) return fail('stale', 'That turn has already passed.')
  if (state.turn !== seat) return fail('notYourTurn', 'It is not your turn.')
  const legal = legalActions(state, seat)!
  if (typeof action !== 'object' || action === null) return fail('illegalAction', 'Unknown action.')
  let to = 0
  switch (action.type) {
    case 'fold': break
    case 'check': if (!legal.canCheck) return fail('illegalAction', 'You cannot check while facing a bet.'); break
    case 'call': if (legal.callAmount === 0) return fail('illegalAction', 'There is nothing to call.'); break
    case 'raise':
      to = action.to
      if (!isInt(to, 1)) return fail('invalidAmount', 'Enter a whole number of chips.')
      if (!legal.canRaise) return fail('raiseNotAllowed', 'You cannot raise now.')
      if (to > legal.maxRaiseTo) return fail('aboveMaximum', 'That is more than you have.')
      if (to < legal.minRaiseTo) return fail('belowMinimum', 'That is below the minimum raise.')
      break
    default: return fail('illegalAction', 'Unknown action.')
  }
  const s = structuredClone(state)
  const p = s.seats[seat]!
  if (action.type === 'fold') {
    p.folded = true
    p.lastAction = { kind: 'fold', amount: p.bet }
  } else if (action.type === 'check') p.lastAction = { kind: 'check', amount: p.bet }
  else if (action.type === 'call') {
    put(s, seat, legal.callAmount)
    p.lastAction = { kind: 'call', amount: p.bet }
  } else {
    const opening = s.currentBet === 0
    put(s, seat, to - p.bet)
    if (to - s.currentBet >= s.minRaise) s.minRaise = to - s.currentBet
    s.currentBet = to
    p.lastAction = { kind: opening ? 'bet' : 'raise', amount: p.bet }
  }
  p.acted = true
  p.faced = s.currentBet
  s.turn = null
  advance(s, seat + 1)
  return { ok: true, state: s }
}

// After a hand finishes (and until the next is dealt) anyone dealt in may turn their own hole cards face up.
export function showCards(state: TableState, seat: number, handId: number): Outcome {
  const p = seatOf(state, seat)
  if (!p) return fail('noSuchSeat', 'There is nobody in that seat.')
  if (state.phase !== 'complete') return fail('noHandInProgress', 'You can show your cards once the hand is over.')
  if (handId !== state.handId) return fail('stale', 'That hand is over.')
  if (!p.inHand || p.cards.length !== 2 || p.revealed) return fail('illegalAction', 'There is nothing to show.')
  const next = structuredClone(state)
  next.seats[seat]!.revealed = true
  return { ok: true, state: next }
}

// The default action when a turn timer expires.
export const timeoutAction = (state: TableState, seat: number): Action =>
  legalActions(state, seat)?.canCheck ? { type: 'check' } : { type: 'fold' }

// Builds the view by allowlisting fields. Hole cards appear only for the viewer's own seat or after a showdown.
export function viewFor(state: TableState, viewer: number | null, extras: ViewExtras = {}): TableView {
  const me = viewer !== null ? seatOf(state, viewer) : null
  const you = me ? viewer : null
  const seats: (SeatView | null)[] = state.seats.map((p, i) => p && {
    seat: i, name: p.name, isBot: p.isBot, isHost: state.host === i, connected: p.connected, sittingOut: p.sittingOut,
    stack: p.stack, bet: p.bet, folded: p.folded, allIn: p.allIn, inHand: p.inHand, isButton: state.button === i && state.handId > 0,
    blind: state.handId > 0 && p.inHand ? (state.bigBlindSeat === i ? 'bb' : state.smallBlindSeat === i ? 'sb' : null) : null,
    cardCount: p.inHand && (!p.folded || p.revealed) ? p.cards.length : 0,
    cards: p.revealed ? [...p.cards] : null,
    lastAction: p.lastAction ? { kind: p.lastAction.kind, amount: p.lastAction.amount } : null,
  })
  const swept = running(state) ? buildPots(state, p => p.committed - p.bet) : []
  const pots: PotView[] = swept.map(pot => ({ amount: pot.amount, seats: [...pot.eligible] }))
  const isHost = you !== null && state.host === you
  // Only the viewer's own two cards plus the board shown in this same view.
  const yourHand = me?.inHand && !me.folded && me.cards.length === 2
    ? (state.board.length >= 3 ? evaluateHand([...me.cards, ...state.board]).description : describeStartingHand(me.cards)) : null
  return {
    code: state.code, smallBlind: state.smallBlind, bigBlind: state.bigBlind, maxSeats: state.maxSeats,
    phase: state.phase, handId: state.handId, seq: state.seq, board: [...state.board],
    pots, potTotal: state.seats.reduce((sum, p) => sum + (p?.committed ?? 0), 0),
    seats, turn: state.turn, you, yourCards: me?.inHand ? [...me.cards] : [],
    legal: you !== null ? legalActions(state, you) : null,
    turnMsLeft: state.turn !== null ? extras.turnMsLeft ?? null : null, nextHandMs: running(state) ? null : extras.nextHandMs ?? null,
    result: state.result ? structuredClone(state.result) : null,
    turnMs: state.turn !== null ? extras.turnMs ?? null : null, startingStack: state.startingStack, yourHand,
    timeBanks: you !== null ? extras.timeBanks ?? 0 : 0, canTimeBank: you !== null && state.turn === you && !!extras.canTimeBank,
    canShow: !!me && state.phase === 'complete' && me.inHand && !me.revealed && me.cards.length === 2,
    isHost, canStart: isHost && (extras.startable ?? canStartHand(state)),
    canRebuy: !!me && me.stack === 0 && !me.leaving && !(running(state) && me.inHand),
  }
}
