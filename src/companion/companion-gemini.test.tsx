// @vitest-environment jsdom
import { StrictMode } from 'react'
import type { ReactNode } from 'react'
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { activeModel, companionConfig as config } from '../../companion.config'
import { Companion } from './Companion'
import { characters, preferenceKey, themeCharacters } from './dialogue'
import { useCompanion } from './useCompanion'
import type { CompanionProps } from './useCompanion'
// Read from the theme mapping, so these tests hold whichever characters the themes use.
const anime = characters[themeCharacters.anime].name

const initial: CompanionProps = { timer: null, now: 1_900_000_000_000, suppressed: false, resultOnly: false, result: null }
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } })
const fetcher = vi.fn<typeof fetch>()
const statusCalls = () => fetcher.mock.calls.filter(([url]) => String(url).endsWith('/status'))
const chatCalls = () => fetcher.mock.calls.filter(([url]) => String(url).endsWith('/chat'))
beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers()
  vi.setSystemTime(initial.now)
  Object.defineProperty(document, 'hidden', { configurable: true, value: false })
  fetcher.mockReset()
  fetcher.mockImplementation(async url => String(url).endsWith('/status') ? json({ model: activeModel }) : json({ text: 'Hello there.', model: activeModel }))
  vi.stubGlobal('fetch', fetcher)
})
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals() })
const settle = () => act(async () => { await vi.advanceTimersByTimeAsync(10) })

it('checks Gemini status by itself on mount and sends no chat or review from that', async () => {
  const hook = renderHook((props: CompanionProps) => useCompanion(props), { initialProps: initial })
  await settle()
  expect(statusCalls()).toHaveLength(1)
  expect(chatCalls()).toHaveLength(0)
  expect(hook.result.current.connection).toBe('ready')
})
it('waits while hidden, then connects once when the companion is restored', async () => {
  localStorage.setItem(preferenceKey, JSON.stringify({ character: 'rukai', hidden: true, minimized: true, muted: false }))
  const hook = renderHook((props: CompanionProps) => useCompanion(props), { initialProps: initial })
  await settle()
  expect(fetcher).not.toHaveBeenCalled()
  act(() => hook.result.current.changePreferences({ hidden: false }))
  await settle()
  expect(statusCalls()).toHaveLength(1)
  expect(hook.result.current.connection).toBe('ready')
})
it('waits while suppressed for private play, then connects once when available', async () => {
  const hook = renderHook((props: CompanionProps) => useCompanion(props), { initialProps: { ...initial, suppressed: true } })
  await settle()
  expect(fetcher).not.toHaveBeenCalled()
  hook.rerender({ ...initial, suppressed: false })
  await settle()
  expect(statusCalls()).toHaveLength(1)
  expect(chatCalls()).toHaveLength(0)
  expect(hook.result.current.connection).toBe('ready')
})
it('reconnects once after a transition cancels the check', async () => {
  let release!: (response: Response) => void
  fetcher.mockImplementationOnce(() => new Promise<Response>(resolve => { release = resolve }))
  const hook = renderHook((props: CompanionProps) => useCompanion(props), { initialProps: initial })
  await settle()
  expect(hook.result.current.connection).toBe('checking')
  hook.rerender({ ...initial, suppressed: true })
  await settle()
  hook.rerender({ ...initial, suppressed: false })
  await settle()
  expect(statusCalls()).toHaveLength(2)
  expect(hook.result.current.connection).toBe('ready')
  await act(async () => release(json({ model: activeModel })))
  expect(hook.result.current.connection).toBe('ready')
})
it('does not loop after an error; only Retry connection tries again', async () => {
  fetcher.mockResolvedValueOnce(json({ error: 'Gemini needs an API key.' }, 503))
  const hook = renderHook((props: CompanionProps) => useCompanion(props), { initialProps: initial })
  await settle()
  expect(hook.result.current.connection).toBe('error')
  await act(async () => { await vi.advanceTimersByTimeAsync(config.reviewIntervalMs * 3) })
  expect(statusCalls()).toHaveLength(1)
  await act(async () => { await hook.result.current.connect() })
  expect(statusCalls()).toHaveLength(2)
  expect(hook.result.current.connection).toBe('ready')
})
it('is not left stuck under StrictMode double effects', async () => {
  const wrapper = ({ children }: { children: ReactNode }) => <StrictMode>{children}</StrictMode>
  const hook = renderHook((props: CompanionProps) => useCompanion(props), { initialProps: initial, wrapper })
  await settle()
  expect(hook.result.current.connection).toBe('ready')
  expect(chatCalls()).toHaveLength(0)
})
it('shows connecting then connected, keeps the data notice, and focuses the message box', async () => {
  render(<Companion {...initial} />)
  fireEvent.click(screen.getByRole('button', { name: `Chat with ${anime}` }))
  expect(screen.getByText('Looking for Gojo...')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Connect to Gemini' })).toBeNull()
  await settle()
  expect(screen.getByText('Gojo is here.')).toBeTruthy()
  expect(screen.queryByRole('button', { name: /Connect|Try again/ })).toBeNull()
  const notice = screen.getByText(/Replies come from Google Gemini, which connects automatically/)
  for (const part of ['chat messages, recent public activity and countdown context are sent to Google', 'free tier', 'Do not enter work or private information', 'Mute automatic reactions or Hide companion stops automatic sending']) expect(notice.textContent).toContain(part)
  expect(screen.getByText(/Avoid private information/)).toBeTruthy()
  expect(chatCalls()).toHaveLength(0)
  fireEvent.click(screen.getByRole('button', { name: 'Close companion chat' }))
  fireEvent.click(screen.getByRole('button', { name: `Chat with ${anime}` }))
  expect(document.activeElement).toBe(screen.getByLabelText(new RegExp(`Message ${anime}`)))
})
it('keeps an automatic connection failure inside the panel, not floating over the page', async () => {
  fetcher.mockResolvedValueOnce(json({ error: 'Gemini needs an API key. Add GEMINI_API_KEY to .env or .env.local.' }, 503))
  render(<Companion {...initial} />)
  await settle()
  expect(screen.queryByRole('alert')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: `Chat with ${anime}` }))
  expect(screen.getByRole('alert').textContent).toBe('Gojo is away right now. Try again in a moment.')
  expect(document.body.textContent).not.toMatch(/GEMINI_API_KEY|\.env|API key/)
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Try again' })))
  expect(screen.getByText('Gojo is here.')).toBeTruthy()
  expect(screen.queryByRole('alert')).toBeNull()
})
it('still shows later errors after a successful connection as before', async () => {
  const hook = renderHook((props: CompanionProps) => useCompanion(props), { initialProps: initial })
  await settle()
  fetcher.mockResolvedValueOnce(json({ error: 'Gemini quota or rate limit reached.' }, 429))
  await act(async () => { await hook.result.current.send('Hi') })
  expect(hook.result.current.quietError).toBe(false)
  expect(hook.result.current.error).toBe('Gojo is away right now. Try again in a moment.')
})
it('shows typing, then the reply under the character, with no model names', async () => {
  render(<Companion {...initial} />)
  fireEvent.click(screen.getByRole('button', { name: `Chat with ${anime}` }))
  await settle()
  let release!: (response: Response) => void
  fetcher.mockImplementationOnce(() => new Promise<Response>(resolve => { release = resolve }))
  fireEvent.change(screen.getByLabelText(new RegExp(`Message ${anime}`)), { target: { value: 'Hi' } })
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Send message' })))
  expect(screen.getByText('Gojo is typing')).toBeTruthy()
  await act(async () => release(json({ text: 'Hello there.', model: activeModel })))
  expect(screen.queryByText('Gojo is typing')).toBeNull()
  expect(screen.getByRole('log').textContent).toContain(`${anime}Hello there.`)
})
it('rejects a bridge response naming a different model than the configured one', async () => {
  fetcher.mockResolvedValueOnce(json({ model: 'phi-4-mini-instruct-openvino-gpu:2' }))
  const hook = renderHook((props: CompanionProps) => useCompanion(props), { initialProps: initial })
  await settle()
  expect(hook.result.current.connection).toBe('error')
  expect(hook.result.current.error).toBe('Gojo is away right now. Try again in a moment.')
})
