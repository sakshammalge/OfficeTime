// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { whodunitCategories } from '../whodunit-catalog'
import { OnlineGame } from './OnlineGame'
import type { HangmanView, RoomGame, RoomPlayer, RoomView } from './protocol'
import { FakeSocket, TOKEN, welcome } from '../poker/test-utils'

const onTurn = vi.fn()
const onRecord = vi.fn()
const onComplete = vi.fn()
const onBackToChoice = vi.fn()
beforeEach(() => {
  vi.useFakeTimers()
  sessionStorage.clear()
  localStorage.clear()
  FakeSocket.reset()
  vi.stubGlobal('WebSocket', FakeSocket)
  window.history.replaceState(null, '', '/')
})
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.clearAllMocks() })

const player = (seat: number, name: string, patch: Partial<RoomPlayer> = {}): RoomPlayer => ({ seat, name, connected: true, isHost: seat === 0, wins: 0, ...patch })
const settingsFor = { battleship: {}, hangman: { rounds: 3 }, whodunit: { category: 'bollywood' }, fourrow: {}, dots: { size: 'medium' } } as const
const room = (patch: Partial<RoomView> = {}): RoomView => ({
  code: 'ABC234', game: 'battleship', phase: 'lobby', match: 0, you: 0, isHost: true, canStart: false, players: [player(0, 'Ann')],
  settings: settingsFor[patch.game ?? 'battleship'], ready: [], board: null, result: null, ...patch,
})
const pair = [player(0, 'Ann'), player(1, 'Sam')]
const mount = (game: RoomGame = 'battleship') => render(<OnlineGame game={game} bests={{}} onRecord={onRecord} onActive={vi.fn()} onComplete={onComplete} onTurn={onTurn} onBackToChoice={onBackToChoice} />)
const open = () => act(async () => FakeSocket.last.open())
const say = (value: unknown) => act(() => FakeSocket.last.say(value))
const show = (patch: Partial<RoomView> = {}) => say({ type: 'state', room: room(patch) })
const button = (name: string | RegExp) => screen.getByRole('button', { name }) as HTMLButtonElement
const fill = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const pick = (group: string, option: string) => fireEvent.click(within(screen.getByRole('group', { name: group })).getByRole('button', { name: option }))
const sent = (type: string) => FakeSocket.last.messages().filter(message => message.type === type)
const seat = (game: RoomGame, code = 'ABC234') => sessionStorage.setItem(`office-sidequests:room:${game}`, JSON.stringify({ code, token: TOKEN }))
async function sit(patch: Partial<RoomView> = {}) {
  const game = patch.game ?? 'battleship'
  seat(game)
  const utils = mount(game)
  await open()
  await say(welcome())
  await show(patch)
  return utils
}

it('validates, then creates a room with the chosen settings and keeps the token in sessionStorage', async () => {
  mount('hangman')
  fireEvent.click(button('Create a room'))
  expect(screen.getByRole('alert').textContent).toContain('nickname')
  expect(FakeSocket.all).toHaveLength(0)
  fill('Your nickname', 'Ann')
  pick('Rounds', '5')
  fireEvent.click(button('Create a room'))
  expect(FakeSocket.last.url).toMatch(/\/api\/rooms$/)
  await open()
  expect(FakeSocket.last.messages()).toEqual([{ type: 'create', game: 'hangman', name: 'Ann', settings: { rounds: 5 } }])
  await say(welcome())
  await show({ game: 'hangman', settings: { rounds: 5 } })
  expect(sessionStorage.getItem('office-sidequests:room:hangman')).toContain(TOKEN)
  expect(JSON.stringify({ ...localStorage })).not.toContain(TOKEN)
  // The lobby shows the code to share and says what happens next.
  expect(screen.getByRole('heading', { name: /room ABC234$/ })).toBeTruthy()
  expect(screen.getByText('Waiting for a friend to join.', { selector: 'p:not(.or-sr *)' })).toBeTruthy()
})
it('sends an empty settings object for Battleship and offers a way back to the choice', async () => {
  mount()
  expect(screen.queryByLabelText('Rounds')).toBeNull()
  fireEvent.click(button(/Choose another way/))
  expect(onBackToChoice).toHaveBeenCalledOnce()
  fill('Your nickname', 'Ann')
  fireEvent.click(button('Create a room'))
  await open()
  expect(sent('create')).toEqual([{ type: 'create', game: 'battleship', name: 'Ann', settings: {} }])
})
it('prefills a shared link, joins, and drops the parameters once seated', async () => {
  window.history.replaceState(null, '', '/?room=abc234&game=battleship&x=1')
  mount()
  expect(screen.getByText(/You have been invited/)).toBeTruthy()
  expect(screen.getByText('ABC234')).toBeTruthy()
  expect(screen.queryByLabelText('Room code')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Create a room' })).toBeNull()
  fill('Your nickname', 'Sam')
  fireEvent.click(button('Join room'))
  await open()
  expect(sent('join')).toEqual([{ type: 'join', game: 'battleship', code: 'ABC234', name: 'Sam' }])
  await say(welcome('ABC234', 1))
  await show({ you: 1, isHost: false, players: pair })
  expect(window.location.search).toBe('?x=1')
})
it('shows a wrong code in the lobby and keeps what was typed', async () => {
  mount()
  fill('Your nickname', 'Sam')
  fill('Room code', 'zzz999')
  fireEvent.click(button('Join room'))
  await open()
  await say({ type: 'error', code: 'notFound', message: 'That room is not available.' })
  expect(screen.getByRole('alert').textContent).toBe('That room is not available.')
  expect((screen.getByLabelText('Room code') as HTMLInputElement).value).toBe('ZZZ999')
})
it.each([['hangman', 'Rounds', '5'], ['whodunit', 'Category', whodunitCategories.find(item => item.id === 'sitcoms')!.label]] as const)('keeps the chosen %s setting after a refused create', async (game, label, value) => {
  mount(game)
  fill('Your nickname', 'Ann')
  pick(label, value)
  fireEvent.click(button('Create a room'))
  await open()
  await say({ type: 'error', code: 'serverBusy', message: 'The server is full.' })
  expect(screen.getByRole('alert').textContent).toBe('The server is full.')
  expect(within(screen.getByRole('group', { name: label })).getByRole('button', { name: value }).getAttribute('aria-pressed')).toBe('true')
})
it('resumes a saved seat, and a link to another room offers both', async () => {
  seat('battleship')
  const first = mount()
  await open()
  expect(FakeSocket.last.messages()).toEqual([{ type: 'resume', code: 'ABC234', token: TOKEN }])
  first.unmount()
  window.history.replaceState(null, '', '/?room=XYZ789&game=battleship')
  FakeSocket.reset()
  mount()
  expect(FakeSocket.all).toHaveLength(0)
  expect(screen.getByText('XYZ789')).toBeTruthy()
  fireEvent.click(button('Return to room ABC234'))
  await open()
  expect(sent('resume')).toHaveLength(1)
})
it('reconnects with a banner, and says so when the room has ended', async () => {
  await sit({ players: pair })
  await act(async () => FakeSocket.last.drop(1006))
  expect(screen.getAllByText(/Reconnecting/).length).toBeGreaterThan(0)
  await act(async () => { await vi.advanceTimersByTimeAsync(2000) })
  await open()
  await say({ type: 'error', code: 'notFound', message: 'gone' })
  expect(screen.getByText('That room has ended, so your seat is gone.')).toBeTruthy()
  expect(sessionStorage.getItem('office-sidequests:room:battleship')).toBeNull()
})
it('announces the turn and wins without recording anything', async () => {
  await sit({ players: pair, phase: 'playing', match: 1, board: null })
  const board: HangmanView = {
    kind: 'hangman', stage: 'setting', seq: 1, turn: 1, turns: 2, setter: 0, setterName: 'Ann', mask: [], guesses: [], wrong: [], word: null,
    progress: [], scores: [], recap: [], nextMs: null,
  }
  cleanup()
  onTurn.mockClear()
  await sit({ game: 'hangman', players: pair, phase: 'playing', match: 1, board })
  expect(onTurn).toHaveBeenLastCalledWith(true)
  await show({ game: 'hangman', players: pair, phase: 'finished', match: 1, result: { winners: [{ seat: 0, name: 'Ann' }], reason: 'played', leaver: null } })
  expect(onTurn).toHaveBeenLastCalledWith(false)
  expect(onRecord).not.toHaveBeenCalled()
  expect(onComplete).not.toHaveBeenCalled()
})
it.each([
  [[{ seat: 0, name: 'Ann' }], 'played', null, 'You win!'],
  [[{ seat: 1, name: 'Sam' }], 'played', null, 'Sam wins this one'],
  [[{ seat: 0, name: 'Ann' }, { seat: 1, name: 'Sam' }], 'played', null, 'It\u2019s a tie!'],
  [[{ seat: 0, name: 'Ann' }], 'left', 'Sam', 'Sam left, so you win'],
] as const)('words the result %#', async (winners, reason, leaver, text) => {
  await sit({ players: pair, phase: 'finished', match: 1, result: { winners: [...winners], reason, leaver } })
  expect(within(screen.getByRole('region', { name: 'Match result' })).getByRole('heading').textContent).toBe(text)
})
it('asks for another match and then waits for the friend', async () => {
  const finished = { players: pair, phase: 'finished', match: 1, result: { winners: [{ seat: 1, name: 'Sam' }], reason: 'played', leaver: null } } as const
  await sit({ ...finished, players: pair, result: { ...finished.result, winners: [...finished.result.winners] } })
  fireEvent.click(button('Play again'))
  expect(sent('ready')).toEqual([{ type: 'ready' }])
  await show({ phase: 'finished', match: 1, players: pair, ready: [0], result: { winners: [], reason: 'played', leaver: null } })
  expect(button('Waiting for Sam').disabled).toBe(true)
})
it('lets only the host remove, start and change settings', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  await sit({ game: 'hangman', players: pair, canStart: true })
  fireEvent.click(button('Remove Sam'))
  expect(sent('remove')).toEqual([])
  confirm.mockReturnValue(true)
  fireEvent.click(button('Remove Sam'))
  expect(sent('remove')).toEqual([{ type: 'remove', seat: 1 }])
  await show({ game: 'hangman', players: pair, canStart: true })
  fireEvent.click(within(screen.getByRole('group', { name: 'Rounds' })).getByRole('button', { name: '2' }))
  expect(sent('settings')).toEqual([{ type: 'settings', settings: { rounds: 2 } }])
  await show({ game: 'hangman', players: pair, canStart: true })
  fireEvent.click(button('Start match'))
  expect(sent('start')).toEqual([{ type: 'start' }])
  await show({ game: 'hangman', players: pair, you: 1, isHost: false })
  expect(screen.queryByRole('button', { name: /Remove|Start match/ })).toBeNull()
  expect(screen.queryByLabelText('Rounds')).toBeNull()
  expect(screen.getByText('Waiting for Ann to start.')).toBeTruthy()
})
it('confirms before leaving a running match, then returns to the lobby', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  await sit({ players: pair, phase: 'playing', match: 1 })
  fireEvent.click(button('Leave room'))
  expect(sent('leave')).toEqual([])
  confirm.mockReturnValue(true)
  const socket = FakeSocket.last
  fireEvent.click(button('Leave room'))
  expect(socket.messages().at(-1)).toEqual({ type: 'leave' })
  expect(sessionStorage.getItem('office-sidequests:room:battleship')).toBeNull()
  expect(button('Create a room')).toBeTruthy()
})
it('copies the room link, with a selectable field when the clipboard is refused', async () => {
  await sit()
  const writeText = vi.fn(async () => {})
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
  await act(async () => fireEvent.click(button('Copy link')))
  expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/?room=ABC234&game=battleship`)
  expect(screen.getByText('Link copied.', { selector: 'p.room-copied' })).toBeTruthy()
  await act(async () => { await vi.advanceTimersByTimeAsync(4000) })
  expect(screen.queryByText('Link copied.', { selector: 'p.room-copied' })).toBeNull()
  window.history.replaceState(null, '', '/office/')
  cleanup()
  await sit()
  await act(async () => fireEvent.click(button('Copy link')))
  expect(writeText).toHaveBeenLastCalledWith(`${window.location.origin}/office/?room=ABC234&game=battleship`)
  window.history.replaceState(null, '', '/')
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: vi.fn(async () => { throw new Error('denied') }) } })
  await act(async () => fireEvent.click(button('Copy link')))
  expect((screen.getByLabelText('Room link') as HTMLInputElement).value).toContain('?room=ABC234&game=battleship')
})
