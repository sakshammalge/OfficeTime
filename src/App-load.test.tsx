// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import App from './App'
import { STORAGE_KEY } from './lib/state'

// A theme whose chunk never arrives.
vi.mock('./themes/kit', async importOriginal => {
  const original = await importOriginal<typeof import('./themes/kit')>()
  return { ...original, getKit: (theme: 'anime' | 'heroes' | 'office') => theme === 'heroes' ? undefined : original.getKit(theme), loadKit: () => Promise.reject(new Error('chunk')) }
})

afterEach(() => { cleanup(); localStorage.clear() })

it('keeps the old theme and says so when a theme cannot be loaded', async () => {
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: /theme/i }))
  await act(async () => { fireEvent.click(screen.getByRole('menuitemradio', { name: /Heroes/ })) })
  expect(screen.getByText('That theme could not be loaded. Check your connection and try again.')).toBeTruthy()
  expect(document.documentElement.dataset.theme).toBe('anime')
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).theme).toBe('anime')
})
