// @vitest-environment jsdom
import { StrictMode } from 'react'
import type { ReactNode } from 'react'
import { act, cleanup, render, renderHook, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { activeModel, companionConfig as config } from '../../companion.config'
import App from '../App'
import { localDate, thoughtKey, useDailyThought } from './useDailyThought'

const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } })
const fetcher = vi.fn<typeof fetch>()
const day1 = new Date(2030, 0, 1, 12, 0, 0).getTime()
const reply = (date: string, text = `Thought for ${date}.`) => json({ text, model: activeModel, date })
beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers()
  vi.setSystemTime(day1)
  fetcher.mockReset()
  fetcher.mockImplementation(async url => reply(String(url).split('date=')[1]))
  vi.stubGlobal('fetch', fetcher)
})
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals() })
const settle = () => act(async () => { await vi.advanceTimersByTimeAsync(10) })

it('formats the local calendar date', () => {
  expect(localDate(new Date(2030, 0, 5, 23, 59).getTime())).toBe('2030-01-05')
})
it('fetches once for the date, caches it in storage, and stays stable across clock ticks', async () => {
  const hook = renderHook(({ now }) => useDailyThought(now, true), { initialProps: { now: day1 } })
  expect(hook.result.current).toBeNull()
  await settle()
  expect(hook.result.current).toBe('Thought for 2030-01-01.')
  expect(fetcher).toHaveBeenCalledOnce()
  expect(String(fetcher.mock.calls[0][0])).toBe('/api/companion/thought?date=2030-01-01')
  expect(JSON.parse(localStorage.getItem(thoughtKey)!)).toEqual({ date: '2030-01-01', text: 'Thought for 2030-01-01.' })
  for (let i = 1; i <= 40; i++) hook.rerender({ now: day1 + i * 250 })
  await settle()
  expect(fetcher).toHaveBeenCalledOnce()
})
it('uses today\'s cached thought immediately without fetching', async () => {
  localStorage.setItem(thoughtKey, JSON.stringify({ date: '2030-01-01', text: 'Already written.' }))
  const hook = renderHook(() => useDailyThought(day1, true))
  expect(hook.result.current).toBe('Already written.')
  await settle()
  expect(fetcher).not.toHaveBeenCalled()
})
it.each(['{not json', JSON.stringify({ date: '2030-01-01', text: 'x'.repeat(config.thoughtChars + 1) }), JSON.stringify({ date: '2029-12-31', text: 'Old.' }), JSON.stringify({ date: '2030-01-01', text: 42 }), 'null'])('ignores bad cached data %#', async raw => {
  localStorage.setItem(thoughtKey, raw)
  const hook = renderHook(() => useDailyThought(day1, true))
  expect(hook.result.current).toBeNull()
  await settle()
  expect(hook.result.current).toBe('Thought for 2030-01-01.')
})
it('still shows the thought when storage cannot be written or read', async () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full') })
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
  const hook = renderHook(() => useDailyThought(day1, true))
  await settle()
  expect(hook.result.current).toBe('Thought for 2030-01-01.')
  vi.restoreAllMocks()
})
it('falls back (null) on failure, retries only after the long delay, and never loops', async () => {
  fetcher.mockResolvedValueOnce(json({ error: 'Gemini quota' }, 429))
  const hook = renderHook(() => useDailyThought(day1, true))
  await settle()
  expect(hook.result.current).toBeNull()
  await act(async () => { await vi.advanceTimersByTimeAsync(config.thoughtRetryMs - 1000) })
  expect(fetcher).toHaveBeenCalledOnce()
  await act(async () => { await vi.advanceTimersByTimeAsync(2000) })
  expect(fetcher).toHaveBeenCalledTimes(2)
  expect(hook.result.current).toBe('Thought for 2030-01-01.')
  expect(localStorage.getItem(thoughtKey)).toContain('Thought for')
})
it.each([
  ['a different date', { text: 'Hi.', model: activeModel, date: '2030-01-02' }],
  ['a different model', { text: 'Hi.', model: 'other', date: '2030-01-01' }],
  ['too-long text', { text: 'x'.repeat(config.thoughtChars + 1), model: activeModel, date: '2030-01-01' }],
  ['blank text', { text: '  ', model: activeModel, date: '2030-01-01' }],
])('rejects a response with %s', async (_name, body) => {
  fetcher.mockResolvedValueOnce(json(body))
  const hook = renderHook(() => useDailyThought(day1, true))
  await settle()
  expect(hook.result.current).toBeNull()
  expect(localStorage.getItem(thoughtKey)).toBeNull()
})
it('fetches the new date when the local day rolls over', async () => {
  const hook = renderHook(({ now }) => useDailyThought(now, true), { initialProps: { now: day1 } })
  await settle()
  const day2 = new Date(2030, 0, 2, 0, 0, 5).getTime()
  hook.rerender({ now: day2 })
  expect(hook.result.current).toBeNull()
  await settle()
  expect(hook.result.current).toBe('Thought for 2030-01-02.')
  expect(fetcher).toHaveBeenCalledTimes(2)
})
it('makes no request while disabled, then fetches when enabled', async () => {
  const hook = renderHook(({ enabled }) => useDailyThought(day1, enabled), { initialProps: { enabled: false } })
  await settle()
  expect(fetcher).not.toHaveBeenCalled()
  hook.rerender({ enabled: true })
  await settle()
  expect(hook.result.current).toBe('Thought for 2030-01-01.')
})
it('is safe under StrictMode and aborts on unmount', async () => {
  const wrapper = ({ children }: { children: ReactNode }) => <StrictMode>{children}</StrictMode>
  const hook = renderHook(() => useDailyThought(day1, true), { wrapper })
  await settle()
  expect(hook.result.current).toBe('Thought for 2030-01-01.')
  localStorage.clear()
  let signal: AbortSignal | null | undefined
  fetcher.mockImplementationOnce((_url, init) => { signal = init?.signal; return new Promise<Response>(() => {}) })
  const second = renderHook(() => useDailyThought(day1, true))
  await settle()
  expect(signal?.aborted).toBe(false)
  second.unmount()
  expect(signal?.aborted).toBe(true)
})
it('labels AI text honestly and keeps the bundled thought as a labelled fallback', async () => {
  let failures = 1
  fetcher.mockImplementation(async url => {
    if (String(url).endsWith('/status')) return json({ model: activeModel })
    if (failures-- > 0) return json({ error: 'down' }, 503)
    return reply('2030-01-01', 'A fresh AI thought.')
  })
  render(<App />)
  await settle()
  expect(screen.getByText('From the built-in collection')).toBeTruthy()
  expect(document.querySelector('blockquote')!.textContent!.length).toBeGreaterThan(10)
  expect(screen.queryByRole('alert')).toBeNull()
  await act(async () => { await vi.advanceTimersByTimeAsync(config.thoughtRetryMs + 1000) })
  expect(screen.getByText('Written by Gemini')).toBeTruthy()
  expect(document.querySelector('blockquote')!.textContent).toBe('A fresh AI thought.')
})
