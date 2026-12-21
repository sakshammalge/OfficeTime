import type { SeatView, TableView } from './protocol'

export const TOKEN = 'tok_0123456789abcdefghijkl'

export class FakeSocket {
  static all: FakeSocket[] = []
  readyState = 0
  sent: string[] = []
  closedWith: number | null = null
  onopen: (() => void) | null = null
  onmessage: ((event: { data: string }) => void) | null = null
  onclose: ((event: { code: number }) => void) | null = null
  onerror: (() => void) | null = null
  url: string
  constructor(url: string) { this.url = url; FakeSocket.all.push(this) }
  send(data: string) { this.sent.push(data) }
  close(code = 1000) { this.closedWith = code; this.readyState = 3 }
  open() { this.readyState = 1; this.onopen?.() }
  say(value: unknown) { this.onmessage?.({ data: typeof value === 'string' ? value : JSON.stringify(value) }) }
  drop(code = 1006) { this.readyState = 3; this.onclose?.({ code }) }
  messages() { return this.sent.map(text => JSON.parse(text) as Record<string, unknown>) }
  static get live() { return FakeSocket.all.filter(socket => socket.closedWith === null && socket.readyState !== 3) }
  static get last() { return FakeSocket.all[FakeSocket.all.length - 1] }
  static reset() { FakeSocket.all = [] }
}

export function seat(index: number, patch: Partial<SeatView> = {}): SeatView {
  return {
    seat: index, name: `Player ${index}`, isBot: false, isHost: index === 0, connected: true, sittingOut: false, stack: 2000, bet: 0, folded: false,
    allIn: false, inHand: true, isButton: false, blind: null, cardCount: 2, cards: null, lastAction: null, ...patch,
  }
}
export function view(patch: Partial<TableView> = {}): TableView {
  return {
    code: 'ABC234', smallBlind: 10, bigBlind: 20, maxSeats: 8, phase: 'preflop', handId: 1, seq: 3, board: [], pots: [], potTotal: 30,
    seats: [seat(0, { bet: 10, blind: 'sb', isButton: true }), seat(1, { bet: 20, blind: 'bb' }), null, null, null, null, null, null],
    turn: 0, you: 0, yourCards: ['As', 'Qs'], legal: { canCheck: false, callAmount: 10, canRaise: true, minRaiseTo: 40, maxRaiseTo: 2000 },
    turnMsLeft: 30_000, turnMs: 30_000, nextHandMs: null, startingStack: 2000, yourHand: 'High card, ace', timeBanks: 2, canTimeBank: true, canShow: false,
    result: null, isHost: true, canStart: false, canRebuy: false, ...patch,
  }
}
export const welcome = (code = 'ABC234', seat = 0, token = TOKEN) => ({ type: 'welcome', code, token, seat })
export const state = (table: TableView) => ({ type: 'state', table })
