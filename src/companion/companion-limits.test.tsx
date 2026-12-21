// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { activeModel, companionConfig as config } from '../../companion.config'
import { createActivityFeed } from './activity'
import { useCompanion } from './useCompanion'
import type { CompanionProps } from './useCompanion'

vi.mock('../../companion.config', async importOriginal => {
  const original = await importOriginal<typeof import('../../companion.config')>()
  return { ...original, companionConfig: { ...original.companionConfig, provider: 'local' as const }, activeModel: original.companionConfig.modelId, providerLabel: 'Local AI' }
})
const initial: CompanionProps = { timer: null, now: 1_900_000_000_000, suppressed: false, resultOnly: false, result: null }
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } })
const limit = () => json({ error: 'The companion is resting until tomorrow.', code: 'daily_limit' }, 429)
const fetcher = vi.fn<typeof fetch>()
const chats = () => fetcher.mock.calls.filter(([url]) => String(url).endsWith('/chat')).map(([, init]) => JSON.parse(String(init?.body)))
beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers()
  vi.setSystemTime(initial.now)
  Object.defineProperty(document, 'hidden', { configurable: true, value: false })
  fetcher.mockReset()
  fetcher.mockImplementation(async url => String(url).endsWith('/status') ? json({ model: activeModel }) : json({ reaction: null, model: activeModel }))
  vi.stubGlobal('fetch', fetcher)
})
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals() })
async function ready() {
  const activity = createActivityFeed()
  const first: CompanionProps = { ...initial, activity }
  const hook = renderHook((props: CompanionProps) => useCompanion(props), { initialProps: first })
  await act(async () => { await hook.result.current.connect() })
  return { hook, activity }
}
const move = (activity: ReturnType<typeof createActivityFeed>) => activity.record({ kind: 'game', game: '2048', action: 'move', metrics: { score: 4, highestTile: 4 } })
const advance = (ms: number) => act(async () => vi.advanceTimersByTimeAsync(ms))

it('stops automatic reviews quietly on daily_limit, staying connected, until the UTC day changes', async () => {
  const { hook, activity } = await ready()
  fetcher.mockResolvedValueOnce(limit())
  move(activity)
  await advance(config.reviewIntervalMs)
  expect(chats()).toHaveLength(1)
  expect(hook.result.current.error).toBe('')
  expect(hook.result.current.connection).toBe('ready')
  for (let round = 0; round < 3; round++) { move(activity); await advance(config.reviewIntervalMs) }
  expect(chats()).toHaveLength(1)
  const midnight = (Math.floor(initial.now / 86_400_000) + 1) * 86_400_000
  await advance(midnight - Date.now())
  move(activity)
  await advance(config.reviewIntervalMs)
  expect(chats()).toHaveLength(2)
})
it('stops commentary quietly on daily_limit without an error or disconnect', async () => {
  const { hook } = await ready()
  const moment = (id: number) => ({ id, moment: { game: 'tictactoe' as const, event: 'start' as const, board: '---------' } })
  fetcher.mockResolvedValueOnce(limit())
  await act(async () => hook.rerender({ ...initial, moment: moment(1) }))
  expect(hook.result.current.error).toBe('')
  expect(hook.result.current.connection).toBe('ready')
  await advance(config.commentaryIntervalMs * 2)
  await act(async () => hook.rerender({ ...initial, moment: moment(2) }))
  expect(chats()).toHaveLength(1)
})
it('shows the friendly message for chat on daily_limit and stays connected', async () => {
  const { hook } = await ready()
  fetcher.mockResolvedValueOnce(limit())
  await act(async () => { await hook.result.current.send('Hello') })
  expect(hook.result.current.error).toBe('The companion is resting until tomorrow.')
  expect(hook.result.current.connection).toBe('ready')
})
it('treats a per-visitor review interval 429 as a quiet skip rather than a failed connection', async () => {
  const { hook, activity } = await ready()
  fetcher.mockResolvedValueOnce(json({ error: 'Automatic reviews are resting briefly.', code: 'rate_limited' }, 429))
  move(activity)
  await advance(config.reviewIntervalMs)
  expect(chats()).toHaveLength(1)
  expect(hook.result.current.error).toBe('')
  expect(hook.result.current.connection).toBe('ready')
})
