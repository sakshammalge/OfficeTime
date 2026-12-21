// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from './App'
import { writeSession } from './games/online/session'
import { writeSession as writePokerSession } from './games/poker/session'

vi.mock('./games/GamePanel', () => ({
  GamePanel: ({ game, initialMode, onBack, onTurn }: { game: string; initialMode?: string; onBack: () => void; onTurn?: (value: boolean) => void }) =>
    <div>Playing {game} {initialMode ?? 'choice'}<button onClick={onBack}>Back to arcade</button><button onClick={() => onTurn?.(true)}>My turn</button></div>,
}))

const TOKEN = 'tok_0123456789abcdefghijkl'
const save = (key: string) => sessionStorage.setItem(`office-sidequests:${key}`, JSON.stringify({ code: 'ABC234', token: TOKEN }))
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); window.history.replaceState(null, '', '/') })
afterEach(() => { cleanup(); vi.restoreAllMocks(); window.history.replaceState(null, '', '/') })

it('opens a shared room link online, privately, and only on load', () => {
  window.history.replaceState(null, '', '/?room=ABC234&game=whodunit')
  render(<App />)
  expect(screen.getByText('Playing bollywood online')).toBeTruthy()
  expect(screen.getByText('Online rooms use this site\u2019s server')).toBeTruthy()
  expect(screen.queryByRole('region', { name: 'Desk companion' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Back to arcade' }))
  fireEvent.click(screen.getByRole('button', { name: 'Play Whodunit' }))
  expect(screen.getByText('Playing bollywood choice')).toBeTruthy()
  expect(screen.getByText('Local-only storage')).toBeTruthy()
})
it('reopens a saved room after a refresh, and names the game in the tab when hidden', () => {
  save('room:hangman')
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  render(<App />)
  expect(screen.getByText('Playing hangman online')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'My turn' }))
  expect(document.title).toBe('Your turn · Hangman · Office Sidequests')
  hidden.mockRestore()
})
it('prefers an explicit room link to a saved poker seat, and a poker seat to a saved room', () => {
  save('poker:session')
  save('room:battleship')
  render(<App />)
  expect(screen.getByText('Playing poker choice')).toBeTruthy()
  cleanup()
  window.history.replaceState(null, '', '/?room=ABC234&game=battleship')
  render(<App />)
  expect(screen.getByText('Playing battleship online')).toBeTruthy()
})
it('reopens whichever seat was used most recently', () => {
  const seat = { code: 'ABC234', token: TOKEN }
  const reopens = (text: string) => { render(<App />); expect(screen.getByText(text)).toBeTruthy(); cleanup() }
  writePokerSession(seat)
  writeSession('battleship', seat)
  writeSession('whodunit', seat)
  reopens('Playing bollywood online')
  writeSession('battleship', seat)
  reopens('Playing battleship online')
  writePokerSession(seat)
  reopens('Playing poker choice')
  writeSession('hangman', seat)
  writeSession('hangman', null)
  reopens('Playing poker choice')
})
