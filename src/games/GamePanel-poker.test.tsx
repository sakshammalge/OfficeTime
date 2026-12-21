// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { GamePanel } from './GamePanel'

afterEach(() => { cleanup(); vi.restoreAllMocks() })
const panel = () => <GamePanel game="poker" bests={{}} onRecord={vi.fn()} onBack={vi.fn()} />

it('loads poker on demand with a loading state, and has no Restart button for it', async () => {
  render(panel())
  expect(screen.getByText(/Loading/)).toBeTruthy()
  expect(await screen.findByText(/Play chips only\. No real money/)).toBeTruthy()
  expect(screen.queryByRole('button', { name: /Restart/ })).toBeNull()
  expect(screen.getByRole('button', { name: /Back to arcade/ })).toBeTruthy()
})
it('still offers Restart for other games', () => {
  render(<GamePanel game="memory" bests={{}} onRecord={vi.fn()} onBack={vi.fn()} />)
  expect(screen.getByRole('button', { name: /Restart/ })).toBeTruthy()
})
