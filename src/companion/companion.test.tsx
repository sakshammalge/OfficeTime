// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { activeModel, companionConfig as config } from '../../companion.config'
import { Companion } from './Companion'
import { characters, parsePreferences, preferenceKey, themeCharacters, timerStage } from './dialogue'
import type { DialogueRequest, PlayMoment } from './dialogue'
import { useCompanion } from './useCompanion'
import { createActivityFeed } from './activity'
import type { CompanionProps } from './useCompanion'
// Read from the theme mapping, so these tests hold whichever characters the themes use.
const anime = characters[themeCharacters.anime].name
const heroes = characters[themeCharacters.heroes].name
const sitcom = characters[themeCharacters.office].name

vi.mock('../../companion.config', async importOriginal => {
  // These suites exercise the manual-connect flow; Gemini's automatic connection is covered in companion-gemini.test.tsx.
  const original = await importOriginal<typeof import('../../companion.config')>()
  return { ...original, companionConfig: { ...original.companionConfig, provider: 'local' as const }, activeModel: original.companionConfig.modelId, providerLabel: 'Local AI' }
})
const initial: CompanionProps = { timer: null, now: 1_900_000_000_000, suppressed: false, resultOnly: false, result: null }
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } })
const fetcher = vi.fn<typeof fetch>()
beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers()
  vi.setSystemTime(initial.now)
  Object.defineProperty(document, 'hidden', { configurable: true, value: false })
  fetcher.mockReset()
  fetcher.mockImplementation(async (url, init) => String(url).endsWith('/status') ? json({ model: activeModel }) :
    JSON.parse(String(init?.body)).kind === 'review' ? json({ reaction: null, model: activeModel }) : json({ text: 'A tiny local hello.', model: activeModel }))
  vi.stubGlobal('fetch', fetcher)
})
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks() })
type Theme = 'anime' | 'heroes' | 'office'
const themed = (theme: Theme): CompanionProps => ({ ...initial, site: { game: null, theme, sound: false } })
function setup(props = initial) {
  return renderHook((value: CompanionProps) => useCompanion(value), { initialProps: props })
}
async function connect(hook: ReturnType<typeof setup>) {
  await act(async () => { await hook.result.current.connect() })
}
async function send(hook: ReturnType<typeof setup>, message: string) {
  await act(async () => { await hook.result.current.send(message) })
}
function requests(): DialogueRequest[] {
  return fetcher.mock.calls.filter(([url]) => String(url).endsWith('/chat')).map(([, init]) => JSON.parse(String(init?.body)))
}
async function reviewAfter(ms: number = config.reviewIntervalMs) {
  await act(async () => vi.advanceTimersByTimeAsync(ms))
}
it('bounds, expires, aggregates, and privacy-clears the session activity log', () => {
  const feed = createActivityFeed()
  for (let i = 0; i < config.activityEntries + 40; i++) feed.record({ kind: 'game', game: '2048', action: 'move', metrics: { score: i } })
  expect(feed.read(0).activities).toEqual([{ count: config.activityEntries, event: { kind: 'game', game: '2048', action: 'move', metrics: { score: config.activityEntries + 39 } } }])
  feed.setSuppressed(true)
  feed.record({ kind: 'interface', action: 'navigation' })
  feed.setSuppressed(false)
  expect(feed.read(0).activities).toEqual([])
  feed.record({ kind: 'interface', action: 'navigation' })
  vi.advanceTimersByTime(config.activityMaxAgeMs + 1)
  expect(feed.read(0).activities).toEqual([])
})

it('keeps bounded histories per personality without persisting chat content', async () => {
  const hook = setup()
  expect(fetcher).not.toHaveBeenCalled()
  await connect(hook)
  await send(hook, 'A quiet book break')
  hook.rerender(themed('heroes'))
  expect(hook.result.current.currentHistory).toEqual([])
  act(() => vi.advanceTimersByTime(config.manualIntervalMs))
  await send(hook, 'A harmless caper')
  expect(requests()[1]).toMatchObject({ character: themeCharacters.heroes, history: [] })
  hook.rerender(themed('anime'))
  act(() => vi.advanceTimersByTime(config.manualIntervalMs))
  await send(hook, 'Another chapter')
  expect(requests()[2]).toMatchObject({ character: themeCharacters.anime, history: [{ role: 'user', content: 'A quiet book break' }, { role: 'assistant', content: 'A tiny local hello.' }] })
  for (let i = 0; i < 10; i++) {
    act(() => vi.advanceTimersByTime(config.manualIntervalMs))
    await send(hook, `${i} ${'a'.repeat(800)}`)
  }
  const last = requests().at(-1)!
  expect(last.kind).toBe('chat')
  if (last.kind !== 'chat') throw new Error('Expected chat')
  expect(last.history.length).toBeLessThanOrEqual(12)
  expect(last.history.reduce((sum, turn) => sum + turn.content.length, 0)).toBeLessThanOrEqual(config.historyChars)
  expect(localStorage.getItem(preferenceKey)).not.toContain('chapter')
  expect(localStorage.getItem(preferenceKey)).not.toContain('caper')
})

it.each(['switch', 'clear', 'hide', 'close', 'private', 'result-only', 'unmount'] as const)('rejects late responses after %s, even when fetch ignores abort', async action => {
  const hook = setup()
  await connect(hook)
  let resolve!: (response: Response) => void
  fetcher.mockImplementationOnce(() => new Promise<Response>(done => { resolve = done }))
  let promise = Promise.resolve(false)
  act(() => { promise = hook.result.current.send('Do not keep this late turn') })
  expect(hook.result.current.pending).toBe(true)
  if (action === 'switch') hook.rerender(themed('office'))
  if (action === 'clear') act(() => hook.result.current.clearChat())
  if (action === 'hide') act(() => hook.result.current.changePreferences({ hidden: true }))
  if (action === 'close') act(() => hook.result.current.closeChat())
  if (action === 'private') hook.rerender({ ...initial, suppressed: true })
  if (action === 'result-only') hook.rerender({ ...initial, resultOnly: true })
  if (action === 'unmount') hook.unmount()
  let accepted = true
  await act(async () => { resolve(json({ text: 'STALE RESPONSE', model: activeModel })); accepted = await promise })
  expect(accepted).toBe(false)
  // An unmounted hook keeps its last rendered state, so only live ones can report pending.
  if (action !== 'unmount') expect(hook.result.current.pending).toBe(false)
  expect(hook.result.current.currentHistory).toEqual([])
  expect(hook.result.current.bubble).toBe('')
})

it('reviews ordinary countdown progress without fixed milestones and drops suppressed context', async () => {
  const timer = { id: 'one', start: initial.now - 1000, deadline: initial.now + 1_217_000, completed: false }
  const hook = setup({ ...initial, timer })
  await connect(hook)
  hook.rerender({ ...initial, timer, now: initial.now + 15_000 })
  expect(requests()).toHaveLength(0)
  await reviewAfter()
  expect(requests()).toHaveLength(1)
  expect(requests()[0]).toMatchObject({ kind: 'review', context: { stage: 'idle', remainingSeconds: 1202 } })
  expect(hook.result.current.bubble).toBe('')
  hook.rerender({ ...initial, timer, now: timer.deadline + 1, suppressed: true })
  await reviewAfter()
  hook.rerender({ ...initial, timer, now: timer.deadline + 2 })
  await reviewAfter()
  expect(requests()).toHaveLength(1)
})

it('batches ongoing game actions, lets the model stay silent, and does not repeat unchanged batches', async () => {
  const activity = createActivityFeed()
  const hook = setup({ ...initial, activity })
  await connect(hook)
  for (let move = 1; move <= 30; move++) activity.record({ kind: 'game', game: '2048', action: 'move', metrics: { score: move * 4, highestTile: 16 } })
  await reviewAfter()
  expect(requests()).toHaveLength(1)
  expect(requests()[0]).toMatchObject({ kind: 'review', activities: expect.arrayContaining([
    { count: 30, event: { kind: 'game', game: '2048', action: 'move', metrics: { score: 120, highestTile: 16 } } },
  ]) })
  expect(hook.result.current.bubble).toBe('')
  await reviewAfter()
  expect(requests()).toHaveLength(1)
  expect(localStorage.getItem(preferenceKey)).not.toContain('highestTile')
})

it('spaces spoken reactions without an hourly cap, deduplicates results, and sends no chat history', async () => {
  const hook = setup()
  await connect(hook)
  await send(hook, 'PRIVATE CHAT CONTEXT')
  fetcher.mockImplementation(async () => json({ reaction: 'A little victory, quietly celebrated.', model: activeModel }))
  for (let i = 0; i < 6; i++) {
    const result = { id: `run-${i}`, game: 'hangman' as const, outcome: 'draw' as const }
    await act(async () => hook.rerender({ ...initial, result, resultOnly: true }))
    await act(async () => hook.rerender({ ...initial, result: { ...result }, resultOnly: true }))
    await reviewAfter(config.speechIntervalMs)
  }
  const reactions = requests().filter(request => request.kind === 'review')
  expect(reactions).toHaveLength(6)
  expect(reactions[0].activities).toEqual([{ count: 1, event: { kind: 'result', game: 'hangman', outcome: 'draw' } }])
  expect(reactions.at(-1)?.recentReactions).toHaveLength(config.recentReactions)
  expect(JSON.stringify(reactions)).not.toContain('PRIVATE CHAT')
})

it('gives manual chat priority and ignores an aborted automatic response', async () => {
  const hook = setup()
  await connect(hook)
  let release!: (response: Response) => void
  fetcher.mockImplementationOnce(() => new Promise<Response>(resolve => { release = resolve }))
  hook.rerender({ ...initial, result: { id: 'finished', game: 'memory', outcome: 'completed' } })
  await reviewAfter()
  expect(hook.result.current.reviewing).toBe(true)
  expect(hook.result.current.pending).toBe(false)
  await send(hook, 'A manual thought takes priority')
  await act(async () => release(json({ reaction: 'STALE AUTOMATIC SPEECH', model: activeModel })))
  expect(hook.result.current.bubble).toBe('')
  expect(hook.result.current.currentHistory[0].content).toBe('A manual thought takes priority')
  expect(requests().map(request => request.kind)).toEqual(['review', 'chat'])
})

it('allows a pending automatic decision to finish after closing chat', async () => {
  const hook = setup()
  act(() => hook.result.current.toggleChat())
  await connect(hook)
  let release!: (response: Response) => void
  fetcher.mockImplementationOnce(() => new Promise<Response>(resolve => { release = resolve }))
  await reviewAfter()
  expect(hook.result.current.reviewing).toBe(true)
  const signal = fetcher.mock.calls.at(-1)?.[1]?.signal
  act(() => hook.result.current.closeChat())
  expect(signal?.aborted).toBe(false)
  await act(async () => release(json({ reaction: 'A small thought, without opening chat.', model: activeModel })))
  expect(hook.result.current.open).toBe(false)
  expect(hook.result.current.bubble).toBe('A small thought, without opening chat.')
})

it('drops backgrounded events instead of announcing them on visibility restoration', async () => {
  const hook = setup()
  await connect(hook)
  Object.defineProperty(document, 'hidden', { configurable: true, value: true })
  act(() => document.dispatchEvent(new Event('visibilitychange')))
  hook.rerender({ ...initial, result: { id: 'background', game: 'reaction', outcome: 'completed' } })
  Object.defineProperty(document, 'hidden', { configurable: true, value: false })
  act(() => document.dispatchEvent(new Event('visibilitychange')))
  await reviewAfter()
  expect(requests()).toHaveLength(0)
})

it('rejects late automatic decisions when entering Inner Clock', async () => {
  const hook = setup()
  await connect(hook)
  let release!: (response: Response) => void
  fetcher.mockImplementationOnce(() => new Promise<Response>(resolve => { release = resolve }))
  hook.rerender({ ...initial, result: { id: 'before-clock', game: 'memory', outcome: 'completed' } })
  await reviewAfter()
  hook.rerender({ ...initial, suppressed: true })
  await act(async () => release(json({ reaction: 'LATE REACTION', model: activeModel })))
  hook.rerender(initial)
  await reviewAfter()
  expect(hook.result.current.bubble).toBe('')
  expect(requests()).toHaveLength(1)
})

it.each(['hidden', 'muted'] as const)('does not infer or replay automatic events while %s', async key => {
  const hook = setup()
  await connect(hook)
  act(() => hook.result.current.changePreferences({ [key]: true }))
  await act(async () => hook.rerender({ ...initial, result: { id: 'suppressed', game: 'snake', outcome: 'loss' } }))
  await reviewAfter()
  expect(requests()).toHaveLength(0)
  act(() => hook.result.current.changePreferences({ [key]: false }))
  await reviewAfter()
  expect(JSON.stringify(requests())).not.toContain('"kind":"result"')
})

it.each([
  { label: 'short', text: 'A small spark.', visibleAfter: 4999, goneAfter: 1 },
  { label: 'long', text: 'A thoughtful little observation. '.repeat(7), visibleAfter: 8000, goneAfter: 7000 },
])('shows a $label length-timed speech bubble with chat closed', async ({ text, visibleAfter, goneAfter }) => {
  const activity = createActivityFeed()
  render(<Companion {...initial} activity={activity} />)
  fireEvent.click(screen.getByRole('button', { name: `Chat with ${anime}` }))
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Connect locally' })))
  fireEvent.click(screen.getByRole('button', { name: 'Close companion chat' }))
  fetcher.mockResolvedValueOnce(json({ reaction: text, model: activeModel }))
  activity.record({ kind: 'game', game: '2048', action: 'move', metrics: { score: 2048, highestTile: 256 } })
  await reviewAfter()
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getByText(text.trim())).toBeTruthy()
  expect(document.activeElement).toBe(screen.getByRole('button', { name: `Chat with ${anime}` }))
  await reviewAfter(visibleAfter)
  expect(screen.getByText(text.trim())).toBeTruthy()
  await reviewAfter(goneAfter)
  expect(screen.queryByText(text.trim())).toBeNull()
})

it('pauses a reaction while reading it and exposes dismissal without opening chat', async () => {
  render(<Companion {...initial} />)
  fireEvent.click(screen.getByRole('button', { name: `Chat with ${anime}` }))
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Connect locally' })))
  fireEvent.click(screen.getByRole('button', { name: 'Close companion chat' }))
  fetcher.mockResolvedValueOnce(json({ reaction: 'Stay a moment with this thought.', model: activeModel }))
  await reviewAfter()
  const speech = screen.getByText('Stay a moment with this thought.').closest('.companion-speech')!
  fireEvent.mouseEnter(speech)
  await reviewAfter(20_000)
  expect(screen.getByText('Stay a moment with this thought.')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss companion reaction' }))
  expect(screen.queryByText('Stay a moment with this thought.')).toBeNull()
})

it('reports connection failures honestly and can retry without scripted chat', async () => {
  const hook = setup()
  fetcher.mockRejectedValueOnce(new Error('Runtime is offline'))
  await connect(hook)
  expect(hook.result.current.connection).toBe('error')
  expect(hook.result.current.error).toBe('Gojo is away right now. Try again in a moment.')
  expect(hook.result.current.currentHistory).toEqual([])
  await connect(hook)
  expect(hook.result.current.connection).toBe('ready')
  await send(hook, 'hello')
  expect(hook.result.current.currentHistory).toHaveLength(2)
})

it('keeps chat connected after a failed reaction correction and reviews fresh activity', async () => {
  const activity = createActivityFeed()
  const hook = setup({ ...initial, activity })
  await connect(hook)
  fetcher.mockResolvedValueOnce(json({ error: 'The local model returned invalid reaction JSON.', code: 'invalid_reaction' }, 502))
  await reviewAfter()
  expect(hook.result.current.connection).toBe('ready')
  expect(hook.result.current.error).toBe('Gojo lost that thought. You can still send a message.')
  expect(hook.result.current.bubble).toBe('')
  await send(hook, 'Manual chat still works')
  expect(hook.result.current.currentHistory).toHaveLength(2)
  activity.record({ kind: 'interface', action: 'theme-changed' })
  await reviewAfter()
  expect(requests().map(request => request.kind)).toEqual(['review', 'chat', 'review'])
  expect(hook.result.current.error).toBe('')
  expect(hook.result.current.connection).toBe('ready')
})

it('surfaces a generation timeout and blocks overlong or too-frequent input', async () => {
  const hook = setup()
  await connect(hook)
  await send(hook, 'x'.repeat(config.inputChars + 1))
  expect(requests()).toHaveLength(0)
  fetcher.mockImplementationOnce((_url, init) => new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
  }))
  let promise = Promise.resolve(false)
  act(() => { promise = hook.result.current.send('hello') })
  await act(async () => { await vi.advanceTimersByTimeAsync(config.requestTimeoutMs + 1000); await promise })
  expect(hook.result.current.error).toContain('took too long')
  expect(hook.result.current.currentHistory).toEqual([])
  await connect(hook)
  await send(hook, 'retry')
  await send(hook, 'too fast')
  expect(hook.result.current.error).toContain('three seconds')
  expect(requests()).toHaveLength(2)
})

it('renders AI output as text and exposes clear/hide/restore controls', async () => {
  render(<Companion {...initial} />)
  fireEvent.click(screen.getByRole('button', { name: `Chat with ${anime}` }))
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Connect locally' })))
  fetcher.mockResolvedValueOnce(json({ text: '<img src=x onerror=alert(1)>', model: activeModel }))
  fireEvent.change(screen.getByLabelText(`Message ${anime}`), { target: { value: 'hello' } })
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Send message' })))
  expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeTruthy()
  expect(document.querySelector('img')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Companion settings' }))
  fireEvent.click(screen.getByRole('button', { name: `Clear chat with ${anime}` }))
  expect(screen.queryByText('<img src=x onerror=alert(1)>')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Companion settings' }))
  fireEvent.click(screen.getByRole('button', { name: 'Hide companion' }))
  expect(screen.queryByRole('region', { name: 'Desk companion' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Show desk companion' }))
  expect(screen.getByRole('region', { name: 'Desk companion' })).toBeTruthy()
})

it('opens saved-minimized companions, switches in place, and returns focus on Escape or close', () => {
  localStorage.setItem(preferenceKey, JSON.stringify({ character: 'desmond', hidden: false, minimized: true, muted: false }))
  const view = render(<Companion {...themed('office')} />)
  expect(screen.queryByRole('dialog')).toBeNull()
  fireEvent.mouseEnter(screen.getByRole('button', { name: `Chat with ${sitcom}` }))
  expect(fetcher).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: `Chat with ${sitcom}` }))
  expect(screen.getByRole('dialog', { name: `${sitcom}'s desk chat` })).toBeTruthy()
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Connect locally' }))
  fireEvent.click(screen.getByRole('button', { name: 'Companion settings' }))
  expect(screen.queryByRole('combobox')).toBeNull()
  expect(screen.getByText(/Your companion follows the theme/)).toBeTruthy()
  view.rerender(<Companion {...themed('heroes')} />)
  expect(screen.getByRole('dialog', { name: `${heroes}'s desk chat` })).toBeTruthy()
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(document.activeElement).toBe(screen.getByRole('button', { name: `Chat with ${heroes}` }))
  fireEvent.click(screen.getByRole('button', { name: `Chat with ${heroes}` }))
  fireEvent.click(screen.getByRole('button', { name: 'Close companion chat' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(document.activeElement).toBe(screen.getByRole('button', { name: `Chat with ${heroes}` }))
  expect(fetcher).not.toHaveBeenCalled()
})

it('cancels a popup response when closed and never displays it after reopening', async () => {
  render(<Companion {...initial} />)
  fireEvent.click(screen.getByRole('button', { name: `Chat with ${anime}` }))
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Connect locally' })))
  let release!: (response: Response) => void
  fetcher.mockImplementationOnce(() => new Promise<Response>(resolve => { release = resolve }))
  fireEvent.change(screen.getByLabelText(`Message ${anime}`), { target: { value: 'Pending thought' } })
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }))
  const signal = fetcher.mock.calls.at(-1)?.[1]?.signal
  fireEvent.click(screen.getByRole('button', { name: 'Close companion chat' }))
  expect(signal?.aborted).toBe(true)
  await act(async () => release(json({ text: 'STALE POPUP RESPONSE', model: activeModel })))
  fireEvent.click(screen.getByRole('button', { name: `Chat with ${anime}` }))
  expect(screen.queryByText('STALE POPUP RESPONSE')).toBeNull()
  expect(screen.queryByText('Pending thought')).toBeNull()
})

it('removes the popup for private play and keeps old chat out of public result settings', async () => {
  const view = render(<Companion {...initial} />)
  fireEvent.click(screen.getByRole('button', { name: `Chat with ${anime}` }))
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Connect locally' })))
  fireEvent.change(screen.getByLabelText(`Message ${anime}`), { target: { value: 'PERSONAL CHAT' } })
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Send message' })))
  view.rerender(<Companion {...initial} suppressed resultOnly />)
  expect(screen.queryByRole('region', { name: 'Desk companion' })).toBeNull()
  view.rerender(<Companion {...initial} resultOnly />)
  fireEvent.click(screen.getByRole('button', { name: `Chat with ${anime}` }))
  expect(screen.getByRole('dialog')).toBeTruthy()
  expect(screen.queryByRole('log')).toBeNull()
  expect(screen.queryByRole('textbox')).toBeNull()
  expect(screen.queryByText('PERSONAL CHAT')).toBeNull()
  expect(requests()).toHaveLength(1)
})

it('does not manufacture completion without a valid timer and reports invalid preferences', () => {
  expect(timerStage(null, initial.now)).toBe('unset')
  expect(timerStage({ id: 'bad', start: 5, deadline: 4, completed: true }, initial.now)).toBe('unset')
  expect(() => parsePreferences('{"character":"__proto__"}')).toThrow('invalid')
  expect(() => parsePreferences('{"hidden":"yes","minimized":false,"muted":false}')).toThrow('invalid')
  localStorage.setItem(preferenceKey, '{"character":"kiko","hidden":false,"minimized":false,"muted":1}')
  render(<Companion {...initial} />)
  expect(screen.getByText(/Could not restore companion settings/)).toBeTruthy()
})

it.each([
  { theme: 'anime', name: anime }, { theme: 'heroes', name: heroes }, { theme: 'office', name: sitcom },
] as const)('shows $name for the $theme theme, with in-character countdown lines', ({ theme, name }) => {
  const deadline = initial.now + 10_000
  render(<Companion {...themed(theme)} timer={{ id: 'soon', start: initial.now - 1000, deadline, completed: false }} />)
  fireEvent.click(screen.getByRole('button', { name: `Chat with ${name}` }))
  expect(screen.getByRole('dialog', { name: `${name}'s desk chat` })).toBeTruthy()
  const character = characters[themeCharacters[theme]]
  expect(character.name).toBe(name)
  expect(document.querySelector('.companion-activity')?.textContent).toContain(character.stages.leaving)
})

it('discards a reply that arrives after a theme switch and keeps each chat separate', async () => {
  const view = render(<Companion {...themed('anime')} />)
  fireEvent.click(screen.getByRole('button', { name: `Chat with ${anime}` }))
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Connect locally' })))
  fireEvent.change(screen.getByLabelText(`Message ${anime}`), { target: { value: 'For the mage' } })
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Send message' })))
  await act(async () => vi.advanceTimersByTimeAsync(config.manualIntervalMs))
  let release!: (response: Response) => void
  fetcher.mockImplementationOnce(() => new Promise<Response>(resolve => { release = resolve }))
  fireEvent.change(screen.getByLabelText(`Message ${anime}`), { target: { value: 'Still pending' } })
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }))
  const signal = fetcher.mock.calls.at(-1)?.[1]?.signal
  view.rerender(<Companion {...themed('heroes')} />)
  expect(signal?.aborted).toBe(true)
  expect(screen.getByRole('dialog', { name: `${heroes}'s desk chat` })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Cancel response' })).toBeNull()
  await act(async () => release(json({ text: 'STALE MAGE REPLY', model: activeModel })))
  expect(screen.queryByText('STALE MAGE REPLY')).toBeNull()
  expect(screen.queryByText('For the mage')).toBeNull()
  expect(screen.getByLabelText<HTMLTextAreaElement>(`Message ${heroes}`).value).toBe('')
  view.rerender(<Companion {...themed('anime')} />)
  expect(screen.getByText('For the mage')).toBeTruthy()
  expect(screen.queryByText('Still pending')).toBeNull()
  expect(screen.queryByText('STALE MAGE REPLY')).toBeNull()
})

it('loads old saved preferences that name a character, keeping the hidden and muted choices', () => {
  const old = '{"character":"kiko","hidden":true,"minimized":true,"muted":true}'
  expect(parsePreferences(old)).toEqual({ hidden: true, minimized: true, muted: true })
  localStorage.setItem(preferenceKey, old)
  render(<Companion {...initial} />)
  expect(screen.queryByText(/Could not restore companion settings/)).toBeNull()
  expect(screen.getByRole('button', { name: 'Show desk companion' })).toBeTruthy()
  expect(JSON.parse(localStorage.getItem(preferenceKey)!)).toEqual({ hidden: true, minimized: true, muted: true })
})

let momentId = 0
const tic = (event: Extract<PlayMoment, { game: 'tictactoe' }>['event'], board = 'X-O-X----'): { id: number; moment: PlayMoment } => ({ id: ++momentId, moment: { game: 'tictactoe', event, board } })
const commentaryRequests = () => requests().filter(request => request.kind === 'commentary')

it('sends exactly the public moment as a commentary request and labels the bubble', async () => {
  const hook = setup()
  await connect(hook)
  await reviewAfter(20_000)
  const next = tic('player-block')
  await act(async () => hook.rerender({ ...initial, moment: next }))
  expect(requests()).toEqual([{ character: themeCharacters.anime, kind: 'commentary', moment: next.moment }])
  expect(hook.result.current.bubble).toBe('A tiny local hello.')
  expect(hook.result.current.bubbleKind).toBe('commentary')
  // The next review tick lands 40s after the spoken commentary, inside the 60s speech cooldown.
  await reviewAfter()
  expect(requests().filter(request => request.kind === 'review')).toHaveLength(0)
})

it('puts commentary and reviews in a plain bubble, with no technical labels', async () => {
  const view = render(<Companion {...initial} />)
  fireEvent.click(screen.getByRole('button', { name: `Chat with ${anime}` }))
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Connect locally' })))
  fireEvent.click(screen.getByRole('button', { name: 'Close companion chat' }))
  await act(async () => view.rerender(<Companion {...initial} moment={tic('win')} />))
  expect(screen.getByRole('status').textContent).toBe(`${anime} says: A tiny local hello.`)
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss companion reaction' }))
  fetcher.mockResolvedValueOnce(json({ reaction: 'A review thought.', model: activeModel }))
  await reviewAfter(config.speechIntervalMs)
  expect(screen.getByRole('status').textContent).toBe(`${anime} says: A review thought.`)
})

it.each(['muted', 'hidden', 'suppressed', 'document-hidden', 'not-connected'] as const)('skips commentary when %s', async reason => {
  const hook = setup(reason === 'suppressed' ? { ...initial, suppressed: true } : initial)
  if (reason !== 'not-connected' && reason !== 'suppressed') await connect(hook)
  if (reason === 'muted') act(() => hook.result.current.changePreferences({ muted: true }))
  if (reason === 'hidden') act(() => hook.result.current.changePreferences({ hidden: true }))
  if (reason === 'document-hidden') Object.defineProperty(document, 'hidden', { configurable: true, value: true })
  await act(async () => hook.rerender({ ...initial, suppressed: reason === 'suppressed', moment: tic('win') }))
  expect(commentaryRequests()).toHaveLength(0)
  expect(hook.result.current.bubble).toBe('')
})

it('coalesces moments while chat is busy, keeping the latest and never overwriting a result', async () => {
  const hook = setup()
  await connect(hook)
  let resolve!: (response: Response) => void
  fetcher.mockImplementationOnce(() => new Promise<Response>(done => { resolve = done }))
  act(() => { void hook.result.current.send('hello') })
  await act(async () => hook.rerender({ ...initial, moment: tic('player-threat') }))
  await act(async () => hook.rerender({ ...initial, moment: tic('computer-block') }))
  await act(async () => hook.rerender({ ...initial, moment: tic('win', 'XXXOO----') }))
  await act(async () => hook.rerender({ ...initial, moment: tic('computer-threat') }))
  expect(commentaryRequests()).toHaveLength(0)
  await act(async () => { resolve(json({ text: 'Hi there.', model: activeModel })) })
  expect(commentaryRequests()).toEqual([{ character: themeCharacters.anime, kind: 'commentary', moment: { game: 'tictactoe', event: 'win', board: 'XXXOO----' } }])
})

it('keeps only the latest non-result moment while busy', async () => {
  const hook = setup()
  await connect(hook)
  let resolve!: (response: Response) => void
  fetcher.mockImplementationOnce(() => new Promise<Response>(done => { resolve = done }))
  act(() => { void hook.result.current.send('hello') })
  await act(async () => hook.rerender({ ...initial, moment: tic('player-threat') }))
  await act(async () => hook.rerender({ ...initial, moment: tic('computer-block') }))
  await act(async () => { resolve(json({ text: 'Hi there.', model: activeModel })) })
  expect(commentaryRequests().map(request => request.kind === 'commentary' && request.moment.game === 'tictactoe' ? request.moment.event : null)).toEqual(['computer-block'])
})

it('cancels a busy review for commentary and ignores its late reaction', async () => {
  const hook = setup()
  await connect(hook)
  act(() => hook.result.current.changePreferences({ muted: false }))
  hook.rerender({ ...initial, timer: { id: 'one', start: initial.now - 1000, deadline: initial.now + 1_217_000, completed: false } })
  let resolveReview!: (response: Response) => void
  fetcher.mockImplementationOnce(() => new Promise<Response>(done => { resolveReview = done }))
  await reviewAfter()
  expect(hook.result.current.reviewing).toBe(true)
  await act(async () => hook.rerender({ ...initial, moment: tic('win') }))
  expect(commentaryRequests()).toHaveLength(1)
  await act(async () => { resolveReview(json({ reaction: 'STALE REVIEW', model: activeModel })) })
  expect(hook.result.current.bubble).toBe('A tiny local hello.')
})

it('ignores a late commentary response after a theme switch', async () => {
  const hook = setup()
  await connect(hook)
  let resolve!: (response: Response) => void
  fetcher.mockImplementationOnce(() => new Promise<Response>(done => { resolve = done }))
  await act(async () => hook.rerender({ ...initial, moment: tic('loss') }))
  hook.rerender({ ...themed('office'), moment: undefined })
  await act(async () => { resolve(json({ text: 'STALE COMMENTARY', model: activeModel })) })
  expect(hook.result.current.bubble).toBe('')
})

it('drops a busy response silently and reports invalid commentary without disconnecting', async () => {
  const hook = setup()
  await connect(hook)
  fetcher.mockResolvedValueOnce(json({ error: 'busy', code: 'busy' }, 429))
  await act(async () => hook.rerender({ ...initial, moment: tic('player-fork') }))
  expect(hook.result.current.error).toBe('')
  expect(hook.result.current.connection).toBe('ready')
  act(() => vi.advanceTimersByTime(config.commentaryIntervalMs))
  fetcher.mockResolvedValueOnce(json({ text: '', model: activeModel }))
  await act(async () => hook.rerender({ ...initial, moment: tic('draw') }))
  expect(hook.result.current.error).toBe('Gojo lost that thought. You can still send a message.')
  expect(hook.result.current.connection).toBe('ready')
})

it('holds a fast follow-up moment until the commentary interval instead of dropping it', async () => {
  const hook = setup()
  await connect(hook)
  await act(async () => hook.rerender({ ...initial, moment: tic('player-block') }))
  await act(async () => hook.rerender({ ...initial, moment: tic('loss', 'OOOXX-X--') }))
  expect(commentaryRequests()).toHaveLength(1)
  await act(async () => vi.advanceTimersByTimeAsync(config.commentaryIntervalMs - 100))
  expect(commentaryRequests()).toHaveLength(1)
  await act(async () => vi.advanceTimersByTimeAsync(200))
  expect(commentaryRequests()).toHaveLength(2)
  expect(commentaryRequests()[1]).toMatchObject({ moment: { event: 'loss' } })
})

it('clears the held moment timer on a character switch', async () => {
  const hook = setup()
  await connect(hook)
  await act(async () => hook.rerender({ ...initial, moment: tic('player-block') }))
  await act(async () => hook.rerender({ ...initial, moment: tic('loss') }))
  hook.rerender(themed('office'))
  await act(async () => vi.advanceTimersByTimeAsync(config.commentaryIntervalMs * 2))
  expect(commentaryRequests()).toHaveLength(1)
})
