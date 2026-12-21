// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Poker } from './Poker'
import type { HandResult, TableView } from './poker/protocol'
import { FakeSocket, TOKEN, seat, state, view, welcome } from './poker/test-utils'

const FINISH = { parts: ['02', '31', '09'], hasTimer: true, completed: false }
const onExit = vi.fn()
const onTurn = vi.fn()
const props = { bests: {}, onRecord: vi.fn(), onActive: vi.fn(), finish: FINISH, onExit, onTurn }
beforeEach(() => {
  vi.useFakeTimers()
  sessionStorage.clear()
  localStorage.clear()
  FakeSocket.reset()
  onExit.mockClear()
  onTurn.mockClear()
  vi.stubGlobal('WebSocket', FakeSocket)
  window.history.replaceState(null, '', '/')
})
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); document.documentElement.className = '' })
const advance = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })
const say = (value: unknown) => act(() => FakeSocket.last.say(value))
async function sit(table: TableView = view()) {
  sessionStorage.setItem('office-sidequests:poker:session', JSON.stringify({ code: 'ABC234', token: TOKEN }))
  const utils = render(<Poker {...props} />)
  await act(async () => FakeSocket.last.open())
  await say(welcome())
  await say(state(table))
  return utils
}
const sent = (type: string) => FakeSocket.last.messages().filter(message => message.type === type)
const button = (name: string | RegExp) => screen.getByRole('button', { name }) as HTMLButtonElement
const maybe = (name: string | RegExp) => screen.queryByRole('button', { name })
const live = () => document.querySelector('.pk-live')!.textContent
const board5 = ['Ts', '9s', '8s', '6s', '4s']
const result = (patch: Partial<HandResult> = {}): HandResult => ({
  handId: 1, showdown: true, board: board5, uncalled: null,
  pots: [{ amount: 4000, winners: [{ seat: 0, name: 'Ann', amount: 4000, hand: 'Flush, ace high' }] }],
  revealed: [{ seat: 0, name: 'Ann', cards: ['As', 'Qs'], hand: 'Flush, ace high', best: ['As', 'Qs', 'Ts', '9s', '8s'] }, { seat: 1, name: 'Bea', cards: ['2c', 'Ks'], hand: 'Flush, king high', best: ['Ks', 'Ts', '9s', '8s', '6s'] }], ...patch,
})
type Seat = ReturnType<typeof seat>
// You are Ann (seat 0). Seat 1 is Bea. It is Bea's turn unless a patch says otherwise.
const hand = (patch: Partial<TableView> = {}, bea: Partial<Seat> = {}, ann: Partial<Seat> = {}) => view({
  phase: 'flop', board: ['2c', '7d', 'Jh'], turn: 1, legal: null, potTotal: 60, seq: 5,
  seats: [seat(0, { name: 'Ann', ...ann }), seat(1, { name: 'Bea', ...bea }), null, null, null, null, null, null], ...patch,
})
const mine = (callAmount: number, extra: Partial<TableView> = {}): Partial<TableView> => ({
  turn: 0, legal: { canCheck: callAmount === 0, callAmount, canRaise: true, minRaiseTo: Math.max(40, callAmount * 2), maxRaiseTo: 2000 }, ...extra,
})

describe('table mode', () => {
  it('takes the whole screen: a labelled region outside the page, with the page locked behind it', async () => {
    await sit()
    const layer = screen.getByRole('region', { name: 'Poker table' })
    expect(layer.parentElement).toBe(document.body)
    expect(document.documentElement.classList.contains('pk-locked')).toBe(true)
    cleanup()
    expect(document.documentElement.classList.contains('pk-locked')).toBe(false)
  })
  it('makes the page behind inert while the table is open', async () => {
    const root = document.createElement('div')
    root.id = 'root'
    document.body.append(root)
    await sit()
    expect(root.hasAttribute('inert')).toBe(true)
    cleanup()
    expect(root.hasAttribute('inert')).toBe(false)
    root.remove()
  })
  it('shows the finish-time countdown from the site in the top bar', async () => {
    await sit()
    const clock = screen.getByLabelText('02 hours 31 minutes 09 seconds until your finish line')
    expect(clock.textContent).toContain('02:31:09')
  })
  it('goes back to the arcade without giving up the seat, and leaving asks first and tells the server', async () => {
    await sit()
    fireEvent.click(button(/Back to arcade/))
    expect(onExit).toHaveBeenCalledTimes(1)
    expect(sent('leave')).toHaveLength(0)
    expect(sessionStorage.getItem('office-sidequests:poker:session')).toContain('ABC234')
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    fireEvent.click(button(/Leave table/))
    expect(sent('leave')).toHaveLength(0)
    fireEvent.click(button(/Leave table/))
    expect(confirm).toHaveBeenCalledTimes(2)
    expect(sent('leave')).toHaveLength(1)
    expect(sessionStorage.getItem('office-sidequests:poker:session')).toBeNull()
  })
  it('never leaves the table on Escape: it only closes the reaction menu', async () => {
    await sit(hand())
    fireEvent.click(button('React'))
    expect(screen.getByRole('group', { name: 'Reactions' })).toBeTruthy()
    fireEvent.keyDown(screen.getByRole('region', { name: 'Poker table' }), { key: 'Escape' })
    expect(screen.queryByRole('group', { name: 'Reactions' })).toBeNull()
    fireEvent.keyDown(screen.getByRole('region', { name: 'Poker table' }), { key: 'Escape' })
    expect(screen.getByRole('region', { name: 'Poker table' })).toBeTruthy()
    expect(sent('leave')).toHaveLength(0)
  })
  it('reports your turn to the page so it can show it in the tab title', async () => {
    await sit(hand())
    expect(onTurn).toHaveBeenLastCalledWith(false)
    await say(state(hand(mine(20, { seq: 6 }))))
    expect(onTurn).toHaveBeenLastCalledWith(true)
    cleanup()
    expect(onTurn).toHaveBeenLastCalledWith(false)
  })
  it('lays the seats out around the table in true seat order with you in the first slot', async () => {
    await sit(view({ you: 2, isHost: false, seats: [seat(0, { name: 'A' }), seat(1, { name: 'B' }), seat(2, { name: 'C', isHost: false }), seat(3, { name: 'D' }), null, null, null, seat(7, { name: 'H' })] }))
    const names = Array.from(document.querySelectorAll('.pk-others .pk-name')).map(node => node.textContent)
    expect(names).toEqual(['D', 'H', 'A', 'B'])
    expect(document.querySelector('.pk-mine .pk-name')!.textContent).toBe('C (you)')
  })
  it('reads in order: status, board, your seat and actions, then the other players', async () => {
    await sit(hand())
    const order = ['.pk-live', '.pk-board', '.pk-me', '.pk-bar', '.pk-others'].map(selector => document.querySelector(selector)!)
    for (let i = 1; i < order.length; i++) expect(order[i - 1].compareDocumentPosition(order[i]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByRole('list', { name: 'Other players' })).toBeTruthy()
    expect(document.querySelectorAll('[aria-live]')).toHaveLength(1)
  })
})

describe('pre-actions', () => {
  const armed = (name: string | RegExp) => button(name).getAttribute('aria-pressed') === 'true'
  const actionsSent = () => FakeSocket.last.messages().filter(message => message.type === 'action')
  it('check/fold checks for you when it is free on your turn, once, with the current handId and seq', async () => {
    await sit(hand())
    fireEvent.click(button('Check/Fold'))
    expect(armed('Check/Fold')).toBe(true)
    await say(state(hand(mine(0, { seq: 6 }))))
    expect(actionsSent()).toEqual([{ type: 'action', handId: 1, seq: 6, action: 'check' }])
    await say(state(hand(mine(0, { seq: 6 }))))
    await advance(5000)
    expect(actionsSent()).toHaveLength(1)
  })
  it('check/fold folds when there is a bet to call on your turn', async () => {
    await sit(hand())
    fireEvent.click(button('Check/Fold'))
    await say(state(hand({ seq: 6 }, { bet: 100 })))
    expect(armed('Check/Fold')).toBe(true)
    await say(state(hand(mine(100, { seq: 7 }), { bet: 100 })))
    expect(actionsSent()).toEqual([{ type: 'action', handId: 1, seq: 7, action: 'fold' }])
  })
  it('check cancels when a bet appears, and then does nothing on your turn', async () => {
    await sit(hand())
    fireEvent.click(button('Check'))
    expect(armed('Check')).toBe(true)
    await say(state(hand({ seq: 6 }, { bet: 80 })))
    expect(maybe('Check')).toBeNull()
    expect(button('Call 80').getAttribute('aria-pressed')).toBe('false')
    await say(state(hand(mine(80, { seq: 7 }), { bet: 80 })))
    expect(actionsSent()).toHaveLength(0)
    expect(button('Call 80').disabled).toBe(false)
  })
  it('call N fires only for exactly N', async () => {
    await sit(hand({}, { bet: 100 }))
    fireEvent.click(button('Call 100'))
    expect(armed('Call 100')).toBe(true)
    await say(state(hand(mine(100, { seq: 6 }), { bet: 100 })))
    expect(actionsSent()).toEqual([{ type: 'action', handId: 1, seq: 6, action: 'call' }])
  })
  it('call N cancels when the amount changes, and never calls the new amount', async () => {
    await sit(hand({}, { bet: 100 }))
    fireEvent.click(button('Call 100'))
    await say(state(hand({ seq: 6 }, { bet: 300 })))
    expect(button('Call 300').getAttribute('aria-pressed')).toBe('false')
    await say(state(hand(mine(300, { seq: 7 }), { bet: 300 })))
    expect(actionsSent()).toHaveLength(0)
  })
  it('clears on a new street', async () => {
    await sit(hand())
    fireEvent.click(button('Check/Fold'))
    await say(state(hand({ phase: 'turn', board: ['2c', '7d', 'Jh', 'Ks'], seq: 8 })))
    expect(armed('Check/Fold')).toBe(false)
    await say(state(hand(mine(0, { phase: 'turn', board: ['2c', '7d', 'Jh', 'Ks'], seq: 9 }))))
    expect(actionsSent()).toHaveLength(0)
  })
  it('clears on a new hand', async () => {
    await sit(hand())
    fireEvent.click(button('Check/Fold'))
    await say(state(hand({ handId: 2, seq: 1, phase: 'preflop', board: [] })))
    expect(armed('Check/Fold')).toBe(false)
    await say(state(hand(mine(0, { handId: 2, seq: 2, phase: 'preflop', board: [] }))))
    expect(actionsSent()).toHaveLength(0)
  })
  it('clears on a reconnect', async () => {
    await sit(hand())
    fireEvent.click(button('Check/Fold'))
    act(() => FakeSocket.last.drop(1006))
    await advance(2000)
    await act(async () => FakeSocket.last.open())
    await say(welcome())
    await say(state(hand(mine(0, { seq: 9 }))))
    expect(actionsSent()).toHaveLength(0)
  })
  it('can be switched off again, and is not offered once you have folded or are all-in', async () => {
    await sit(hand())
    fireEvent.click(button('Check/Fold'))
    fireEvent.click(button('Check/Fold'))
    expect(armed('Check/Fold')).toBe(false)
    await say(state(hand({ seq: 6 }, {}, { folded: true })))
    expect(maybe('Check/Fold')).toBeNull()
    await say(state(hand({ seq: 7 }, {}, { allIn: true })))
    expect(maybe('Check/Fold')).toBeNull()
  })
  it('never raises, whatever is armed', async () => {
    await sit(hand())
    fireEvent.click(button('Check'))
    await say(state(hand(mine(0, { seq: 6 }))))
    expect(actionsSent().every(message => message.action !== 'raise')).toBe(true)
  })
  it('does not fire when the hand ends before your turn', async () => {
    await sit(hand())
    fireEvent.click(button('Check/Fold'))
    await say(state(hand({ phase: 'complete', seq: 9, board: board5, turn: null, legal: null, nextHandMs: 5000, result: result({ showdown: false, revealed: [] }) })))
    expect(actionsSent()).toHaveLength(0)
  })
})

describe('hand strength, extra time and showing cards', () => {
  it('shows your hand strength by your cards', async () => {
    await sit(hand({ yourHand: 'Pair of jacks', yourCards: ['Jc', 'Qh'] }))
    expect(screen.getByTitle('Pair of jacks')).toBeTruthy()
  })
  it('offers extra time on your turn with the number left, and sends the hand and seq', async () => {
    await sit(hand(mine(20, { timeBanks: 2 })))
    fireEvent.click(button(/Extra time \(2\)/))
    expect(sent('timeBank')).toEqual([{ type: 'timeBank', handId: 1, seq: 5 }])
  })
  it('hides extra time off turn and disables it when none can be used', async () => {
    await sit(hand())
    expect(maybe(/Extra time/)).toBeNull()
    await say(state(hand(mine(20, { timeBanks: 0, canTimeBank: false, seq: 6 }))))
    expect(button(/Extra time \(0\)/).disabled).toBe(true)
  })
  it('offers Show cards when the server allows it', async () => {
    await sit(hand({ phase: 'complete', turn: null, legal: null, canShow: true, result: result({ showdown: false, revealed: [] }), nextHandMs: 5000 }, {}, { folded: true }))
    fireEvent.click(button('Show cards'))
    expect(sent('show')).toEqual([{ type: 'show', handId: 1 }])
  })
})

describe('reactions', () => {
  it('sends a reaction without locking the other buttons, then waits two seconds', async () => {
    await sit(hand(mine(20)))
    fireEvent.click(button('React'))
    fireEvent.click(button('Nice hand'))
    expect(sent('react')).toEqual([{ type: 'react', id: 'niceHand' }])
    expect(button('Fold').disabled).toBe(false)
    fireEvent.click(button('React'))
    expect(button('Wow!').disabled).toBe(true)
    await advance(2100)
    expect(button('Wow!').disabled).toBe(false)
    fireEvent.click(button('Wow!'))
    expect(sent('react')).toHaveLength(2)
  })
  it('allows at most ten a minute', async () => {
    await sit(hand())
    for (let i = 0; i < 12; i++) {
      fireEvent.click(button('React'))
      fireEvent.click(button('Thanks'))
      await advance(2100)
    }
    expect(sent('react')).toHaveLength(10)
    await advance(60_000)
    if (sent('welcome').length === 0 && FakeSocket.last.messages().length === 0) { await act(async () => FakeSocket.last.open()); await say(welcome()); await say(state(hand())) }
    fireEvent.click(button('React'))
    fireEvent.click(button('Thanks'))
    expect(sent('react')).toHaveLength(1)
  })
  it('shows a bubble at the sender seat for a few seconds, and mute hides it', async () => {
    await sit(hand())
    await say({ type: 'reaction', seat: 1, id: 'wow' })
    const pod = screen.getByText('Bea').closest('li')!
    expect(within(pod).getByText('Wow!')).toBeTruthy()
    expect(live()).toContain('Bea: Wow!')
    await advance(3200)
    expect(within(pod).queryByText('Wow!')).toBeNull()
    fireEvent.click(button('Settings'))
    fireEvent.click(screen.getByLabelText(/Mute reactions/))
    fireEvent.click(button('Close'))
    await say({ type: 'reaction', seat: 1, id: 'laugh' })
    expect(screen.queryByText('Ha ha')).toBeNull()
  })
  it('ignores a rateLimited answer to a reaction without an error and without freeing another action', async () => {
    await sit(hand(mine(20)))
    fireEvent.click(button('Call 20'))
    expect(button('Fold').disabled).toBe(true)
    fireEvent.click(button('React'))
    fireEvent.click(button('Thanks'))
    await say({ type: 'error', code: 'rateLimited', message: 'Too fast.' })
    expect(screen.queryByRole('alert')).toBeNull()
    expect(button('Fold').disabled).toBe(true)
  })
  it('still shows a rateLimited error that does not follow a reaction', async () => {
    await sit(hand(mine(20)))
    await say({ type: 'error', code: 'rateLimited', message: 'Too fast.' })
    expect(screen.getByRole('alert').textContent).toContain('Too fast')
  })
})

describe('keyboard', () => {
  const press = (key: string, target: Element | Document = document) => fireEvent.keyDown(target, { key })
  it('C calls, F folds when there is a bet, T uses extra time', async () => {
    await sit(hand(mine(20)))
    press('c')
    expect(sent('action')).toEqual([{ type: 'action', handId: 1, seq: 5, action: 'call' }])
    await say(state(hand(mine(20, { seq: 6 }))))
    press('f')
    expect(sent('action').at(-1)).toEqual({ type: 'action', handId: 1, seq: 6, action: 'fold' })
    await say(state(hand(mine(20, { seq: 7 }))))
    press('T')
    expect(sent('timeBank')).toEqual([{ type: 'timeBank', handId: 1, seq: 7 }])
  })
  it('F does nothing when checking is free, and C checks', async () => {
    await sit(hand(mine(0)))
    press('f')
    expect(sent('action')).toHaveLength(0)
    press('c')
    expect(sent('action')).toEqual([{ type: 'action', handId: 1, seq: 5, action: 'check' }])
  })
  it('R focuses the raise amount and Enter confirms it, with a second Enter for all-in', async () => {
    await sit(hand(mine(20)))
    press('r')
    const input = screen.getByLabelText(/(Bet|Raise) to/) as HTMLInputElement
    expect(document.activeElement).toBe(input)
    fireEvent.change(input, { target: { value: '120' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(sent('action')).toEqual([{ type: 'action', handId: 1, seq: 5, action: 'raise', to: 120 }])
    await say(state(hand(mine(20, { seq: 6 }))))
    const second = screen.getByLabelText(/(Bet|Raise) to/) as HTMLInputElement
    fireEvent.change(second, { target: { value: '99999' } })
    fireEvent.keyDown(second, { key: 'Enter' })
    expect(sent('action')).toHaveLength(1)
    expect(button('Confirm all-in')).toBeTruthy()
    fireEvent.keyDown(second, { key: 'Enter' })
    expect(sent('action').at(-1)).toEqual({ type: 'action', handId: 1, seq: 6, action: 'raise', to: 2000 })
  })
  it('is ignored while typing, with a panel open, off turn, and with modifier keys', async () => {
    await sit(hand(mine(20)))
    press('f', screen.getByLabelText(/(Bet|Raise) to/))
    expect(sent('action')).toHaveLength(0)
    fireEvent.keyDown(document, { key: 'f', ctrlKey: true })
    expect(sent('action')).toHaveLength(0)
    fireEvent.click(button('Settings'))
    press('f')
    expect(sent('action')).toHaveLength(0)
    fireEvent.click(button('Close'))
    await say(state(hand({ seq: 6 })))
    press('f')
    press('c')
    expect(sent('action')).toHaveLength(0)
  })
  it('lists the shortcuts in Settings', async () => {
    await sit(hand())
    fireEvent.click(button('Settings'))
    const keys = screen.getByRole('dialog').textContent!
    for (const word of ['Fold', 'Check or call', 'raise amount', 'extra time']) expect(keys).toContain(word)
  })
})

describe('panels and settings', () => {
  it('opens as a modal dialog, closes with Escape, and returns focus to the button that opened it', async () => {
    await sit(hand())
    const opener = button('Settings')
    opener.focus()
    fireEvent.click(opener)
    const dialog = screen.getByRole('dialog')
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(document.querySelector('.pk-main')!.hasAttribute('inert')).toBe(true)
    fireEvent.keyDown(dialog, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(opener)
    expect(screen.getByRole('region', { name: 'Poker table' })).toBeTruthy()
  })
  it('remembers settings in localStorage and applies them', async () => {
    await sit(hand({ seats: [seat(0, { name: 'Ann', stack: 2000 }), seat(1, { name: 'Bea', stack: 2000 }), null, null, null, null, null, null] }))
    fireEvent.click(button('Settings'))
    fireEvent.click(screen.getByLabelText(/Four-colour deck/))
    fireEvent.click(screen.getByLabelText(/Show amounts in big blinds/))
    expect(JSON.parse(localStorage.getItem('office-sidequests:poker:prefs')!)).toMatchObject({ fourColor: true, bigBlinds: true, sound: false })
    fireEvent.click(button('Close'))
    expect(document.querySelector('.pk-layer')!.classList.contains('pk-fourcolor')).toBe(true)
    expect(document.querySelector('.pk-mine .pk-stack')!.textContent).toContain('100 BB')
    cleanup()
    FakeSocket.reset()
    await sit(hand())
    expect(document.querySelector('.pk-layer')!.classList.contains('pk-fourcolor')).toBe(true)
  })
  it('lists the hand rankings with examples', async () => {
    await sit(hand())
    fireEvent.click(button('Settings'))
    fireEvent.click(screen.getByRole('tab', { name: 'Hand rankings' }))
    expect(screen.getAllByRole('heading', { level: 3 }).map(node => node.textContent)).toEqual(['Straight flush', 'Four of a kind', 'Full house', 'Flush', 'Straight', 'Three of a kind', 'Two pair', 'Pair', 'High card'])
    expect(within(screen.getByRole('group', { name: 'Example of Flush' })).getAllByRole('img')).toHaveLength(5)
  })
  it('keeps the last twenty finished hands, newest first, in memory only', async () => {
    await sit(hand())
    for (let id = 1; id <= 22; id++) await say(state(hand({ phase: 'complete', handId: id, seq: id, turn: null, legal: null, nextHandMs: 5000, result: result({ handId: id }) })))
    fireEvent.click(button('Settings'))
    fireEvent.click(screen.getByRole('tab', { name: 'Recent hands' }))
    const items = within(screen.getByRole('tabpanel')).getAllByRole('heading', { level: 3 }).map(node => node.textContent)
    expect(items).toHaveLength(20)
    expect(items[0]).toContain('Hand 22')
    expect(items[19]).toContain('Hand 3')
    expect(JSON.stringify({ ...localStorage })).not.toContain('Flush')
    expect(JSON.stringify({ ...sessionStorage })).not.toContain('Flush')
  })
  it('says so when there are no recent hands yet', async () => {
    await sit(hand())
    fireEvent.click(button('Settings'))
    fireEvent.click(screen.getByRole('tab', { name: 'Recent hands' }))
    expect(screen.getByText(/Finished hands appear here/)).toBeTruthy()
  })
})

describe('sound', () => {
  class FakeAudio {
    static made = 0
    static tones = 0
    state = 'running'
    currentTime = 0
    sampleRate = 8000
    destination = {}
    constructor() { FakeAudio.made++ }
    resume() { return Promise.resolve() }
    close() { return Promise.resolve() }
    createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} } }
    createOscillator() { FakeAudio.tones++; return { frequency: {}, connect() {}, start() {}, stop() {}, type: 'sine' } }
    createBuffer() { return { getChannelData: () => new Float32Array(10) } }
    createBufferSource() { FakeAudio.tones++; return { connect() {}, start() {}, buffer: null } }
    createBiquadFilter() { return { frequency: {}, connect() {}, type: '' } }
  }
  beforeEach(() => { FakeAudio.made = 0; FakeAudio.tones = 0 })
  it('is off by default and creates no audio', async () => {
    vi.stubGlobal('AudioContext', FakeAudio)
    await sit(hand())
    await say(state(hand(mine(20, { seq: 6 }))))
    expect(FakeAudio.made).toBe(0)
  })
  it('plays a cue on your turn once switched on in Settings, and remembers the choice', async () => {
    vi.stubGlobal('AudioContext', FakeAudio)
    await sit(hand())
    fireEvent.click(button('Settings'))
    fireEvent.click(screen.getByLabelText(/Sound effects/))
    expect(JSON.parse(localStorage.getItem('office-sidequests:poker:prefs')!).sound).toBe(true)
    fireEvent.click(button('Close'))
    await say(state(hand(mine(20, { seq: 6 }))))
    expect(FakeAudio.tones).toBeGreaterThan(0)
  })
  it('never throws when audio is blocked', async () => {
    vi.stubGlobal('AudioContext', class { constructor() { throw new Error('blocked') } })
    localStorage.setItem('office-sidequests:poker:prefs', JSON.stringify({ sound: true }))
    await sit(hand())
    await say(state(hand(mine(20, { seq: 6 }))))
    expect(screen.getByRole('region', { name: 'Poker table' })).toBeTruthy()
  })
})

describe('central messages', () => {
  it('tells you when you are sitting out, with the one button that brings you back', async () => {
    await sit(hand({}, {}, { sittingOut: true, inHand: false }))
    expect(screen.getByText('You are sitting out.')).toBeTruthy()
    fireEvent.click(button('I’m back'))
    expect(sent('sitOut')).toEqual([{ type: 'sitOut', value: false }])
  })
  it('offers rebuy when you are out of chips', async () => {
    await sit(hand({ canRebuy: true, phase: 'waiting', turn: null }, {}, { stack: 0, inHand: false }))
    expect(screen.getByText('You are out of chips.')).toBeTruthy()
    fireEvent.click(button('Rebuy chips'))
    expect(sent('rebuy')).toHaveLength(1)
  })
  it('says the host is needed, or lets the host start and invite', async () => {
    await sit(view({ phase: 'waiting', turn: null, legal: null, yourCards: [], canStart: true, isHost: false, you: 1, seats: [seat(0), seat(1, { isHost: false }), null, null, null, null, null, null] }))
    expect(screen.getByText('Waiting for the host to start.')).toBeTruthy()
    cleanup()
    FakeSocket.reset()
    await sit(view({ phase: 'waiting', turn: null, legal: null, yourCards: [], canStart: false, seats: [seat(0), null, null, null, null, null, null, null] }))
    expect(screen.getByText('Waiting for players.')).toBeTruthy()
    expect(button('Copy invite')).toBeTruthy()
    expect(maybe('Start game')).toBeNull()
  })
  it('tells a player who joined mid-hand they will be dealt in next hand', async () => {
    await sit(hand({ yourCards: [] }, {}, { inHand: false, cardCount: 0 }))
    expect(screen.getByText('You will be dealt in next hand.')).toBeTruthy()
  })
})

describe('creating a table with options', () => {
  it('sends the chosen turn time and starting chips', async () => {
    render(<Poker {...props} />)
    fireEvent.change(screen.getByLabelText('Your nickname'), { target: { value: 'Ann' } })
    fireEvent.change(screen.getByLabelText('Turn time'), { target: { value: '15' } })
    fireEvent.change(screen.getByLabelText('Starting chips'), { target: { value: '5000' } })
    fireEvent.click(button('Create table'))
    await act(async () => FakeSocket.last.open())
    expect(FakeSocket.last.messages()).toEqual([{ type: 'create', name: 'Ann', options: { turnSeconds: 15, stack: 5000 } }])
  })
})

describe('an all-in run-out holds back everything that reveals the result', () => {
  const allIn = (stacks: [number, number]) => [seat(0, { name: 'Ann', stack: stacks[0], allIn: true, bet: stacks[0] === 0 ? 2000 : 0 }), seat(1, { name: 'Bea', stack: stacks[1], allIn: true, bet: stacks[1] === 0 ? 2000 : 0 }), null, null, null, null, null, null]
  it('keeps hand label, Show cards, highlights, result, recent hands and the live region back until the board is dealt', async () => {
    await sit(view({ phase: 'preflop', board: [], potTotal: 4000, seq: 5, turn: null, legal: null, yourHand: null, seats: allIn([0, 0]) }))
    const finalSeats = allIn([4000, 0]).map(item => item && { ...item, cards: item.seat === 0 ? null : ['2c', 'Ks'] })
    await say(state(view({ phase: 'complete', seq: 6, board: board5, turn: null, legal: null, potTotal: 0, nextHandMs: 9000, yourHand: 'Flush, ace high', canShow: true, result: result(), seats: finalSeats })))
    expect(screen.queryByTitle('Flush, ace high')).toBeNull()
    expect(maybe('Show cards')).toBeNull()
    expect(document.querySelectorAll('.pk-best, .pk-dim')).toHaveLength(0)
    expect(document.querySelector('.pk-winner')).toBeNull()
    expect(screen.queryByRole('region', { name: 'Hand result' })).toBeNull()
    expect(live()).toBe('')
    fireEvent.click(button('Settings'))
    fireEvent.click(screen.getByRole('tab', { name: 'Recent hands' }))
    expect(screen.getByText(/Finished hands appear here/)).toBeTruthy()
    fireEvent.click(button('Close'))
    for (let i = 0; i < 4; i++) await advance(1200)
    expect(screen.getByTitle('Flush, ace high')).toBeTruthy()
    expect(button('Show cards')).toBeTruthy()
    expect(document.querySelectorAll('.pk-best').length).toBeGreaterThan(0)
    expect(document.querySelectorAll('.pk-dim').length).toBeGreaterThan(0)
    expect(document.querySelector('.pk-winner')).not.toBeNull()
    expect(live()).toContain('Ann wins')
  })
  it('plays no win cue until the board is dealt', async () => {
    let tones = 0
    vi.stubGlobal('AudioContext', class {
      state = 'running'; currentTime = 0; sampleRate = 8000; destination = {}
      resume() { return Promise.resolve() }
      close() { return Promise.resolve() }
      createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} } }
      createOscillator() { tones++; return { frequency: { value: 0 }, connect() {}, start() {}, stop() {}, type: 'sine' } }
      createBuffer() { return { getChannelData: () => new Float32Array(10) } }
      createBufferSource() { return { connect() {}, start() {} } }
      createBiquadFilter() { return { frequency: {}, connect() {}, type: '' } }
    })
    localStorage.setItem('office-sidequests:poker:prefs', JSON.stringify({ sound: true }))
    await sit(view({ phase: 'preflop', board: [], potTotal: 4000, seq: 5, turn: null, legal: null, seats: allIn([0, 0]) }))
    tones = 0
    await say(state(view({ phase: 'complete', seq: 6, board: board5, turn: null, legal: null, potTotal: 0, nextHandMs: 9000, result: result(), seats: allIn([4000, 0]) })))
    for (let i = 0; i < 3; i++) await advance(1200)
    expect(tones).toBe(0)
    await advance(1200)
    expect(tones).toBe(3)
  })
})
