import { randomBytes } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { companionConfig as config } from '../companion.config.ts'
import { isCharacter, isObject, outcomes, publicGames, systemInstruction } from '../src/companion/dialogue.ts'
import type { DialogueRequest, PlayMoment, Turn, WhodunitCategoryId } from '../src/companion/dialogue.ts'
import { gameActions, interfaceActions, metricNames, soloGames } from '../src/companion/activity.ts'
import type { ActivitySummary, ReviewContext } from '../src/companion/activity.ts'
import { questionLabel, whodunitQuestionIds } from '../src/games/whodunit-questions.ts'
import { createAccess } from './access.ts'
import type { AccessOptions } from './access.ts'
import { createLimits, newVisitor, restingMessage } from './limits.ts'
import type { Kind, Visitor } from './limits.ts'

// Fixed in code, never configurable from the browser or the environment.
const geminiBase = 'https://generativelanguage.googleapis.com/v1beta/openai/'
const noKeyMessage = 'Gemini needs an API key. Add GEMINI_API_KEY to .env or .env.local, then restart the dev server.'
export type Provider = 'gemini' | 'local'
export type BridgeOptions = AccessOptions & {
  apiKey?: string; provider?: Provider
  // Public-mode budgets (UTC day). Ignored in loopback mode, which has one trusted visitor and no daily cap.
  dailyLimit?: number; visitorDailyLimit?: number; maxConcurrent?: number; maxVisitors?: number
}
const statusCacheMs = 300_000
const cookieName = 'ec_visitor'

class LocalAIError extends Error {
  status: number
  code?: string
  constructor(message: string, status = 502, code?: string) { super(message); this.status = status; this.code = code }
}
class ReactionDecisionError extends LocalAIError {}
const dailyLimit = () => new LocalAIError(restingMessage, 429, 'daily_limit')
function exact(value: Record<string, unknown>, keys: string[]) {
  return Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
}
function member<T extends string>(values: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && values.some(item => item === value)
}
const ticEvents = ['start', 'player-block', 'player-threat', 'player-fork', 'computer-block', 'computer-threat', 'win', 'loss', 'draw'] as const
const whodunitEvents = ['start', 'big-elimination', 'few-left', 'win', 'loss'] as const
const whodunitCategories = ['bollywood', 'cricketers', 'superheroes', 'sitcoms', 'harry-potter'] as const satisfies readonly WhodunitCategoryId[]
const categoryLabels: Record<WhodunitCategoryId, string> = { bollywood: 'Bollywood', cricketers: 'Cricketers', superheroes: 'Superheroes', sitcoms: 'Sitcoms', 'harry-potter': 'Harry Potter' }
function parseMoment(raw: unknown): PlayMoment {
  if (isObject(raw) && raw.game === 'tictactoe' && exact(raw, ['game', 'event', 'board']) && member(ticEvents, raw.event) &&
    typeof raw.board === 'string' && /^[XO-]{9}$/.test(raw.board)) return { game: 'tictactoe', event: raw.event, board: raw.board }
  if (isObject(raw) && raw.game === 'bollywood' && exact(raw, ['game', 'event', 'category', 'question', 'answer', 'remaining']) &&
    member(whodunitEvents, raw.event) && member(whodunitCategories, raw.category) &&
    (raw.question === null || member(whodunitQuestionIds, raw.question)) && (raw.answer === null || typeof raw.answer === 'boolean') &&
    typeof raw.remaining === 'number' && Number.isSafeInteger(raw.remaining) && raw.remaining >= 0 && raw.remaining <= 40) {
    return { game: 'bollywood', event: raw.event, category: raw.category, question: raw.question, answer: raw.answer, remaining: raw.remaining }
  }
  throw new LocalAIError('Invalid play moment. Only allowlisted public game events are accepted.', 400)
}
export function parseRequest(value: unknown): DialogueRequest {
  if (!isObject(value) || !isCharacter(value.character)) throw new LocalAIError('Choose a valid companion.', 400)
  if (value.kind === 'review' && exact(value, ['character', 'kind', 'activities', 'context', 'recentReactions']) &&
    Array.isArray(value.activities) && value.activities.length <= config.reviewActivities &&
    Array.isArray(value.recentReactions) && value.recentReactions.length <= config.recentReactions &&
    value.recentReactions.every(text => typeof text === 'string' && text.trim() && text.length <= config.reactionChars)) {
    const raw = value.context
    if (!isObject(raw) || !exact(raw, ['game', 'theme', 'sound', 'stage', 'remainingSeconds']) ||
      (raw.game !== null && !member(soloGames, raw.game)) || !member(['anime', 'heroes', 'office'] as const, raw.theme) ||
      typeof raw.sound !== 'boolean' || !member(['unset', 'idle', 'packing', 'leaving', 'complete'] as const, raw.stage) ||
      !(raw.remainingSeconds === null || typeof raw.remainingSeconds === 'number') ||
      (raw.stage === 'unset' ? raw.remainingSeconds !== null : typeof raw.remainingSeconds !== 'number' ||
        !Number.isSafeInteger(raw.remainingSeconds) || raw.remainingSeconds < 0 || raw.remainingSeconds > 1e9 ||
        (raw.stage === 'complete' ? raw.remainingSeconds !== 0 : raw.remainingSeconds === 0))) {
      throw new LocalAIError('Invalid public activity context.', 400)
    }
    const context: ReviewContext = { game: raw.game, theme: raw.theme, sound: raw.sound, stage: raw.stage, remainingSeconds: raw.remainingSeconds }
    const activities: ActivitySummary[] = value.activities.map(item => {
      if (!isObject(item) || !exact(item, ['event', 'count']) || typeof item.count !== 'number' ||
        !Number.isSafeInteger(item.count) || item.count < 1 || item.count > config.activityEntries || !isObject(item.event)) throw new LocalAIError('Invalid activity summary.', 400)
      const event = item.event
      if (event.kind === 'interface' && exact(event, ['kind', 'action']) && member(interfaceActions, event.action)) {
        return { count: item.count, event: { kind: 'interface', action: event.action } }
      }
      if (event.kind === 'result' && exact(event, ['kind', 'game', 'outcome']) && member(publicGames, event.game) && member(outcomes, event.outcome)) {
        return { count: item.count, event: { kind: 'result', game: event.game, outcome: event.outcome } }
      }
      if (event.kind === 'game' && exact(event, ['kind', 'game', 'action', 'metrics']) && member(soloGames, event.game) &&
        member(gameActions, event.action) && isObject(event.metrics) && Object.keys(event.metrics).every(key => member(metricNames, key))) {
        const metrics: Partial<Record<typeof metricNames[number], number>> = {}
        for (const [key, number] of Object.entries(event.metrics)) {
          if (!member(metricNames, key) || typeof number !== 'number' || !Number.isFinite(number) || number < 0 || number > 1e9) throw new LocalAIError('Invalid public game metric.', 400)
          metrics[key] = number
        }
        return { count: item.count, event: { kind: 'game', game: event.game, action: event.action, metrics } }
      }
      throw new LocalAIError('Only allowlisted public activity is accepted. Private play and raw input are excluded.', 400)
    })
    return { character: value.character, kind: 'review', activities, context, recentReactions: value.recentReactions }
  }
  if (value.kind === 'chat' && exact(value, ['character', 'kind', 'input', 'history', 'stage']) &&
    typeof value.input === 'string' && value.input.trim().length > 0 && value.input.length <= config.inputChars &&
    member(['unset', 'idle', 'packing', 'leaving', 'complete'] as const, value.stage) &&
    Array.isArray(value.history) && value.history.length <= config.historyExchanges * 2 && value.history.length % 2 === 0) {
    const history: Turn[] = []
    for (const [index, turn] of value.history.entries()) {
      if (!isObject(turn) || !exact(turn, ['role', 'content']) || turn.role !== (index % 2 === 0 ? 'user' : 'assistant') ||
        typeof turn.content !== 'string' || !turn.content.trim() ||
        turn.content.length > (turn.role === 'user' ? config.inputChars : config.chatChars)) {
        throw new LocalAIError('Conversation history is invalid. Clear chat and retry.', 400)
      }
      history.push({ role: index % 2 === 0 ? 'user' : 'assistant', content: turn.content })
    }
    if (history.reduce((sum, turn) => sum + turn.content.length, 0) > config.historyChars) throw new LocalAIError('Conversation history is too long. Clear chat and retry.', 400)
    return { character: value.character, kind: 'chat', input: value.input.trim(), history, stage: value.stage }
  }
  if (value.kind === 'commentary' && exact(value, ['character', 'kind', 'moment'])) {
    return { character: value.character, kind: 'commentary', moment: parseMoment(value.moment) }
  }
  throw new LocalAIError('Invalid companion request. Only bounded chat and public activity summaries are accepted.', 400)
}
function renderMoment(moment: PlayMoment) {
  if (moment.game === 'tictactoe') {
    const rows = [0, 3, 6].map(start => moment.board.slice(start, start + 3).split('').join(' '))
    return `Tic-tac-toe event: ${moment.event}. The player is X and the computer is O. Board (- is empty):\n${rows.join('\n')}`
  }
  const parts = [`Whodunit (${categoryLabels[moment.category]}) event: ${moment.event}.`]
  if (moment.question !== null) parts.push(`Question asked: ${questionLabel(moment.question) ?? moment.question}.`)
  if (moment.answer !== null) parts.push(`Answer: ${moment.answer ? 'yes' : 'no'}.`)
  parts.push(`Candidates remaining: ${moment.remaining}.`)
  return parts.join(' ')
}
export function composeMessages(request: DialogueRequest) {
  if (request.kind === 'commentary') {
    return [
      { role: 'system', content: `${systemInstruction(request.character, request.kind)}\nYou are playfully rooting for the computer opponent in this game. Reply with one short English sentence, at most ${config.commentaryChars} characters, plain text. Tease warmly; never insult the player, never give hints or strategy, never claim to know the computer's secret.` },
      { role: 'user', content: renderMoment(request.moment) },
    ]
  }
  const context = request.kind === 'chat' ? `Public countdown phase: ${request.stage}.` : `
Decide whether a spontaneous reaction is genuinely worthwhile from this public activity batch. You are allowed and encouraged to stay quiet.
Routine moves, typing, navigation, settings, connecting, and opening/closing chat usually need no comment. Do not reply to chat-sent; manual chat is separate.
Choose interesting, kind observations rather than narrating every action. Avoid repeating recent reactions, distracting the player, or inventing records, effort, emotions, game details, or attendance.
Do not explain game rules or guess why a game ended. Do not discuss finishing work or leaving unless the countdown stage is complete.
The current countdown and public metrics are authoritative. Activity counts aggregate repeated actions; metrics are the latest values, not every intermediate state.
For this decision ONLY, override the plain-dialogue format: output exactly one JSON object with one key.
Silence: {"reaction":null}
Speak: {"reaction":"one or two short sentences, at most ${config.reactionChars} characters"}
No markdown, explanations, analysis, extra keys, or executable actions.`
  return [
    { role: 'system', content: `${systemInstruction(request.character, request.kind)}\n${context}` },
    ...(request.kind === 'chat' ? [...request.history, { role: 'user', content: request.input }] :
      [{ role: 'user', content: JSON.stringify({ context: request.context, activities: request.activities, recentReactions: request.recentReactions }) }]),
  ]
}
export function readDecision(text: string): string | null {
  if (text.length > config.decisionChars) throw new ReactionDecisionError(`The model's reaction decision exceeded ${config.decisionChars} characters.`)
  let value: unknown
  try { value = JSON.parse(text) }
  catch (error) {
    if (!(error instanceof SyntaxError)) throw error
    throw new ReactionDecisionError('The model returned invalid reaction JSON.')
  }
  if (!isObject(value) || !exact(value, ['reaction'])) {
    throw new ReactionDecisionError('The model must return a reaction JSON object with only the reaction key.')
  }
  if (value.reaction !== null && (typeof value.reaction !== 'string' || !value.reaction.trim())) {
    throw new ReactionDecisionError('The model must choose a null reaction or a nonempty reaction string.')
  }
  if (typeof value.reaction === 'string' && value.reaction.length > config.reactionChars) {
    throw new ReactionDecisionError(`The model's reaction exceeded ${config.reactionChars} characters.`)
  }
  return value.reaction === null ? null : value.reaction.trim()
}
function runtimeBase() {
  const url = new URL(config.runtimeUrl)
  if (url.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) ||
    url.username || url.password || url.search || url.hash || url.pathname !== '/') throw new LocalAIError('Configure a loopback-only local runtime URL.', 500)
  return url.origin
}
async function boundedText(response: Response, limit: number) {
  if (!response.body) throw new LocalAIError('The model service returned an empty response.')
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let bytes = 0
  let text = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      bytes += value.byteLength
      if (bytes > limit) throw new LocalAIError('The model service response exceeded its safe size limit.')
      text += decoder.decode(value, { stream: true })
    }
    return text + decoder.decode()
  } finally { await reader.cancel() }
}
export function readCompletion(text: string, contentType: string, limit: number) {
  const content = (value: unknown, delta: boolean) => {
    if (!isObject(value)) throw new LocalAIError('The model service returned a malformed completion.')
    if (value.error || value.Successful === false) throw new LocalAIError('The model service reported a generation error. Retry, or reload the model if it is local.')
    if (!Array.isArray(value.choices) || !isObject(value.choices[0])) throw new LocalAIError('The model service returned no completion choices.')
    const message = value.choices[0][delta ? 'delta' : 'message']
    if (!isObject(message)) throw new LocalAIError('The model service returned an invalid message.')
    if (message.content === undefined || message.content === null) return ''
    if (typeof message.content !== 'string') throw new LocalAIError('The model service returned non-text content.')
    return message.content
  }
  let answer = ''
  if (contentType.includes('text/event-stream')) {
    let done = false
    for (const block of text.replace(/\r\n/g, '\n').split('\n\n')) {
      const data = block.split('\n').filter(line => line.startsWith('data:')).map(line => line.slice(5).trimStart()).join('\n')
      if (!data || done) continue
      if (data === '[DONE]') { done = true; continue }
      answer += content(JSON.parse(data), true)
    }
    if (!done) throw new LocalAIError('The model stream was interrupted. Retry your message.')
  } else if (contentType.includes('application/json')) answer = content(JSON.parse(text), false)
  else throw new LocalAIError('The model service returned an unsupported response format.')
  answer = answer.replace(/<think>[\s\S]*?(?:<\/think>|$)/gi, '').replace(/<\/think>/gi, '').trim()
  if (!answer) throw new LocalAIError('The model produced no final dialogue. Retry your message.')
  return answer.length > limit ? `${answer.slice(0, limit - 3).trimEnd()}...` : answer
}
type Fetch = typeof globalThis.fetch
function requestBody(req: IncomingMessage, signal: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    const cleanup = () => {
      req.off('data', data)
      req.off('end', end)
      req.off('error', fail)
      signal.removeEventListener('abort', aborted)
    }
    const fail = (error: Error) => { cleanup(); req.resume(); reject(error) }
    const aborted = () => fail(new LocalAIError('Companion request was cancelled or timed out.', 408))
    const end = () => { cleanup(); resolve(Buffer.concat(chunks).toString('utf8')) }
    const data = (chunk: Buffer) => {
      size += chunk.byteLength
      if (size > config.bodyBytes) { fail(new LocalAIError('Companion request is too large.', 413)); return }
      chunks.push(chunk)
    }
    if (signal.aborted) { aborted(); return }
    req.on('data', data)
    req.once('end', end)
    req.once('error', fail)
    signal.addEventListener('abort', aborted, { once: true })
  })
}
function geminiFailure(status: number) {
  if (status === 400 || status === 401 || status === 403) return new LocalAIError('Gemini rejected the API key or is not permitting this request. Check GEMINI_API_KEY in .env.local, then restart the dev server.', 502)
  if (status === 404) return new LocalAIError(`Gemini model ${config.geminiModel} is unavailable. Check geminiModel in companion.config.ts.`, 502)
  if (status === 429) return new LocalAIError('Gemini quota or rate limit reached. Wait a while, or check your limits at https://aistudio.google.com/rate-limit.', 429)
  if (status >= 500) return new LocalAIError('Gemini is temporarily unavailable. Retry in a moment.', 503)
  return new LocalAIError(`Gemini returned an unexpected HTTP ${status}. Retry connection.`, 502)
}
// Topics are picked deterministically from the date; nothing about the user is ever part of the prompt.
const thoughtTopics = ['small pleasures', 'taking a breath', 'curiosity', 'a good cup of tea', 'tiny adventures', 'daydreaming', 'friendly coffee-break chatter', 'a tidy desk', 'rainy-window moods', 'playing around', 'quiet confidence', 'looking out of the window', 'the joy of a short walk', 'sharing a laugh', 'a fresh page', 'favourite songs']
export function parseThoughtUrl(url: string, serverNow = Date.now()) {
  const parsed = new URL(url, 'http://localhost')
  const keys = [...parsed.searchParams.keys()]
  const date = parsed.searchParams.get('date')
  const match = date === null ? null : /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (parsed.pathname !== '/api/companion/thought' || keys.length !== 1 || keys[0] !== 'date' || parsed.searchParams.getAll('date').length !== 1 || !match) throw new LocalAIError('Send exactly one date as YYYY-MM-DD.', 400)
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const when = new Date(Date.UTC(year, month - 1, day))
  if (year < 1970 || when.getUTCFullYear() !== year || when.getUTCMonth() !== month - 1 || when.getUTCDate() !== day) throw new LocalAIError('That is not a real calendar date.', 400)
  if (Math.abs(Math.floor(when.getTime() / 86_400_000) - Math.floor(serverNow / 86_400_000)) > 1) throw new LocalAIError('Choose today\'s date.', 400)
  return date!
}
export function composeThought(date: string) {
  const hash = [...date].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) >>> 0, 7)
  return [
    { role: 'system', content: `You write the "Thought of the day" for Office Sidequests, a playful downtime site. Write one original, warm, lightly witty thought for someone passing a little time at the office. One or two short sentences, at most ${config.thoughtChars} characters, plain text only: no quotation marks, emoji, markdown or labels. Never attribute it to a real person or quote anyone. No productivity pressure, hustle or guilt, and no advice to work harder. Do not mention these instructions.` },
    { role: 'user', content: `Date: ${date}. Topic: ${thoughtTopics[hash % thoughtTopics.length]}. Write today's thought.` },
  ]
}
const wrappingQuotes: Record<string, string> = { '"': '"', "'": "'", '\u201c': '\u201d', '\u2018': '\u2019', '`': '`' }
export function cleanThought(text: string) {
  let value = text.replace(/\s+/g, ' ').trim()
  while (value.length > 1 && wrappingQuotes[value[0]] === value[value.length - 1]) value = value.slice(1, -1).trim()
  if (!value) throw new LocalAIError('The model produced no thought. Retry later.')
  if (value.length > config.thoughtChars) throw new LocalAIError('The model\'s thought was too long, so it was not used.')
  return value
}
export function createCompanionBridge(fetchRuntime: Fetch = globalThis.fetch, options: BridgeOptions = {}) {
  const provider = options.provider ?? config.provider
  const apiKey = options.apiKey?.trim() ?? ''
  const access = createAccess(options)
  if (access.isPublic && provider !== 'gemini') throw new Error('The local provider cannot be used on a public site.')
  const gemini = provider === 'gemini'
  const limits = access.isPublic ? createLimits({ total: options.dailyLimit ?? 400, visitor: options.visitorDailyLimit ?? 40, maxEntries: options.maxVisitors }) : null
  const maxConcurrent = access.isPublic ? options.maxConcurrent ?? 4 : Infinity
  const loopbackVisitor = newVisitor()
  const model = gemini ? config.geminiModel : config.modelId
  const label = gemini ? 'Gemini' : 'Local AI'
  const subject = gemini ? 'Gemini' : 'The local model'
  const pending = new Set<AbortController>()
  const thoughts = new Map<string, string>()
  const thoughtsInFlight = new Map<string, Promise<string>>()
  let thoughtFailure: { at: number; error: LocalAIError } | null = null
  let active = 0
  let checked: { at: number; value: { model: string } } | null = null
  let checking: Promise<{ model: string }> | null = null
  async function runtime(path: string, signal: AbortSignal, init?: RequestInit) {
    const response = await fetchRuntime(`${runtimeBase()}${path}`, { ...init, signal, redirect: 'error' })
    if (!response.ok) throw new LocalAIError(`Local runtime returned HTTP ${response.status}. Start the Toolkit agent and reload the configured cached model.`, 503)
    return response
  }
  async function cloud(path: string, signal: AbortSignal, init: RequestInit = {}) {
    const response = await fetchRuntime(new URL(path, geminiBase).href, {
      ...init, signal, redirect: 'error', headers: { ...init.headers, Authorization: `Bearer ${apiKey}` },
    })
    if (!response.ok) {
      // The error body is never read, logged, or returned: it could echo request details.
      void response.body?.cancel().catch(() => {})
      throw geminiFailure(response.status)
    }
    return response
  }
  function callModel(messages: { role: string; content: string }[], tokens: number, signal: AbortSignal) {
    const init = {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(gemini ?
        { model, messages, stream: false, max_tokens: tokens + config.thinkingHeadroomTokens, temperature: 0.7, reasoning_effort: 'minimal' } :
        { model, messages, stream: false, max_tokens: tokens, temperature: 0.7 }),
    }
    return gemini ? cloud('chat/completions', signal, init) : runtime('/v1/chat/completions', signal, init)
  }
  // One shared generation per date. It has its own controller so a disconnecting caller cannot cancel it for the others.
  function thought(date: string) {
    const cached = thoughts.get(date)
    if (cached) return Promise.resolve(cached)
    const running = thoughtsInFlight.get(date)
    if (running) return running
    if (thoughtFailure && Date.now() - thoughtFailure.at < config.thoughtFailureCooldownMs) return Promise.reject(thoughtFailure.error)
    const controller = new AbortController()
    pending.add(controller)
    let timedOut = false
    const timer = setTimeout(() => { timedOut = true; controller.abort() }, config.requestTimeoutMs)
    const promise = (async () => {
      try {
        if (limits && !limits.spendThought()) throw dailyLimit()
        const response = await callModel(composeThought(date), config.thoughtTokens, controller.signal)
        const text = cleanThought(readCompletion(await boundedText(response, config.responseBytes), response.headers.get('content-type') ?? '', config.responseBytes))
        thoughts.set(date, text)
        while (thoughts.size > 4) thoughts.delete(thoughts.keys().next().value!)
        thoughtFailure = null
        return text
      } catch (error) {
        const failure = timedOut ? new LocalAIError(`${label} timed out writing the thought.`, 504) :
          error instanceof LocalAIError ? error :
            error instanceof SyntaxError ? new LocalAIError('Malformed JSON from the model service.') :
              new LocalAIError(gemini ? 'Gemini is unreachable. Check your internet connection.' : `${label} is unavailable.`, 503)
        if (failure.code !== 'daily_limit') thoughtFailure = { at: Date.now(), error: failure }
        throw failure
      } finally {
        clearTimeout(timer)
        pending.delete(controller)
        thoughtsInFlight.delete(date)
      }
    })()
    promise.catch(() => {})
    thoughtsInFlight.set(date, promise)
    return promise
  }
  // Public sites share one upstream model check for a few minutes, so page loads do not each call Google.
  function sharedStatus(signal: AbortSignal) {
    if (!access.isPublic || !gemini) return status(signal)
    if (checked && Date.now() - checked.at < statusCacheMs) return Promise.resolve(checked.value)
    if (!checking) {
      const controller = new AbortController()
      pending.add(controller)
      let timedOut = false
      const timer = setTimeout(() => { timedOut = true; controller.abort() }, config.statusTimeoutMs)
      checking = status(controller.signal).catch(error => { throw timedOut ? new LocalAIError('Gemini timed out. Retry connection, then resend your message.', 504) : error }).then(value => { checked = { at: Date.now(), value }; return value }).finally(() => {
        clearTimeout(timer)
        pending.delete(controller)
        checking = null
      })
      checking.catch(() => {})
    }
    return new Promise<{ model: string }>((resolve, reject) => {
      const stop = () => reject(new LocalAIError('Companion request was cancelled or timed out.', 408))
      if (signal.aborted) { stop(); return }
      signal.addEventListener('abort', stop, { once: true })
      checking!.then(resolve, reject).finally(() => signal.removeEventListener('abort', stop))
    })
  }
  async function status(signal: AbortSignal) {
    if (gemini) {
      const info: unknown = JSON.parse(await boundedText(await cloud(`models/${encodeURIComponent(config.geminiModel)}`, signal), config.responseBytes))
      if (!isObject(info) || (info.id !== config.geminiModel && info.id !== `models/${config.geminiModel}`)) throw new LocalAIError(`Gemini did not confirm model ${config.geminiModel}. Check geminiModel in companion.config.ts.`)
      return { model }
    }
    const standard: unknown = JSON.parse(await boundedText(await runtime('/v1/models', signal), config.responseBytes))
    if (!isObject(standard) || !Array.isArray(standard.data)) throw new LocalAIError('Invalid model inventory from the local runtime.')
    let loaded = standard.data.some(model => isObject(model) && model.id === config.modelId)
    if (!loaded) {
      const toolkit: unknown = JSON.parse(await boundedText(await runtime('/openai/loadedmodels', signal), config.responseBytes))
      if (!Array.isArray(toolkit) || !toolkit.every(model => typeof model === 'string')) throw new LocalAIError('Invalid loaded-model inventory from Toolkit.')
      loaded = toolkit.includes(config.modelId)
    }
    if (!loaded) throw new LocalAIError(`Model not loaded: ${config.modelId}. Load the installed model in Toolkit or use the README load command, then Retry connection.`, 503)
    return { model }
  }
  // A visitor is the client address plus a random HttpOnly cookie id, so one office address can hold many visitors.
  function identify(req: IncomingMessage, res: ServerResponse) {
    const sent = /(?:^|;\s*)ec_visitor=([a-f0-9]{32})(?:;|$)/.exec(req.headers.cookie ?? '')?.[1]
    if (!sent) {
      const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''
      res.setHeader('Set-Cookie', `${cookieName}=${randomBytes(16).toString('hex')}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${secure}`)
    }
    return limits!.visitor(access.clientIp(req), sent ?? '')
  }
  async function handle(req: IncomingMessage, res: ServerResponse, next: () => void) {
    if (!req.url?.startsWith('/api/companion')) { next(); return }
    const reply = (code: number, value: unknown) => {
      if (res.destroyed || res.writableEnded) return
      res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
      res.end(JSON.stringify(value))
    }
    const controller = new AbortController()
    let timedOut = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let owner: Visitor | null = null
    const cancel = () => controller.abort()
    try {
      const refusal = access.check(req)
      if (refusal) throw new LocalAIError(refusal, 403)
      const isStatus = req.method === 'GET' && req.url === '/api/companion/status'
      const isChat = req.method === 'POST' && req.url === '/api/companion/chat'
      const isThought = req.method === 'GET' && req.url.split('?')[0] === '/api/companion/thought'
      if (!isStatus && !isChat && !isThought) throw new LocalAIError('Unknown companion route or method.', 404)
      if (gemini && !apiKey) throw new LocalAIError(noKeyMessage, 503)
      const visitor = limits ? identify(req, res) : loopbackVisitor
      req.on('aborted', cancel)
      res.on('close', cancel)
      pending.add(controller)
      timer = setTimeout(() => { timedOut = true; controller.abort() }, isStatus ? config.statusTimeoutMs : config.requestTimeoutMs)
      if (isThought) {
        const date = parseThoughtUrl(req.url)
        reply(200, { text: await thought(date), model, date })
        return
      }
      if (isStatus) { reply(200, await sharedStatus(controller.signal)); return }
      if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') throw new LocalAIError('Send a JSON companion request.', 415)
      const raw = await requestBody(req, controller.signal)
      const request = parseRequest(JSON.parse(raw))
      const now = Date.now()
      const rested = request.kind === 'review' && (now - visitor.lastReview < config.reviewIntervalMs || now - visitor.lastSpoken < config.speechIntervalMs)
      if (request.kind === 'commentary' && (visitor.generating || active >= maxConcurrent || now - visitor.lastCommentary < config.commentaryIntervalMs)) {
        throw new LocalAIError(`${subject} is busy. Commentary was skipped.`, 429, 'busy')
      }
      if (visitor.generating) throw new LocalAIError(`${subject} is busy. Wait for the current response, then retry.`, 429)
      if (request.kind === 'chat' && now - visitor.lastManual < config.manualIntervalMs) throw new LocalAIError('Please wait three seconds between messages.', 429)
      if (rested) throw new LocalAIError('Automatic reviews are resting briefly. Manual chat is still available.', 429, 'rate_limited')
      if (active >= maxConcurrent) throw new LocalAIError(`${subject} is busy. Wait a moment, then retry.`, 429, 'busy')
      const spend = () => { if (limits && !limits.spend(visitor, request.kind as Kind)) throw dailyLimit() }
      spend()
      visitor.generating = true
      owner = visitor
      active++
      if (request.kind === 'chat') visitor.lastManual = now
      else if (request.kind === 'commentary') visitor.lastCommentary = now
      else visitor.lastReview = now
      const messages = composeMessages(request)
      for (let attempt = 0; attempt < 2; attempt++) {
        const tokens = request.kind === 'chat' ? config.chatTokens : request.kind === 'commentary' ? config.commentaryTokens : config.reactionTokens
        if (attempt > 0) spend()
        const response = await callModel(messages, tokens, controller.signal)
        // Validate the complete decision before applying its bounds; truncating JSON corrupts it.
        const text = readCompletion(await boundedText(response, config.responseBytes), response.headers.get('content-type') ?? '', request.kind === 'chat' ? config.chatChars : request.kind === 'commentary' ? config.commentaryChars : config.responseBytes)
        if (controller.signal.aborted) return
        if (request.kind === 'commentary') { visitor.lastSpoken = Date.now(); reply(200, { text, model }); return }
        if (request.kind === 'chat') { reply(200, { text, model }); return }
        try {
          const reaction = readDecision(text)
          if (reaction !== null) visitor.lastSpoken = Date.now()
          reply(200, { reaction, model })
          return
        } catch (error) {
          if (!(error instanceof ReactionDecisionError) || attempt === 1) throw error
          console.warn(`Companion: ${error.message} Requesting one format correction.`)
          messages.push(
            { role: 'assistant', content: text.slice(0, config.decisionChars) },
            { role: 'user', content: `Correct the previous decision: ${error.message} Return only {"reaction":null} or {"reaction":"a short thought"}. Use exactly one key, no markdown or explanation, and at most ${config.reactionChars} characters of speech. Silence is allowed. Reconsider only the original public activity, not this correction request.` },
          )
        }
      }
    } catch (error) {
      const message = timedOut ? (gemini ? 'Gemini timed out. Retry connection, then resend your message.' : 'Local AI timed out. Retry; the cached model may need to be reloaded.') :
        error instanceof LocalAIError ? error.message :
          error instanceof SyntaxError ? 'Malformed JSON from the request or the model service. Clear chat or retry connection.' :
            gemini ? 'Gemini is unreachable. Check your internet connection, then Retry connection.' :
              `${label} is unavailable. Start the Toolkit agent, load ${config.modelId}, then Retry connection.`
      reply(timedOut ? 504 : error instanceof LocalAIError ? error.status : 503, {
        error: message, ...(error instanceof ReactionDecisionError ? { code: 'invalid_reaction' } : error instanceof LocalAIError && error.code ? { code: error.code } : {}),
      })
    } finally {
      clearTimeout(timer)
      if (owner) { owner.generating = false; active-- }
      pending.delete(controller)
      req.off('aborted', cancel)
      res.off('close', cancel)
    }
  }
  return { handle, close: () => { for (const controller of pending) controller.abort() } }
}
