// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import { GamePanel } from './GamePanel'
import { Bollywood, OnlineGame } from './lazy-games'

beforeAll(async () => { await Promise.all([OnlineGame.preload(), Bollywood.preload()]) })
const online = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Online with friends' }))
  fireEvent.click(screen.getByRole('button', { name: 'Start game' }))
}
afterEach(() => { cleanup(); vi.restoreAllMocks(); sessionStorage.clear() })
const props = () => ({ bests: {}, onRecord: vi.fn(), onBack: vi.fn(), onResult: vi.fn(), onActivity: vi.fn(), onMode: vi.fn() })

it.each(['hangman', 'battleship', 'bollywood'] as const)('offers online play for %s, without Restart, and leaves without a warning', game => {
  const calls = props()
  const confirm = vi.spyOn(window, 'confirm')
  render(<GamePanel game={game} {...calls} />)
  online()
  expect(calls.onMode).toHaveBeenLastCalledWith('online')
  expect(screen.getByRole('button', { name: 'Create a room' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: /Restart/ })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: /Choose another way/ }))
  expect(calls.onMode).toHaveBeenLastCalledWith(null)
  expect(screen.getByRole('button', { name: 'Against the computer' })).toBeTruthy()
  online()
  fireEvent.click(screen.getByRole('button', { name: /Back to arcade/ }))
  expect(calls.onBack).toHaveBeenCalledOnce()
  expect(confirm).not.toHaveBeenCalled()
  expect(calls.onResult).not.toHaveBeenCalled()
  expect(calls.onActivity).not.toHaveBeenCalled()
  expect(calls.onRecord).not.toHaveBeenCalled()
})
it('starts in online mode when asked, and ignores that for other games', () => {
  render(<GamePanel game="battleship" initialMode="online" {...props()} />)
  expect(screen.getByRole('button', { name: 'Create a room' })).toBeTruthy()
  cleanup()
  render(<GamePanel game="memory" initialMode="online" {...props()} />)
  expect(screen.queryByRole('button', { name: 'Create a room' })).toBeNull()
})
