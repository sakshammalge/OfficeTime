// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from './App'
import { BASE_TITLE, initialState, STORAGE_KEY } from './lib/state'
import { localDate, thoughtKey } from './lib/useDailyThought'
import { activeModel, companionConfig } from '../companion.config'
import { characters, themeCharacters } from './companion/dialogue'
import type { PlayMoment } from './companion/dialogue'
// Read from the theme mapping, so these tests hold whichever characters the themes use.
const anime = characters[themeCharacters.anime].name
const heroes = characters[themeCharacters.heroes].name
const sitcom = characters[themeCharacters.office].name

vi.mock('../companion.config', async importOriginal => {
  // These suites exercise the manual-connect flow; Gemini's automatic connection is covered in companion-gemini.test.tsx.
  const original = await importOriginal<typeof import('../companion.config')>()
  return { ...original, companionConfig: { ...original.companionConfig, provider: 'local' as const }, activeModel: original.companionConfig.modelId, providerLabel: 'Local AI' }
})

vi.mock('./games/GamePanel', () => ({
  GamePanel: ({ game, finish, onBack, onRestart, onMode, onMoment }: {
    game: string; finish?: { parts: string[] }; onBack: () => void; onRestart?: () => void; onMode?: (mode: 'solo' | 'duo' | null) => void
    onMoment?: (moment: PlayMoment) => void
  }) => (<div>Playing {game}<output data-testid="bar-time">{finish?.parts.join(':')}</output><button onClick={onBack}>Back to arcade</button>
    <button onClick={() => onMode?.('duo')}>Play with a friend · pass &amp; play</button>
    <button onClick={() => onMode?.('solo')}>Play vs computer</button>
    <button onClick={() => { onRestart?.(); onMode?.(null) }}>Restart</button>
    {onMoment && <button onClick={() => onMoment({ game: 'tictactoe', event: 'win', board: 'XXXOO----' })}>Emit moment</button>}</div>),
}))

const nav = (name: string) => fireEvent.click(within(screen.getByRole('navigation', { name: 'Main navigation' })).getByRole('link', { name }))
const home = () => nav('Home')
function play(name: string) {
  if (!screen.queryByRole('heading', { name: 'The arcade' })) nav('Arcade')
  fireEvent.click(screen.getByRole('button', { name: `Play ${name}` }))
}
function pickTheme(name: string) {
  fireEvent.click(screen.getByRole('button', { name: /^Theme:/ }))
  fireEvent.click(screen.getByRole('menuitemradio', { name }))
}
const editFinish = () => fireEvent.click(screen.getByRole('button', { name: 'Edit finish time' }))

beforeEach(() => {
  window.history.replaceState(null, '', '/')
  sessionStorage.clear()
  localStorage.clear()
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2030, 0, 1, 16, 0, 0))
  // Today's thought is already cached, so these tests make no thought request; src/lib/useDailyThought.test.tsx covers fetching.
  localStorage.setItem(thoughtKey, JSON.stringify({ date: localDate(Date.now()), text: 'A cached thought.' }))
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('logs public controls for model review with chat closed and clears the feed across private play', async () => {
  const json = (value: unknown) => new Response(JSON.stringify(value), { headers: { 'Content-Type': 'application/json' } })
  const fetcher = vi.spyOn(globalThis, 'fetch').mockImplementation(async url => String(url).endsWith('/status') ?
    json({ model: activeModel }) : json({ reaction: null, model: activeModel }))
  localStorage.setItem('unrelated-private-note', 'NEVER SEND THIS')
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: `Chat with ${anime}` }))
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Connect locally' })))
  fireEvent.click(screen.getByRole('button', { name: 'Close companion chat' }))
  pickTheme('Heroes')
  play('2048')
  await act(async () => vi.advanceTimersByTimeAsync(companionConfig.reviewIntervalMs))
  const batches = () => fetcher.mock.calls.filter(([url]) => String(url).endsWith('/chat')).map(([, init]) => JSON.parse(String(init?.body)))
  expect(batches()[0]).toMatchObject({ kind: 'review', context: { game: '2048', theme: 'heroes' }, activities: expect.arrayContaining([
    { count: 1, event: { kind: 'interface', action: 'theme-changed' } },
    { count: 1, event: { kind: 'interface', action: 'game-opened' } },
  ]) })
  fireEvent.click(screen.getByRole('button', { name: 'Back to arcade' }))
  play('Hangman')
  fireEvent.click(screen.getByRole('button', { name: 'Play with a friend · pass & play' }))
  expect(screen.queryByRole('button', { name: /^Theme:/ })).toBeNull()
  await act(async () => vi.advanceTimersByTimeAsync(companionConfig.reviewIntervalMs))
  expect(batches()).toHaveLength(1)
  fireEvent.click(screen.getByRole('button', { name: 'Back to arcade' }))
  pickTheme('Anime')
  await act(async () => vi.advanceTimersByTimeAsync(companionConfig.reviewIntervalMs))
  expect(batches()[1].activities).toEqual([{ count: 1, event: { kind: 'interface', action: 'theme-changed' } }])
  expect(JSON.stringify(batches())).not.toContain('NEVER SEND THIS')
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('changes the desk companion when a theme button is clicked', () => {
  render(<App />)
  expect(screen.getByRole('button', { name: `Chat with ${anime}` })).toBeTruthy()
  pickTheme('Heroes')
  expect(screen.getByRole('button', { name: `Chat with ${heroes}` })).toBeTruthy()
  expect(screen.queryByRole('button', { name: `Chat with ${anime}` })).toBeNull()
  pickTheme('Sitcom')
  expect(screen.getByRole('button', { name: `Chat with ${sitcom}` })).toBeTruthy()
  pickTheme('Anime')
  expect(screen.getByRole('button', { name: `Chat with ${anime}` })).toBeTruthy()
})

it('completes at zero, persists completion, and does not replay the celebration on refresh', () => {
  const start = Date.now()
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...initialState, timer: { id: 'test', start, deadline: start + 2000, completed: false } }))
  const first = render(<App />)
  expect(screen.getByRole('timer').getAttribute('aria-label')).toContain('02 seconds')
  act(() => vi.advanceTimersByTime(2500))
  expect(screen.getByRole('timer').getAttribute('aria-label')).toBe('00 hours 00 minutes 00 seconds remaining')
  expect(screen.getByRole('status', { name: 'Site notice' }).textContent).toContain('countdown is complete')
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).timer.completed).toBe(true)
  nav('Arcade')
  expect(screen.getAllByRole('button', { name: /^Play / })).toHaveLength(16)
  first.unmount()
  window.history.replaceState(null, '', '/')
  render(<App />)
  expect(screen.getByRole('heading', { name: 'You made it, adventurer.' })).toBeTruthy()
  expect(document.querySelector('.celebrate')).toBeNull()
})

it('only replaces a deadline on explicit form submission and preserves it when playing', () => {
  const start = Date.now()
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...initialState, timer: { id: 'test', start, deadline: start + 3600000, completed: false } }))
  render(<App />)
  expect(screen.queryByLabelText('Full-day finish time')).toBeNull()
  editFinish()
  fireEvent.change(screen.getByLabelText('Full-day finish time'), { target: { value: '15:00' } })
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).timer.deadline).toBe(start + 3600000)
  fireEvent.click(screen.getByRole('button', { name: /Set new countdown/ }))
  const stored = JSON.parse(localStorage.getItem(STORAGE_KEY)!)
  expect(new Date(stored.timer.deadline).getDate()).toBe(2)
  expect(screen.getByRole('status', { name: 'Site notice' }).textContent).toContain('Tomorrow')
  play('Pixel Snake')
  expect(screen.getByText('Playing snake')).toBeTruthy()
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).timer.deadline).toBe(stored.timer.deadline)
})

it('hides the countdown only in Inner Clock while the deadline keeps running', () => {
  const start = Date.now()
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...initialState, timer: { id: 'test', start, deadline: start + 60000, completed: false } }))
  render(<App />)
  play('Inner Clock')
  expect(screen.queryByRole('timer')).toBeNull()
  expect(document.querySelector('.compact-timer')).toBeNull()
  expect(screen.queryByRole('button', { name: /Edit finish time/ })).toBeNull()
  expect(screen.queryByLabelText('Full-day finish time')).toBeNull()
  expect(screen.queryByRole('region', { name: 'Desk companion' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Show desk companion' })).toBeNull()
  act(() => vi.advanceTimersByTime(10000))
  fireEvent.click(screen.getByRole('button', { name: 'Back to arcade' }))
  expect(document.querySelector('.compact-timer')).not.toBeNull()
  play('Pixel Snake')
  expect(screen.getByTestId('bar-time').textContent).toBe('00:00:50')
  fireEvent.click(screen.getByRole('button', { name: 'Back to arcade' }))
  home()
  expect(screen.getByRole('timer').getAttribute('aria-label')).toBe('00 hours 00 minutes 50 seconds remaining')
  editFinish()
  expect(screen.getByLabelText('Full-day finish time')).toBeTruthy()
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).timer.deadline).toBe(start + 60000)
})

it('completes silently during Inner Clock without a late companion response or replayed timer cue', async () => {
  const start = Date.now()
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...initialState, sound: true, timer: { id: 'quiet', start, deadline: start + 2000, completed: false } }))
  const json = (value: unknown) => new Response(JSON.stringify(value), { headers: { 'Content-Type': 'application/json' } })
  let resolve!: (response: Response) => void
  const fetcher = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(json({ model: activeModel }))
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: `Chat with ${anime}` }))
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Connect locally' })))
  fetcher.mockImplementationOnce(() => new Promise<Response>(done => { resolve = done }))
  fireEvent.change(screen.getByLabelText(`Message ${anime}`), { target: { value: 'Will this arrive too late?' } })
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }))
  play('Inner Clock')
  await act(async () => {
    resolve(json({ text: 'LATE DIALOGUE', model: activeModel }))
    vi.advanceTimersByTime(2500)
  })
  expect(screen.queryByRole('region', { name: 'Desk companion' })).toBeNull()
  expect(screen.queryByText(/countdown is complete/)).toBeNull()
  expect(screen.queryByText('LATE DIALOGUE')).toBeNull()
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).timer.completed).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Back to arcade' }))
  expect(screen.queryByText('LATE DIALOGUE')).toBeNull()
  home()
  expect(document.querySelector('.celebrate')).toBeNull()
  expect(screen.getByRole('timer').getAttribute('aria-label')).toContain('00 seconds')
  expect(fetcher).toHaveBeenCalledTimes(2)
})

it('does not resume a delayed completion chime after entering and leaving Inner Clock', async () => {
  const start = Date.now()
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...initialState, timer: { id: 'sound-race', start, deadline: start + 2000, completed: false } }))
  let release!: () => void
  const resume = vi.fn().mockResolvedValueOnce(undefined).mockImplementationOnce(() => new Promise<void>(resolve => { release = resolve }))
  const createOscillator = vi.fn()
  vi.stubGlobal('AudioContext', class {
    state = 'running'
    resume = resume
    close = vi.fn().mockResolvedValue(undefined)
    createOscillator = createOscillator
  })
  render(<App />)
  editFinish()
  await act(async () => fireEvent.click(screen.getByRole('button', { name: /Sound off/ })))
  act(() => vi.advanceTimersByTime(2500))
  expect(resume).toHaveBeenCalledTimes(2)
  play('Inner Clock')
  fireEvent.click(screen.getByRole('button', { name: 'Back to arcade' }))
  await act(async () => release())
  expect(createOscillator).not.toHaveBeenCalled()
  expect(screen.queryByRole('status', { name: 'Site notice' })).toBeNull()
})

it('mirrors the countdown in the tab title and restores the plain title when hidden or cleared', () => {
  const start = Date.now()
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...initialState, timer: { id: 'title', start, deadline: start + 90 * 60000 + 30000, completed: false } }))
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  render(<App />)
  expect(document.title).toBe('1:31 left · Office Sidequests')
  play('Inner Clock')
  expect(document.title).toBe(BASE_TITLE)
  fireEvent.click(screen.getByRole('button', { name: 'Back to arcade' }))
  expect(document.title).toBe('1:31 left · Office Sidequests')
  home()
  editFinish()
  fireEvent.click(screen.getByRole('button', { name: 'Clear timer' }))
  expect(document.title).toBe(BASE_TITLE)
})

it('shows the finish message in the tab title after completion', () => {
  const start = Date.now()
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...initialState, timer: { id: 'title-done', start, deadline: start + 2000, completed: false } }))
  render(<App />)
  expect(document.title).toBe('0:01 left · Office Sidequests')
  act(() => vi.advanceTimersByTime(2500))
  expect(document.title).toBe('✓ Finish line reached · Office Sidequests')
})

it('persists theme choice with sound off by default', () => {
  render(<App />)
  pickTheme('Heroes')
  expect(document.documentElement.dataset.theme).toBe('heroes')
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).theme).toBe('heroes')
  expect(screen.getByRole('button', { name: /Sound off/ }).getAttribute('aria-pressed')).toBe('false')
})

it('makes storage write failures visible while leaving the app usable', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Quota exceeded') })
  render(<App />)
  expect(screen.getByRole('status', { name: 'Site notice' }).textContent).toContain('Changes cannot be saved')
  nav('Arcade')
  expect(screen.getAllByRole('button', { name: /^Play / })).toHaveLength(16)
})

it.each([['Hangman', 'hangman'], ['Battleship', 'battleship']])('opens %s without changing the saved countdown or existing records', (name, id) => {
  const start = Date.now()
  localStorage.setItem(STORAGE_KEY, JSON.stringify({
    ...initialState, bests: { snakeScore: 12 }, timer: { id: 'existing', start, deadline: start + 60000, completed: false },
  }))
  render(<App />)
  play(name)
  expect(screen.getByText(`Playing ${id}`)).toBeTruthy()
  expect(screen.queryByRole('region', { name: 'Desk companion' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Play with a friend · pass & play' }))
  expect(screen.queryByRole('region', { name: 'Desk companion' })).toBeNull()
  expect(screen.getByTestId('bar-time').textContent).toBe('00:01:00')
  act(() => vi.advanceTimersByTime(10000))
  fireEvent.click(screen.getByRole('button', { name: 'Back to arcade' }))
  home()
  expect(screen.getByRole('timer').getAttribute('aria-label')).toContain('50 seconds')
  const stored = JSON.parse(localStorage.getItem(STORAGE_KEY)!)
  expect(stored.bests).toEqual({ snakeScore: 12 })
  expect(stored.timer.deadline).toBe(start + 60000)
})

it('shows the companion only when playing the computer and re-privatizes on restart', () => {
  render(<App />)
  play('Battleship')
  expect(screen.queryByRole('region', { name: 'Desk companion' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Play vs computer' }))
  expect(screen.getByRole('region', { name: 'Desk companion' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Restart' }))
  expect(screen.queryByRole('region', { name: 'Desk companion' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Play vs computer' }))
  fireEvent.click(screen.getByRole('button', { name: 'Play with a friend · pass & play' }))
  expect(screen.queryByRole('region', { name: 'Desk companion' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Play vs computer' }))
  fireEvent.click(screen.getByRole('button', { name: 'Back to arcade' }))
  play('Hangman')
  expect(screen.queryByRole('region', { name: 'Desk companion' })).toBeNull()
})

it('labels the two-player cards with both modes and sends moments only from tictactoe', async () => {
  const json = (value: unknown) => new Response(JSON.stringify(value), { headers: { 'Content-Type': 'application/json' } })
  const fetcher = vi.spyOn(globalThis, 'fetch').mockImplementation(async url => String(url).endsWith('/status') ?
    json({ model: activeModel }) : json({ text: 'The computer says hi.', model: activeModel }))
  render(<App />)
  nav('Arcade')
  for (const [name, players] of [['Whodunit', '1 or 2 players'], ['Hangman', '2 to 8 players'], ['Battleship', '1 or 2 players']]) {
    expect(screen.getByRole('button', { name: `Play ${name}` }).textContent).toContain(players)
  }
  fireEvent.click(screen.getByRole('button', { name: `Chat with ${anime}` }))
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Connect locally' })))
  fireEvent.click(screen.getByRole('button', { name: 'Close companion chat' }))
  play('Hangman')
  expect(screen.queryByRole('button', { name: 'Emit moment' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Back to arcade' }))
  play('Tic-Tac-Tactics')
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Emit moment' })))
  const bodies = fetcher.mock.calls.filter(([url]) => String(url).endsWith('/chat')).map(([, init]) => JSON.parse(String(init?.body)))
  expect(bodies).toEqual([{ character: themeCharacters.anime, kind: 'commentary', moment: { game: 'tictactoe', event: 'win', board: 'XXXOO----' } }])
  expect(screen.getByText('The computer says hi.')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Dismiss companion reaction' })).toBeTruthy()
})

it('hides the companion and tells it nothing while poker is open, even after it was connected', async () => {
  const json = (value: unknown) => new Response(JSON.stringify(value), { headers: { 'Content-Type': 'application/json' } })
  const fetcher = vi.spyOn(globalThis, 'fetch').mockImplementation(async url => String(url).endsWith('/status') ?
    json({ model: activeModel }) : json({ reaction: null, model: activeModel }))
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: `Chat with ${anime}` }))
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Connect locally' })))
  fireEvent.click(screen.getByRole('button', { name: 'Close companion chat' }))
  play('Poker')
  expect(screen.getByText('Playing poker')).toBeTruthy()
  expect(screen.queryByRole('region', { name: 'Desk companion' })).toBeNull()
  expect(screen.queryByRole('button', { name: /^Theme:/ })).toBeNull()
  await act(async () => vi.advanceTimersByTimeAsync(companionConfig.reviewIntervalMs * 3))
  fireEvent.click(screen.getByRole('button', { name: 'Restart' }))
  expect(screen.queryByRole('region', { name: 'Desk companion' })).toBeNull()
  const sent = () => fetcher.mock.calls.filter(([url]) => String(url).endsWith('/chat')).map(([, init]) => String(init?.body))
  expect(sent()).toEqual([])
  fireEvent.click(screen.getByRole('button', { name: 'Back to arcade' }))
  expect(screen.getByRole('region', { name: 'Desk companion' })).toBeTruthy()
  await act(async () => vi.advanceTimersByTimeAsync(companionConfig.reviewIntervalMs))
  expect(sent().join('')).not.toMatch(/poker/i)
})

it('opens poker straight from a shared ?table= link, with the companion hidden and silent', () => {
  window.history.replaceState(null, '', '/?table=ABC234')
  const fetcher = vi.spyOn(globalThis, 'fetch')
  render(<App />)
  expect(screen.getByText('Playing poker')).toBeTruthy()
  expect(screen.queryByRole('region', { name: 'Desk companion' })).toBeNull()
  act(() => vi.advanceTimersByTime(companionConfig.reviewIntervalMs * 2))
  expect(fetcher.mock.calls.some(([url]) => String(url).includes('/api/companion/chat'))).toBe(false)
  window.history.replaceState(null, '', '/')
})

it('reopens poker after a refresh while a seat is saved for this tab', () => {
  sessionStorage.setItem('office-sidequests:poker:session', JSON.stringify({ code: 'ABC234', token: 'tok_0123456789abcdefghijkl' }))
  render(<App />)
  expect(screen.getByText('Playing poker')).toBeTruthy()
  expect(screen.queryByRole('region', { name: 'Desk companion' })).toBeNull()
  sessionStorage.clear()
})
