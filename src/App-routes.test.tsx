// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import App from './App'
import { FourRow, OnlineGame } from './games/lazy-games'
import { initialState, STORAGE_KEY } from './lib/state'
import { localDate, thoughtKey } from './lib/useDailyThought'
import { themeCharacters, characters } from './companion/dialogue'

vi.mock('../companion.config', async importOriginal => {
  const original = await importOriginal<typeof import('../companion.config')>()
  return { ...original, companionConfig: { ...original.companionConfig, provider: 'local' as const } }
})

const anime = characters[themeCharacters.anime].name
beforeAll(async () => { await FourRow.preload(); await OnlineGame.preload() })
beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  window.history.replaceState(null, '', '/')
  localStorage.setItem(thoughtKey, JSON.stringify({ date: localDate(Date.now()), text: 'A cached thought.' }))
})
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); window.history.replaceState(null, '', '/') })

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const nav = (name: string) => fireEvent.click(within(screen.getByRole('navigation', { name: 'Main navigation' })).getByRole('link', { name }))
const heading = () => screen.getByRole('heading', { level: 1 }).textContent
const travel = (go: () => void) => act(() => new Promise<void>(done => { window.addEventListener('popstate', () => done(), { once: true }); go() }))
const stored = () => JSON.parse(localStorage.getItem(STORAGE_KEY)!)

it('gives each page a hash address, and Back and Forward move between them', async () => {
  render(<App />)
  expect(heading()).toBe('Give your day a finish line.')
  nav('Arcade')
  expect(window.location.hash).toBe('#/arcade')
  expect(heading()).toBe('The arcade')
  nav('Play together')
  expect(window.location.hash).toBe('#/together')
  expect(heading()).toBe('Play together')
  await travel(() => window.history.back())
  expect(heading()).toBe('The arcade')
  await travel(() => window.history.forward())
  expect(heading()).toBe('Play together')
})

it('opens a game from its address, and an unknown address shows Home', () => {
  window.history.replaceState(null, '', '/#/play/fourrow')
  render(<App />)
  expect(screen.getByRole('region', { name: 'Four in a Row' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Start game' })).toBeTruthy()
  expect(screen.queryByRole('region', { name: 'Desk companion' })).toBeNull()
  cleanup()
  window.history.replaceState(null, '', '/#/play/nothing')
  render(<App />)
  expect(heading()).toBe('Give your day a finish line.')
})

it('asks before browser Back throws away a run, and stays when told to', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  render(<App />)
  nav('Arcade')
  click('Play Four in a Row')
  expect(window.location.hash).toBe('#/play/fourrow')
  click('Pass and play')
  click('Start game')
  click(/^Column 4,/)
  await travel(() => window.history.back())
  expect(confirm).toHaveBeenCalledOnce()
  expect(window.location.hash).toBe('#/play/fourrow')
  expect(screen.getByRole('button', { name: /^Column 4, 1 disc/ })).toBeTruthy()
  confirm.mockReturnValue(true)
  await travel(() => window.history.back())
  expect(confirm).toHaveBeenCalledTimes(2)
  expect(heading()).toBe('The arcade')
})

it('remembers the last three games and offers them on Home', () => {
  render(<App />)
  expect(screen.getByRole('heading', { name: 'Good places to start' })).toBeTruthy()
  nav('Arcade')
  for (const name of ['Pixel Snake', '2048', 'Inner Clock', 'Pixel Snake']) {
    click(`Play ${name}`)
    click('Back to arcade')
  }
  expect(stored().recent).toEqual(['snake', 'stopwatch', '2048'])
  nav('Home')
  const resume = screen.getByRole('region', { name: 'Pick up where you left off' })
  expect(within(resume).getAllByRole('button').map(button => button.getAttribute('aria-label'))).toEqual(['Play Pixel Snake', 'Play Inner Clock', 'Play 2048'])
})

it('keeps a saved state without recent games, and drops nonsense ones', () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...initialState, bests: { snakeScore: 4 }, recent: ['nothing', 7, 'dots', 'dots'] }))
  render(<App />)
  expect(stored()).toMatchObject({ bests: { snakeScore: 4 }, recent: ['dots'] })
})

it.each([['fourrow', 'Four in a Row', 'room=ABC234&game=fourrow'], ['poker', 'Poker', 'table=ABC234']])('finds a %s code typed on Home and opens its join screen', async (game, name, query) => {
  const fetcher = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ game })))
  render(<App />)
  fireEvent.change(screen.getByLabelText('Room code'), { target: { value: 'abc234' } })
  await act(async () => click('Join room'))
  expect(fetcher).toHaveBeenCalledWith('/api/lookup', expect.objectContaining({ method: 'POST', body: '{"code":"ABC234"}' }))
  expect(screen.getByRole('region', { name })).toBeTruthy()
  expect(window.location.search).toBe(`?${query}`)
  expect(window.location.hash).toBe(`#/play/${game}`)
  // Arriving with a code, the lobby shows it and asks only for a nickname.
  if (game === 'fourrow') {
    expect((await screen.findByText('ABC234')).closest('p')!.textContent).toBe('Room ABC234')
    expect(screen.getByLabelText('Your nickname')).toBeTruthy()
    expect(screen.queryByLabelText('Room code')).toBeNull()
  }
  click('Back to arcade')
  expect(window.location.search).toBe('')
})

it('says why a code did not work, without leaving the page', async () => {
  const fetcher = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 404 }))
  render(<App />)
  click('Join room')
  expect(screen.getByRole('alert').textContent).toBe('Enter the 6-character room code.')
  expect(fetcher).not.toHaveBeenCalled()
  fireEvent.change(screen.getByLabelText('Room code'), { target: { value: 'ABC234' } })
  await act(async () => click('Join room'))
  expect(screen.getByRole('alert').textContent).toBe('No room or table has that code.')
  expect(window.location.hash).toBe('')
})

it('stands the companion in the page slot, and nowhere while a private game is open', () => {
  render(<App />)
  const companion = () => screen.queryByRole('region', { name: 'Desk companion' })
  expect(companion()!.closest('.companion-slot')).toBeTruthy()
  nav('Arcade')
  expect(companion()!.closest('.companion-slot')).toBeTruthy()
  click('Play Four in a Row')
  expect(companion()).toBeNull()
  expect(screen.queryByRole('button', { name: `Chat with ${anime}` })).toBeNull()
  expect(document.querySelector('.companion-slot:not(:empty)')).toBeNull()
  click('Against the computer')
  click('Start game')
  expect(companion()!.closest('.stage .companion-slot')).toBeTruthy()
})

it('opens the chat from the tab bar', () => {
  render(<App />)
  fireEvent.click(within(screen.getByRole('navigation', { name: 'Sections' })).getByRole('button', { name: 'Chat' }))
  expect(screen.getByRole('dialog', { name: `${anime}'s desk chat` })).toBeTruthy()
})
