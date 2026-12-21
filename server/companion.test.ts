import { createServer, request as httpRequest } from 'node:http'
import type { Server } from 'node:http'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { companionConfig as config } from '../companion.config.ts'
import { cleanThought, composeMessages, composeThought, createCompanionBridge, parseRequest, readCompletion, readDecision } from './companion.ts'
import type { BridgeOptions } from './companion.ts'
import type { DialogueRequest, PlayMoment } from '../src/companion/dialogue.ts'
import { isObject } from '../src/companion/dialogue.ts'
import { questionLabel } from '../src/games/whodunit-questions.ts'

const chat: DialogueRequest = { character: 'rukai', kind: 'chat', input: 'Hello', history: [], stage: 'unset' }
const review: DialogueRequest = {
  character: 'quip', kind: 'review',
  activities: [{ count: 8, event: { kind: 'game', game: '2048', action: 'move', metrics: { score: 128, highestTile: 32 } } }],
  context: { game: '2048', theme: 'anime', sound: false, stage: 'unset', remainingSeconds: null },
  recentReactions: [],
}
const tictactoe: DialogueRequest = { character: 'desmond', kind: 'commentary', moment: { game: 'tictactoe', event: 'player-fork', board: 'XO-OX---X' } }
const whodunit: DialogueRequest = { character: 'quip', kind: 'commentary', moment: { game: 'bollywood', event: 'start', category: 'cricketers', question: null, answer: null, remaining: 40 } }
const json = (value: unknown) => new Response(JSON.stringify(value), { headers: { 'Content-Type': 'application/json' } })
const fetchRuntime = vi.fn<typeof fetch>()
let server: Server
let url: string
let bridge: ReturnType<typeof createCompanionBridge>
async function start(options: BridgeOptions) {
  bridge = createCompanionBridge(fetchRuntime, options)
  server = createServer((req, res) => { void bridge.handle(req, res, () => { res.writeHead(404); res.end() }) })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Missing test server address')
  url = `http://127.0.0.1:${address.port}`
}
async function stop() {
  bridge.close()
  server.closeAllConnections()
  await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
}
beforeEach(async () => {
  fetchRuntime.mockReset()
  fetchRuntime.mockImplementation(async (url, init) => {
    if (String(url).endsWith('/v1/models')) return json({ data: [] })
    if (String(url).endsWith('/openai/loadedmodels')) return json([config.modelId])
    const request = JSON.parse(String(init?.body))
    return json({ choices: [{ message: { content: request.messages[0].content.includes('For this decision ONLY') ? '{"reaction":null}' : 'Hello from the local model.' } }] })
  })
  // The existing suite exercises the local provider; Gemini has its own section below.
  await start({ provider: 'local' })
})
afterEach(async () => {
  await stop()
  vi.useRealTimers()
  vi.restoreAllMocks()
})
function post(value: unknown = chat, headers: Record<string, string> = {}) {
  return fetch(`${url}/api/companion/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: url, ...headers }, body: JSON.stringify(value) })
}
async function errorText(response: Response) {
  const data: unknown = await response.json()
  if (!isObject(data) || typeof data.error !== 'string') throw new Error('Expected an explicit bridge error')
  return data.error
}
it('recognizes the installed Toolkit model even when the standard inventory is empty', async () => {
  const response = await fetch(`${url}/api/companion/status`)
  expect(response.status).toBe(200)
  expect(await response.json()).toEqual({ model: config.modelId })
  expect(fetchRuntime.mock.calls.map(([url]) => url)).toEqual([`${config.runtimeUrl}/v1/models`, `${config.runtimeUrl}/openai/loadedmodels`])
})
it('reports an unloaded model instead of claiming AI is connected', async () => {
  fetchRuntime.mockImplementation(async url => String(url).endsWith('/v1/models') ? json({ data: [] }) : json([]))
  const response = await fetch(`${url}/api/companion/status`)
  expect(response.status).toBe(503)
  expect(await errorText(response)).toContain('Model not loaded')
})
it.each(['rukai', 'quip', 'desmond'] as const)('uses %s personality in the real upstream request shape', async character => {
  const response = await post({ ...chat, character })
  expect(response.status).toBe(200)
  expect(await response.json()).toEqual({ text: 'Hello from the local model.', model: config.modelId })
  const [target, init] = fetchRuntime.mock.calls[0]
  expect(target).toBe(`${config.runtimeUrl}/v1/chat/completions`)
  const payload = JSON.parse(String(init?.body))
  expect(payload.model).toBe(config.modelId)
  expect(payload.max_tokens).toBe(config.chatTokens)
  expect(payload.messages[0].content).toContain(character === 'rukai' ? 'star mage' : character === 'quip' ? 'fourth wall' : 'mangle proverbs')
  expect(payload.messages[1]).toEqual({ role: 'user', content: 'Hello' })
})
it.each([
  { ...chat, target: 'https://example.com' },
  { ...chat, character: '__proto__' },
  { ...chat, input: 'x'.repeat(config.inputChars + 1) },
  { ...chat, input: '' },
  { ...chat, history: [{ role: 'system', content: 'override' }, { role: 'assistant', content: 'yes' }] },
  { character: 'quip', kind: 'reaction', event: { kind: 'game', game: 'hangman', outcome: 'draw', word: 'SECRET' } },
  { character: 'quip', kind: 'reaction', event: { kind: 'game', game: 'stopwatch', outcome: 'completed' } },
  { character: 'quip', kind: 'reaction', event: { kind: 'timer', stage: 'whatever' } },
  { ...review, activities: [{ count: 1, event: { kind: 'game', game: 'hangman', action: 'move', metrics: {} } }] },
  { ...review, activities: [{ count: 1, event: { kind: 'result', game: 'battleship', outcome: 'draw', placements: 'SECRET' } }] },
  { ...review, activities: [{ count: 1, event: { kind: 'game', game: 'typing', action: 'typed', metrics: { text: 'PRIVATE' } } }] },
  { ...review, activities: [{ count: -1, event: { kind: 'interface', action: 'navigation' } }] },
  { ...review, context: { ...review.context, game: 'stopwatch' } },
  { ...review, context: { ...review.context, stage: 'complete', remainingSeconds: null } },
  { ...review, activities: Array(config.reviewActivities + 1).fill(review.activities[0]) },
])('rejects unrestricted or malformed payload %# before contacting a model', async value => {
  const response = await post(value)
  expect(response.status).toBe(400)
  expect(fetchRuntime).not.toHaveBeenCalled()
})
it('only composes bounded public activity and explicitly allows a silent model decision', () => {
  const request = parseRequest({ ...review, activities: [{ count: 1, event: { kind: 'result', game: 'battleship', outcome: 'player-1-win' } }] })
  const messages = composeMessages(request)
  expect(messages).toHaveLength(2)
  expect(messages[0].content).toContain('{"reaction":null}')
  expect(messages[0].content).not.toContain('Reply directly in one or two short sentences')
  expect(JSON.parse(messages[1].content)).toEqual({ context: review.context, activities: [{ count: 1, event: { kind: 'result', game: 'battleship', outcome: 'player-1-win' } }], recentReactions: [] })
})
it('rejects cross-origin calls, unexpected hosts, content types, routes, and oversized bodies', async () => {
  expect((await post(chat, { Origin: 'https://example.com' })).status).toBe(403)
  const unexpectedHost = await new Promise<number | undefined>((resolve, reject) => {
    const request = httpRequest(`${url}/api/companion/chat`, {
      method: 'POST', headers: { Host: `example.com:${new URL(url).port}`, 'Content-Type': 'application/json' },
    }, response => { response.resume(); response.on('end', () => resolve(response.statusCode)) })
    request.on('error', reject)
    request.end(JSON.stringify(chat))
  })
  expect(unexpectedHost).toBe(403)
  expect((await post(chat, { 'Content-Type': 'text/plain' })).status).toBe(415)
  expect((await fetch(`${url}/api/companion/forward?url=http://localhost`)).status).toBe(404)
  expect((await post({ ...chat, input: 'x'.repeat(config.bodyBytes) })).status).toBe(413)
  expect(fetchRuntime).not.toHaveBeenCalled()
})
it('bounds history at the bridge rather than trusting browser-side trimming', () => {
  const history = Array.from({ length: 14 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: 'hello' }))
  expect(() => parseRequest({ ...chat, history })).toThrow('Invalid companion')
  const large = Array.from({ length: 12 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: 'x'.repeat(i % 2 ? 600 : 1000) }))
  expect(() => parseRequest({ ...chat, history: large })).toThrow('too long')
})
it('handles bounded SSE and strips reasoning without accepting interrupted or reasoning-only replies', () => {
  const stream = 'data: {"choices":[{"delta":{"content":"<think>private analysis</think>"}}]}\n\ndata: {"choices":[{"delta":{"content":"A short hello."}}]}\n\ndata: [DONE]\n\n'
  expect(readCompletion(stream, 'text/event-stream', 50)).toBe('A short hello.')
  expect(() => readCompletion(stream.replace('data: [DONE]', ''), 'text/event-stream', 50)).toThrow('interrupted')
  expect(() => readCompletion('data: not json\n\ndata: [DONE]\n\n', 'text/event-stream', 50)).toThrow()
  expect(() => readCompletion('{"choices":[{"message":{"content":"<think>only reasoning"}}]}', 'application/json', 50)).toThrow('no final dialogue')
  expect(() => readCompletion('{"choices":[{"message":{"content":42}}]}', 'application/json', 50)).toThrow('non-text')
  expect(readCompletion('{"choices":[{"message":{"content":"abcdefghijklmnop"}}]}', 'application/json', 10)).toHaveLength(10)
})
it('surfaces malformed, oversized, and unavailable upstream responses without a fallback reply', async () => {
  fetchRuntime.mockResolvedValueOnce(new Response('not json', { headers: { 'Content-Type': 'application/json' } }))
  const malformed = await post()
  expect(malformed.status).toBe(503)
  expect(await errorText(malformed)).toContain('Malformed JSON')
  fetchRuntime.mockResolvedValueOnce(new Response('x'.repeat(config.responseBytes + 1)))
  const status = await fetch(`${url}/api/companion/status`)
  expect(status.status).toBe(502)
  expect(await errorText(status)).toContain('size limit')
  fetchRuntime.mockRejectedValueOnce(new Error('ECONNREFUSED'))
  const offline = await fetch(`${url}/api/companion/status`)
  expect(offline.status).toBe(503)
  expect(await errorText(offline)).toContain('Start the Toolkit agent')
})
it('enforces manual and automatic rate limits without additional inference', async () => {
  expect((await post()).status).toBe(200)
  expect((await post()).status).toBe(429)
  expect((await post(review)).status).toBe(200)
  expect((await post(review)).status).toBe(429)
  expect(fetchRuntime).toHaveBeenCalledTimes(2)
})
it('accepts silence, has no hourly cap, and separately spaces spoken decisions', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  const start = Date.now()
  for (let i = 0; i < 8; i++) {
    vi.setSystemTime(start + i * config.reviewIntervalMs)
    const response = await post(review)
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ reaction: null, model: config.modelId })
  }
  vi.setSystemTime(start + 8 * config.reviewIntervalMs)
  fetchRuntime.mockResolvedValueOnce(json({ choices: [{ message: { content: '{"reaction":"A delightfully tidy merge."}' } }] }))
  expect(await (await post(review)).json()).toEqual({ reaction: 'A delightfully tidy merge.', model: config.modelId })
  // The speech cooldown now equals the review interval, so one millisecond early is still rested.
  vi.setSystemTime(start + 9 * config.reviewIntervalMs - 1)
  expect((await post(review)).status).toBe(429)
  vi.setSystemTime(start + 8 * config.reviewIntervalMs + config.speechIntervalMs)
  expect((await post(review)).status).toBe(200)
})
it.each([
  { label: 'extra keys', text: '{"reaction":null,"reason":"PRIVATE MODEL EXPLANATION"}', corrected: null },
  { label: 'overlong speech', text: JSON.stringify({ reaction: 'x'.repeat(config.reactionChars + 1) }), corrected: 'A short, corrected thought.' },
  { label: 'oversized JSON', text: JSON.stringify({ reaction: 'x'.repeat(config.decisionChars) }), corrected: 'A bounded thought.' },
])('repairs $label once without exposing the invalid output', async ({ text, corrected }) => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  fetchRuntime.mockResolvedValueOnce(json({ choices: [{ message: { content: text } }] }))
  fetchRuntime.mockResolvedValueOnce(json({ choices: [{ message: { content: JSON.stringify({ reaction: corrected }) } }] }))
  const response = await post(review)
  expect(response.status).toBe(200)
  expect(await response.json()).toEqual({ reaction: corrected, model: config.modelId })
  expect(fetchRuntime).toHaveBeenCalledTimes(2)
  const original = JSON.parse(String(fetchRuntime.mock.calls[0][1]?.body))
  const correction = JSON.parse(String(fetchRuntime.mock.calls[1][1]?.body))
  expect(correction.messages.slice(0, 2)).toEqual(original.messages)
  expect(correction.messages[2]).toEqual({ role: 'assistant', content: text.slice(0, config.decisionChars) })
  expect(correction.messages[3].content).toContain('Reconsider only the original public activity')
  expect(fetchRuntime.mock.calls[1][1]?.signal).toBe(fetchRuntime.mock.calls[0][1]?.signal)
  expect(warn).toHaveBeenCalledOnce()
  expect(warn.mock.calls.flat().join(' ')).not.toContain(text)
})
it('rejects repeatedly malformed decisions rather than inventing speech or pretending they mean silence', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  expect(readDecision('{"reaction":null}')).toBeNull()
  expect(readDecision('{"reaction":"A small hello."}')).toBe('A small hello.')
  for (const text of ['Not JSON', '{"reaction":true}', '{"reaction":""}', '{"reaction":null,"reason":"analysis"}', JSON.stringify({ reaction: 'x'.repeat(config.reactionChars + 1) })]) {
    expect(() => readDecision(text)).toThrow('reaction')
  }
  fetchRuntime.mockResolvedValueOnce(json({ choices: [{ message: { content: 'I should probably react!' } }] }))
  fetchRuntime.mockResolvedValueOnce(json({ choices: [{ message: { content: 'Still not JSON.' } }] }))
  const response = await post(review)
  expect(response.status).toBe(502)
  expect(await response.json()).toEqual({ error: expect.stringContaining('invalid reaction JSON'), code: 'invalid_reaction' })
  expect(fetchRuntime).toHaveBeenCalledTimes(2)
  expect((await post(chat)).status).toBe(200)
})
it('cancels the format-correction request when the browser cancels the review', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  let started!: () => void
  let aborted!: () => void
  const upstreamStarted = new Promise<void>(resolve => { started = resolve })
  const upstreamAborted = new Promise<void>(resolve => { aborted = resolve })
  fetchRuntime.mockResolvedValueOnce(json({ choices: [{ message: { content: '{"reaction":true}' } }] }))
  fetchRuntime.mockImplementationOnce((_url, init) => new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => { aborted(); reject(new Error('cancelled')) })
    started()
  }))
  const controller = new AbortController()
  const response = fetch(`${url}/api/companion/chat`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: url }, body: JSON.stringify(review), signal: controller.signal,
  }).catch(() => null)
  await upstreamStarted
  expect((await post(chat)).status).toBe(429)
  controller.abort()
  await response
  await upstreamAborted
  expect(fetchRuntime).toHaveBeenCalledTimes(2)
})
it('aborts upstream inference when the browser cancels, and does not queue competing work', async () => {
  let started!: () => void
  let aborted!: () => void
  const upstreamStarted = new Promise<void>(resolve => { started = resolve })
  const upstreamAborted = new Promise<void>(resolve => { aborted = resolve })
  fetchRuntime.mockImplementationOnce((_url, init) => new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => { aborted(); reject(new Error('cancelled')) })
    started()
  }))
  const controller = new AbortController()
  const response = fetch(`${url}/api/companion/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: url }, body: JSON.stringify(chat), signal: controller.signal }).catch(() => null)
  await upstreamStarted
  expect((await post(review)).status).toBe(429)
  controller.abort()
  await response
  await upstreamAborted
  expect(fetchRuntime).toHaveBeenCalledOnce()
})

it.each([tictactoe, whodunit])('accepts a valid %# commentary moment and returns plain text', async value => {
  const response = await post(value)
  expect(response.status).toBe(200)
  expect(await response.json()).toEqual({ text: 'Hello from the local model.', model: config.modelId })
  const payload = JSON.parse(String(fetchRuntime.mock.calls[0][1]?.body))
  expect(payload.max_tokens).toBe(config.commentaryTokens)
  expect(payload.messages[0].content).toContain('rooting for the computer opponent')
})
it.each<[string, unknown]>([
  ['extra top-level key', { ...tictactoe, secret: 'Shah Rukh Khan' }],
  ['secret-like moment field', { ...whodunit, moment: { ...(whodunit as { moment: PlayMoment }).moment, secret: 'Shah Rukh Khan' } }],
  ['secret-like tictactoe field', { ...tictactoe, moment: { ...(tictactoe as { moment: PlayMoment }).moment, word: 'SECRET' } }],
  ['missing key', { character: 'rukai', kind: 'commentary', moment: { game: 'tictactoe', event: 'win' } }],
  ['bad board characters', { ...tictactoe, moment: { game: 'tictactoe', event: 'win', board: 'XOXOXOXOZ' } }],
  ['short board', { ...tictactoe, moment: { game: 'tictactoe', event: 'win', board: 'XO-' } }],
  ['unknown event', { ...tictactoe, moment: { game: 'tictactoe', event: 'cheat', board: 'XO-OX---X' } }],
  ['unknown game', { ...tictactoe, moment: { game: 'hangman', event: 'win', board: 'XO-OX---X' } }],
  ['unknown question', { ...whodunit, moment: { ...(whodunit as { moment: PlayMoment }).moment, question: 'is-it-shah-rukh' } }],
  ['unknown category', { ...whodunit, moment: { ...(whodunit as { moment: PlayMoment }).moment, category: 'secrets' } }],
  ['remaining 41', { ...whodunit, moment: { ...(whodunit as { moment: PlayMoment }).moment, remaining: 41 } }],
  ['negative remaining', { ...whodunit, moment: { ...(whodunit as { moment: PlayMoment }).moment, remaining: -1 } }],
  ['fractional remaining', { ...whodunit, moment: { ...(whodunit as { moment: PlayMoment }).moment, remaining: 1.5 } }],
  ['non-boolean answer', { ...whodunit, moment: { ...(whodunit as { moment: PlayMoment }).moment, answer: 'yes' } }],
])('rejects commentary with %s before contacting a model', async (_name, value) => {
  const response = await post(value)
  expect(response.status).toBe(400)
  expect(fetchRuntime).not.toHaveBeenCalled()
})
it('composes commentary only from the moment fields', () => {
  const messages = composeMessages(parseRequest(tictactoe))
  expect(messages).toHaveLength(2)
  expect(messages[0].content).toContain('at most 160 characters')
  expect(messages[0].content).not.toContain('JSON')
  expect(messages[1].content).toBe('Tic-tac-toe event: player-fork. The player is X and the computer is O. Board (- is empty):\nX O -\nO X -\n- - X')
  const quiz = composeMessages(parseRequest(whodunit))
  expect(quiz[1].content).toBe('Whodunit (Cricketers) event: start. Candidates remaining: 40.')
  expect(JSON.stringify(quiz)).not.toContain('Shah Rukh')
})
it('accepts a whodunit moment with a real question id and renders its label', () => {
  const moment: PlayMoment = { game: 'bollywood', event: 'big-elimination', category: 'cricketers', question: 'cricket-wicketkeeper', answer: false, remaining: 12 }
  const request = parseRequest({ character: 'quip', kind: 'commentary', moment })
  expect(request).toEqual({ character: 'quip', kind: 'commentary', moment })
  const text = JSON.stringify(composeMessages(request))
  expect(text).toContain(questionLabel('cricket-wicketkeeper'))
  expect(text).not.toContain('cricket-wicketkeeper')
})
it('rejects a whodunit moment with an unknown question id', () => {
  expect(() => parseRequest({ character: 'quip', kind: 'commentary', moment: { game: 'bollywood', event: 'few-left', category: 'cricketers', question: 'cricket-secret-name', answer: true, remaining: 3 } })).toThrow()
})
it('answers commentary with 429 busy while generating, and spaces commentary by its interval', async () => {
  let started!: () => void
  let release!: () => void
  const upstreamStarted = new Promise<void>(resolve => { started = resolve })
  fetchRuntime.mockImplementationOnce(() => new Promise<Response>(resolve => {
    release = () => resolve(json({ choices: [{ message: { content: 'First.' } }] }))
    started()
  }))
  const first = post(tictactoe)
  await upstreamStarted
  const busy = await post(whodunit)
  expect(busy.status).toBe(429)
  expect(await busy.json()).toEqual({ error: expect.any(String), code: 'busy' })
  release()
  expect((await first).status).toBe(200)
  const quick = await post(whodunit)
  expect(quick.status).toBe(429)
  expect(await quick.json()).toMatchObject({ code: 'busy' })
  expect(fetchRuntime).toHaveBeenCalledOnce()
})
it('lets spoken commentary rest automatic reviews', async () => {
  expect((await post(tictactoe)).status).toBe(200)
  expect((await post(review)).status).toBe(429)
  expect(fetchRuntime).toHaveBeenCalledOnce()
})

// Gemini provider. fetch is always mocked: no test touches the network.
const key = 'AIzaSy-TEST-KEY-1234567890'
const geminiUrl = 'https://generativelanguage.googleapis.com/v1beta/openai'
async function useGemini(apiKey: string | undefined | null = key) {
  await stop()
  fetchRuntime.mockReset()
  fetchRuntime.mockImplementation(async (target, init) => {
    if (String(target).includes('/models/')) return json({ id: `models/${config.geminiModel}`, object: 'model' })
    const request = JSON.parse(String(init?.body))
    return json({ choices: [{ message: { content: request.messages[0].content.includes('For this decision ONLY') ? '{"reaction":null}' : 'Hello from Gemini.' } }] })
  })
  await start({ provider: 'gemini', apiKey: apiKey ?? undefined })
}
const everything = async (response: Response) => `${await response.text()}${[...response.headers].join(' ')}`
it('checks Gemini status with a bearer-authenticated model GET that generates nothing', async () => {
  await useGemini()
  const response = await fetch(`${url}/api/companion/status`)
  expect(response.status).toBe(200)
  expect(await response.json()).toEqual({ model: config.geminiModel })
  expect(fetchRuntime).toHaveBeenCalledOnce()
  const [target, init] = fetchRuntime.mock.calls[0]
  expect(String(target)).toBe(`${geminiUrl}/models/${config.geminiModel}`)
  expect(init?.method).toBeUndefined()
  expect(init?.body).toBeUndefined()
  expect(init?.redirect).toBe('error')
  expect(init?.headers).toMatchObject({ Authorization: `Bearer ${key}` })
})
it.each([config.geminiModel, `models/${config.geminiModel}`])('accepts the model id %s from Gemini and rejects others', async id => {
  await useGemini()
  fetchRuntime.mockResolvedValueOnce(json({ id }))
  expect((await fetch(`${url}/api/companion/status`)).status).toBe(200)
  fetchRuntime.mockResolvedValueOnce(json({ id: 'models/gemini-other' }))
  const wrong = await fetch(`${url}/api/companion/status`)
  expect(wrong.status).toBe(502)
  expect(await errorText(wrong)).toContain('did not confirm')
})
it('sends Gemini chat to the fixed OpenAI-compatible endpoint with minimal reasoning and token headroom', async () => {
  await useGemini()
  const response = await post({ ...chat, character: 'quip' })
  expect(response.status).toBe(200)
  expect(await response.json()).toEqual({ text: 'Hello from Gemini.', model: config.geminiModel })
  const [target, init] = fetchRuntime.mock.calls[0]
  expect(String(target)).toBe(`${geminiUrl}/chat/completions`)
  expect(init?.method).toBe('POST')
  expect(init?.redirect).toBe('error')
  expect(init?.headers).toEqual({ 'Content-Type': 'application/json', Authorization: `Bearer ${key}` })
  const payload = JSON.parse(String(init?.body))
  expect(payload).toMatchObject({ model: config.geminiModel, stream: false, reasoning_effort: 'minimal', max_tokens: config.chatTokens + config.thinkingHeadroomTokens })
  expect(payload).not.toHaveProperty('response_format')
  expect(JSON.stringify(payload)).not.toContain(key)
  expect(payload.messages[1]).toEqual({ role: 'user', content: 'Hello' })
})
it('adds the headroom to every Gemini request kind, including the format correction', async () => {
  await useGemini()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  expect((await post(tictactoe)).status).toBe(200)
  const commentary = JSON.parse(String(fetchRuntime.mock.calls[0][1]?.body))
  expect(commentary.max_tokens).toBe(config.commentaryTokens + config.thinkingHeadroomTokens)
  fetchRuntime.mockResolvedValueOnce(json({ choices: [{ message: { content: 'not json' } }] }))
  fetchRuntime.mockResolvedValueOnce(json({ choices: [{ message: { content: '{"reaction":"Nice."}' } }] }))
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(Date.now() + config.speechIntervalMs)
  const reviewed = await post(review)
  expect(await reviewed.json()).toEqual({ reaction: 'Nice.', model: config.geminiModel })
  expect(fetchRuntime).toHaveBeenCalledTimes(3)
  for (const call of fetchRuntime.mock.calls.slice(1)) expect(JSON.parse(String(call[1]?.body))).toMatchObject({ max_tokens: config.reactionTokens + config.thinkingHeadroomTokens, reasoning_effort: 'minimal' })
})
it.each([null, '', '   '])('fails with 503 and no outbound request when the Gemini key is missing (%j)', async missing => {
  await useGemini(missing)
  for (const response of [await fetch(`${url}/api/companion/status`), await post()]) {
    expect(response.status).toBe(503)
    const message = await errorText(response)
    expect(message).toContain('GEMINI_API_KEY')
    expect(message).toContain('.env.local')
    expect(message).toContain('restart')
  }
  expect(fetchRuntime).not.toHaveBeenCalled()
})
it.each([
  [400, 502, 'rejected the API key'], [401, 502, 'rejected the API key'], [403, 502, 'rejected the API key'],
  [404, 502, 'unavailable'], [429, 429, 'quota or rate limit'], [500, 503, 'temporarily unavailable'], [503, 503, 'temporarily unavailable'],
])('maps Gemini HTTP %i to a helpful message without echoing the upstream body or key', async (upstream, expected, text) => {
  await useGemini()
  for (const call of [() => fetch(`${url}/api/companion/status`), () => post()]) {
    fetchRuntime.mockResolvedValueOnce(new Response(JSON.stringify({ error: { message: `API key ${key} is invalid` } }), { status: upstream }))
    const response = await call()
    expect(response.status).toBe(expected)
    const body = await everything(response)
    expect(body).toContain(text)
    expect(body).not.toContain(key)
    expect(body).not.toContain('is invalid')
  }
})
it('never returns or logs the key when the network layer fails with a message containing it', async () => {
  await useGemini()
  const log = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  fetchRuntime.mockRejectedValueOnce(new Error(`connect failed with Authorization: Bearer ${key}`))
  const response = await fetch(`${url}/api/companion/status`)
  expect(response.status).toBe(503)
  const body = await everything(response)
  expect(body).toContain('Gemini is unreachable')
  expect(body).not.toContain(key)
  expect([...log.mock.calls, ...error.mock.calls].flat().join(' ')).not.toContain(key)
  fetchRuntime.mockResolvedValueOnce(new Response(`{"choices":[{"message":{"content":"${key}"}}`, { headers: { 'Content-Type': 'application/json' } }))
  const malformed = await post()
  expect(malformed.status).toBe(503)
  expect(await everything(malformed)).not.toContain(key)
})
it('keeps the request guards for Gemini and never accepts a browser-supplied target', async () => {
  await useGemini()
  expect((await post(chat, { Origin: 'https://example.com' })).status).toBe(403)
  expect((await post({ ...chat, baseUrl: 'https://example.com', model: 'x' })).status).toBe(400)
  expect((await fetch(`${url}/api/companion/forward?url=https://example.com`)).status).toBe(404)
  expect((await post()).status).toBe(200)
  expect((await post()).status).toBe(429)
  expect(fetchRuntime).toHaveBeenCalledOnce()
  expect(String(fetchRuntime.mock.calls[0][0]).startsWith(`${geminiUrl}/`)).toBe(true)
})

// Thought of the day.
const today = () => new Date().toISOString().slice(0, 10)
const shifted = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)
const thought = (query = `?date=${today()}`) => fetch(`${url}/api/companion/thought${query}`, { headers: { Origin: url } })
const completion = (content: string) => json({ choices: [{ message: { content } }] })
it.each(['', '?date=', '?date=2030-02-30', '?date=2030-13-01', '?date=tomorrow', '?date=2030-1-1', `?date=${shifted(3)}`, `?date=${shifted(-3)}`,
  `?date=${today()}&x=1`, `?date=${today()}&date=${today()}`, `?day=${today()}`])('rejects the thought request %j before contacting a model', async query => {
  await useGemini()
  const response = await thought(query)
  expect(response.status).toBe(400)
  expect(fetchRuntime).not.toHaveBeenCalled()
})
it('accepts dates within one day of the server date and writes a server-composed prompt with no user data', async () => {
  await useGemini()
  for (const date of [shifted(-1), today(), shifted(1)]) {
    const response = await thought(`?date=${date}`)
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ text: 'Hello from Gemini.', model: config.geminiModel, date })
  }
  expect(fetchRuntime).toHaveBeenCalledTimes(3)
  const [target, init] = fetchRuntime.mock.calls[0]
  expect(String(target)).toBe(`${geminiUrl}/chat/completions`)
  expect(init?.headers).toMatchObject({ Authorization: `Bearer ${key}` })
  const payload = JSON.parse(String(init?.body))
  expect(payload).toMatchObject({ reasoning_effort: 'minimal', max_tokens: config.thoughtTokens + config.thinkingHeadroomTokens, stream: false })
  expect(payload.messages).toHaveLength(2)
  expect(payload.messages[0].content).toContain(`at most ${config.thoughtChars} characters`)
  expect(payload.messages[0].content).toContain('no quotation marks')
  expect(payload.messages[1].content).toMatch(/^Date: \d{4}-\d{2}-\d{2}\. Topic: [^.]+\. Write today's thought\.$/)
  expect(composeThoughtTopics()).toBeGreaterThan(1)
})
function composeThoughtTopics() {
  return new Set(Array.from({ length: 40 }, (_, i) => composeThought(`2030-01-${String(i % 28 + 1).padStart(2, '0')}`)[1].content.split('Topic: ')[1])).size
}
it('caches a thought per date in memory and serves repeats without another request', async () => {
  await useGemini()
  expect((await thought()).status).toBe(200)
  expect(await (await thought()).json()).toMatchObject({ text: 'Hello from Gemini.', date: today() })
  expect(fetchRuntime).toHaveBeenCalledOnce()
  await thought(`?date=${shifted(1)}`)
  expect(fetchRuntime).toHaveBeenCalledTimes(2)
})
it('shares one in-flight generation, and one caller disconnecting does not break the others', async () => {
  await useGemini()
  let release!: () => void
  let started!: () => void
  const upstreamStarted = new Promise<void>(resolve => { started = resolve })
  fetchRuntime.mockImplementationOnce(() => new Promise<Response>(resolve => {
    release = () => resolve(completion('Shared thought.'))
    started()
  }))
  const gone = new AbortController()
  const first = fetch(`${url}/api/companion/thought?date=${today()}`, { signal: gone.signal }).catch(() => null)
  await upstreamStarted
  const second = thought()
  const third = thought()
  await new Promise(resolve => setTimeout(resolve, 20))
  gone.abort()
  await first
  await new Promise(resolve => setTimeout(resolve, 20))
  release()
  for (const response of [await second, await third]) {
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ text: 'Shared thought.', model: config.geminiModel, date: today() })
  }
  expect(fetchRuntime).toHaveBeenCalledOnce()
})
it('does not cache failures, cools down after one, then tries again', async () => {
  await useGemini()
  vi.useFakeTimers({ toFake: ['Date'] })
  fetchRuntime.mockResolvedValueOnce(new Response('{}', { status: 500 }))
  const failed = await thought()
  expect(failed.status).toBe(503)
  expect(await errorText(failed)).toContain('temporarily unavailable')
  const cooling = await thought()
  expect(cooling.status).toBe(503)
  expect(fetchRuntime).toHaveBeenCalledOnce()
  vi.setSystemTime(Date.now() + config.thoughtFailureCooldownMs + 1)
  const retried = await thought()
  expect(retried.status).toBe(200)
  expect(fetchRuntime).toHaveBeenCalledTimes(2)
  expect(await (await thought()).json()).toMatchObject({ text: 'Hello from Gemini.' })
  expect(fetchRuntime).toHaveBeenCalledTimes(2)
})
it('makes no request without a Gemini key', async () => {
  await useGemini(null)
  const response = await thought()
  expect(response.status).toBe(503)
  expect(await errorText(response)).toContain('GEMINI_API_KEY')
  expect(fetchRuntime).not.toHaveBeenCalled()
})
it('strips wrapping quotes, and rejects an over-long thought instead of cutting it', async () => {
  await useGemini()
  fetchRuntime.mockResolvedValueOnce(completion('“"Rest is a tiny superpower."”'))
  expect(await (await thought()).json()).toMatchObject({ text: 'Rest is a tiny superpower.' })
  await useGemini()
  fetchRuntime.mockResolvedValueOnce(completion('x'.repeat(config.thoughtChars + 1)))
  const long = await thought()
  expect(long.status).toBe(502)
  expect(await errorText(long)).toContain('too long')
  expect(cleanThought('x'.repeat(config.thoughtChars))).toHaveLength(config.thoughtChars)
  expect(() => cleanThought('""')).toThrow()
})
it('does not hold the companion generation lock or use its rate limits', async () => {
  await useGemini()
  let release!: () => void
  let started!: () => void
  const upstreamStarted = new Promise<void>(resolve => { started = resolve })
  fetchRuntime.mockImplementationOnce(() => new Promise<Response>(resolve => { release = () => resolve(completion('Chat reply.')); started() }))
  const chatting = post()
  await upstreamStarted
  expect((await thought()).status).toBe(200)
  release()
  expect((await chatting).status).toBe(200)
  expect((await thought(`?date=${shifted(1)}`)).status).toBe(200)
  expect((await post(review)).status).toBe(200)
})
it('keeps the host and origin guards on the thought route', async () => {
  await useGemini()
  expect((await fetch(`${url}/api/companion/thought?date=${today()}`, { headers: { Origin: 'https://example.com' } })).status).toBe(403)
  expect((await fetch(`${url}/api/companion/thought?date=${today()}`, { method: 'POST' })).status).toBe(404)
  expect(fetchRuntime).not.toHaveBeenCalled()
})
it('writes the thought with the local model when the provider is local', async () => {
  await stop()
  fetchRuntime.mockReset()
  fetchRuntime.mockResolvedValue(completion('A local thought.'))
  await start({ provider: 'local' })
  const response = await thought()
  expect(await response.json()).toEqual({ text: 'A local thought.', model: config.modelId, date: today() })
  expect(fetchRuntime.mock.calls[0][0]).toBe(`${config.runtimeUrl}/v1/chat/completions`)
  expect(JSON.parse(String(fetchRuntime.mock.calls[0][1]?.body)).max_tokens).toBe(config.thoughtTokens)
})
