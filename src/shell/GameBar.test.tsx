// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { GamePanel } from '../games/GamePanel'
import { HowToPlay } from '../games/shared'
import { GameBar } from './GameBar'

afterEach(cleanup)
const finish = { parts: ['02', '14', '36'], hasTimer: true, completed: false }
const calls = { bests: {}, onRecord: vi.fn(), onBack: vi.fn() }

it('shows the countdown above a game, but never above Inner Clock', () => {
  render(<GamePanel game="snake" finish={finish} {...calls} />)
  expect(screen.getByRole('group', { name: '02 hours 14 minutes 36 seconds remaining' })).toBeTruthy()
  cleanup()
  render(<GamePanel game="stopwatch" finish={finish} {...calls} />)
  expect(screen.queryByRole('group', { name: /remaining$/ })).toBeNull()
  expect(document.querySelector('.compact-timer')).toBeNull()
})

it('moves the rules behind a Help button', () => {
  render(<GameBar name="Test game" onBack={vi.fn()}><HowToPlay><p>Line up four.</p></HowToPlay></GameBar>)
  const dialog = document.querySelector('dialog')!
  expect(dialog.hasAttribute('open')).toBe(false)
  expect(dialog.textContent).toContain('Line up four.')
  fireEvent.click(screen.getByRole('button', { name: 'How to play' }))
  expect(dialog.hasAttribute('open')).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Close help' }))
  expect(dialog.hasAttribute('open')).toBe(false)
})

it('keeps the plain disclosure when there is no bar', () => {
  render(<HowToPlay><p>Line up four.</p></HowToPlay>)
  expect(screen.getByText('How to play')).toBeTruthy()
  expect(document.querySelector('details')).toBeTruthy()
})
