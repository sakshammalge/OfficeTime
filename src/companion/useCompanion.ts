import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { activeModel, companionConfig as config, providerLabel } from '../../companion.config'
import { defaultPreferences, isObject, parsePreferences, preferenceKey, reactionDuration, themeCharacters, timerStage, trimHistory } from './dialogue'
import type { CharacterId, DialogueRequest, GameResult, PlayMoment, Preferences, Turn } from './dialogue'
import { createActivityFeed } from './activity'
import type { ActivityFeed, ReviewContext, SiteContext } from './activity'
import type { Timer } from '../lib/state'

export type CompanionProps = {
  timer: Timer | null
  now: number
  suppressed: boolean
  resultOnly: boolean
  result: GameResult | null
  moment?: { id: number; moment: PlayMoment } | null
  activity?: ActivityFeed
  site?: SiteContext
}
function loadPreferences() {
  try { return { preferences: parsePreferences(localStorage.getItem(preferenceKey)), error: '' } }
  catch (error) { return { preferences: { ...defaultPreferences }, error: `Could not restore companion settings: ${error instanceof Error ? error.message : String(error)}` } }
}
class InvalidReactionError extends Error {}
class BusyError extends Error {}
class DailyLimitError extends Error {}
const resultEvents: readonly string[] = ['win', 'loss', 'draw']
async function responseData(response: Response) {
  if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('The local bridge is unavailable. Use npm run dev or npm run preview, then Retry connection.')
  const data: unknown = await response.json()
  if (!isObject(data)) throw new Error('Invalid response from the local bridge. Retry connection.')
  if (!response.ok) {
    const message = typeof data.error === 'string' ? data.error : `Local bridge returned HTTP ${response.status}. Retry connection.`
    if (data.code === 'invalid_reaction') throw new InvalidReactionError(message)
    if (data.code === 'busy' || data.code === 'rate_limited') throw new BusyError(message)
    if (data.code === 'daily_limit') throw new DailyLimitError(message)
    throw new Error(message)
  }
  return data
}
export function useCompanion({ timer, now, suppressed, resultOnly, result, moment, activity, site = { game: null, theme: 'anime', sound: false } }: CompanionProps) {
  const [loaded] = useState(loadPreferences)
  const [feed] = useState(() => activity ?? createActivityFeed())
  const [preferences, setPreferences] = useState(loaded.preferences)
  const [storageError, setStorageError] = useState(loaded.error)
  const [connection, setConnection] = useState<'disconnected' | 'checking' | 'ready' | 'error'>('disconnected')
  const [error, setError] = useState('')
  // True when the last error came from an automatic connection check, so it shows in the panel, not over the page.
  const [quietError, setQuietError] = useState(false)
  const [pending, setPending] = useState(false)
  const [reviewing, setReviewing] = useState(false)
  const [bubble, setBubble] = useState('')
  const [bubbleKind, setBubbleKind] = useState<'review' | 'commentary'>('review')
  const [flush, setFlush] = useState(0)
  const [bubbleHeld, setBubbleHeld] = useState(false)
  const [open, setOpen] = useState(false)
  const [histories, setHistories] = useState<Record<CharacterId, Turn[]>>({ rukai: [], quip: [], desmond: [], 'satoru-gojo': [], deadpool: [], 'michael-scott': [] })
  const historiesRef = useRef(histories)
  const recentReactions = useRef<Record<CharacterId, string[]>>({ rukai: [], quip: [], desmond: [], 'satoru-gojo': [], deadpool: [], 'michael-scott': [] })
  const mounted = useRef(false)
  const ready = useRef(false)
  const epoch = useRef(0)
  const abort = useRef<AbortController | null>(null)
  const busy = useRef<'chat' | 'review' | 'commentary' | 'status' | null>(null)
  const pendingMoment = useRef<PlayMoment | null>(null)
  // Set when the server's daily budget is spent: no automatic requests until this UTC midnight (or a page reload).
  const restingUntil = useRef(0)
  const momentTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const lastCommentary = useRef(-Infinity)
  const lastManual = useRef(-Infinity)
  const lastReview = useRef(-Infinity)
  const lastSpoken = useRef(-Infinity)
  const cursor = useRef(0)
  const lastTimer = useRef('')
  const lastResult = useRef(result?.id)
  const stage = timerStage(timer, now)
  // The visual theme alone decides who sits on the desk; each character keeps a separate chat.
  const character = themeCharacters[site.theme]
  const currentHistory = histories[character]
  const context: ReviewContext = { ...site, stage, remainingSeconds: !timer || stage === 'unset' ? null : stage === 'complete' ? 0 : Math.max(1, Math.ceil((timer.deadline - now) / 1000)) }
  const timerSignature = timer ? `${timer.id}:${context.remainingSeconds}` : ''

  function invalidate() {
    epoch.current++
    abort.current?.abort()
    abort.current = null
    busy.current = null
    pendingMoment.current = null
    clearTimeout(momentTimer.current)
    momentTimer.current = undefined
  }
  function cancel() {
    invalidate()
    setPending(false)
    setReviewing(false)
    if (connection === 'checking') setConnection(ready.current ? 'ready' : 'disconnected')
  }
  function forgetPendingActivity() {
    cursor.current = feed.cursor()
    lastTimer.current = timerSignature
  }
  const resetActivityForTransition = useEffectEvent(forgetPendingActivity)
  // Cancels in-flight work and clears its visible state, so nothing from before a transition can arrive after it.
  function resetTransientState() {
    invalidate()
    setPending(false)
    setReviewing(false)
    setBubble('')
    setBubbleHeld(false)
    setError('')
    setConnection(current => current === 'checking' ? 'disconnected' : current)
  }
  const resetForTransition = useEffectEvent(resetTransientState)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      invalidate()
      // A check cut short by unmounting (or StrictMode's simulated unmount) must not leave 'checking' behind.
      setConnection(current => current === 'checking' ? 'disconnected' : current)
    }
  }, [])
  useLayoutEffect(() => {
    feed.setSuppressed(suppressed)
    resetActivityForTransition()
    // oxlint-disable-next-line react/set-state-in-effect -- Cancel external work before a privacy or preference transition paints.
    resetForTransition()
    if (suppressed || preferences.hidden) setOpen(false)
  }, [suppressed, resultOnly, preferences.hidden, feed])
  // A new theme brings a new character. Public activity is kept, so the theme change itself can be noticed.
  useLayoutEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- Cancel the previous character's work before the new one paints.
    resetForTransition()
  }, [character])
  useLayoutEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- Close the prior chat when the public/private game mode changes.
    setOpen(false)
  }, [resultOnly])
  const autoConnect = useEffectEvent(() => { void connect(true) })
  // Gemini connects by itself (a status check generates nothing). Only from 'disconnected': an error waits for Retry.
  useEffect(() => {
    if (config.provider === 'gemini' && connection === 'disconnected' && !suppressed && !preferences.hidden) autoConnect()
  }, [connection, suppressed, preferences.hidden])
  useEffect(() => {
    try { localStorage.setItem(preferenceKey, JSON.stringify(preferences)) }
    catch (error) {
      // oxlint-disable-next-line react/set-state-in-effect -- Surface an external storage synchronization failure.
      setStorageError(`Companion settings cannot be saved: ${error instanceof Error ? error.message : String(error)}. This session still works.`)
    }
  }, [preferences])
  useEffect(() => {
    if (!bubble || bubbleHeld) return
    const timeout = setTimeout(() => setBubble(''), reactionDuration(bubble))
    return () => clearTimeout(timeout)
  }, [bubble, bubbleHeld])

  function changePreferences(change: Partial<Preferences>) {
    if (Object.keys(change).length === 1 && change.muted !== undefined) {
      if (busy.current === 'review') cancel()
      forgetPendingActivity()
    } else cancel()
    if (change.hidden !== undefined) feed.record({ kind: 'interface', action: change.hidden ? 'companion-hidden' : 'companion-restored' })
    if (change.muted !== undefined) feed.record({ kind: 'interface', action: change.muted ? 'reactions-muted' : 'reactions-unmuted' })
    setBubble('')
    setPreferences(current => ({ ...current, ...change }))
  }
  function closeChat() {
    if (busy.current !== 'review') cancel()
    setOpen(false)
    setPreferences(current => ({ ...current, minimized: true }))
    feed.record({ kind: 'interface', action: 'companion-closed' })
  }
  async function connect(auto = false) {
    if (suppressed || preferences.hidden) return
    invalidate()
    setPending(false)
    setReviewing(false)
    const owner = epoch.current
    const controller = new AbortController()
    abort.current = controller
    busy.current = 'status'
    ready.current = false
    setConnection('checking')
    setError('')
    setQuietError(false)
    let timedOut = false
    const timeout = setTimeout(() => { timedOut = true; controller.abort() }, config.statusTimeoutMs + 1000)
    try {
      const data = await responseData(await fetch('/api/companion/status', { signal: controller.signal }))
      if (typeof data.model !== 'string' || data.model !== activeModel) throw new Error('The local bridge reported an unexpected model. Check companion.config.ts.')
      if (owner !== epoch.current || !mounted.current) return
      ready.current = true
      forgetPendingActivity()
      feed.record({ kind: 'interface', action: 'connection-checked' })
      setConnection('ready')
    } catch (error) {
      if (owner !== epoch.current || !mounted.current) return
      ready.current = false
      setConnection('error')
      setQuietError(auto)
      setError(timedOut ? (config.provider === 'gemini' ? 'Connection check timed out. Check your internet connection, then retry.' : 'Connection check timed out. Start Toolkit and load the cached model, then retry.') : error instanceof Error ? error.message : String(error))
    } finally {
      clearTimeout(timeout)
      if (owner === epoch.current && mounted.current) { busy.current = null; abort.current = null }
    }
  }
  async function generate(request: DialogueRequest) {
    if (suppressed || preferences.hidden || !ready.current) return false
    if (request.kind === 'chat' && resultOnly) return false
    if (request.kind === 'chat' && busy.current === 'review') cancel()
    if (busy.current) return false
    invalidate()
    const owner = epoch.current
    const controller = new AbortController()
    abort.current = controller
    busy.current = request.kind
    setPending(request.kind === 'chat')
    setReviewing(request.kind === 'review')
    setError('')
    let timedOut = false
    const timeout = setTimeout(() => { timedOut = true; controller.abort() }, config.requestTimeoutMs + 1000)
    try {
      const data = await responseData(await fetch('/api/companion/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request), signal: controller.signal,
      }))
      if (data.model !== activeModel) throw new Error('The local bridge returned an unexpected model. Retry connection.')
      if (request.kind === 'chat' && (typeof data.text !== 'string' || !data.text.trim() || data.text.length > config.chatChars)) throw new Error('The local bridge returned invalid dialogue. Retry connection.')
      if (request.kind === 'commentary' && (typeof data.text !== 'string' || !data.text.trim() || data.text.length > config.commentaryChars)) throw new InvalidReactionError('The local bridge returned invalid commentary.')
      if (request.kind === 'review' && data.reaction !== null && (typeof data.reaction !== 'string' || !data.reaction.trim() || data.reaction.length > config.reactionChars)) throw new Error('The local bridge returned an invalid reaction decision. Retry connection.')
      if (owner !== epoch.current || !mounted.current) return false
      if (request.kind === 'chat' && typeof data.text === 'string') {
        const history = trimHistory([...request.history, { role: 'user', content: request.input }, { role: 'assistant', content: data.text }])
        historiesRef.current = { ...historiesRef.current, [request.character]: history }
        setHistories(historiesRef.current)
      } else if (typeof data.reaction === 'string') {
        lastSpoken.current = Date.now()
        recentReactions.current[request.character] = [...recentReactions.current[request.character], data.reaction].slice(-config.recentReactions)
        setBubbleHeld(false)
        setBubbleKind('review')
        setBubble(data.reaction)
      } else if (request.kind === 'commentary' && typeof data.text === 'string') {
        lastSpoken.current = Date.now()
        setBubbleHeld(false)
        setBubbleKind('commentary')
        setBubble(data.text)
      }
      return true
    } catch (error) {
      if (owner !== epoch.current || !mounted.current) return false
      if (error instanceof BusyError) return false
      if (error instanceof DailyLimitError) {
        restingUntil.current = (Math.floor(Date.now() / 86_400_000) + 1) * 86_400_000
        pendingMoment.current = null
        if (request.kind === 'chat') setError(error.message)
        return false
      }
      if (request.kind === 'commentary' && error instanceof InvalidReactionError) {
        setError(`${error.message} Manual chat is still available.`)
        return false
      }
      if (request.kind === 'review' && error instanceof InvalidReactionError) {
        setError(`${error.message} The format correction also failed. Manual chat is still available; automatic reviews will retry on new activity.`)
        return false
      }
      ready.current = false
      setConnection('error')
      setError(timedOut ? `${providerLabel} timed out. Retry connection, then resend your message.` : error instanceof Error ? error.message : String(error))
      return false
    } finally {
      clearTimeout(timeout)
      if (owner === epoch.current && mounted.current) {
        busy.current = null
        abort.current = null
        setPending(false)
        setReviewing(false)
        if (pendingMoment.current) setFlush(count => count + 1)
      }
    }
  }
  async function send(input: string) {
    const trimmed = input.trim()
    if (!trimmed || input.length > config.inputChars) { setError(`Enter 1-${config.inputChars} characters.`); return false }
    if (Date.now() - lastManual.current < config.manualIntervalMs) { setError('Please wait three seconds between messages.'); return false }
    if (!ready.current) { setError(`Connect to ${config.provider === 'gemini' ? 'Gemini' : 'the local model'} before sending.`); return false }
    lastManual.current = Date.now()
    feed.record({ kind: 'interface', action: 'chat-sent' })
    return generate({ character, kind: 'chat', input: trimmed, history: historiesRef.current[character], stage })
  }
  const review = useEffectEvent(() => {
    const time = Date.now()
    if (suppressed || preferences.hidden || preferences.muted || document.hidden || !ready.current || time < restingUntil.current) { forgetPendingActivity(); return }
    if (busy.current || time - lastReview.current < config.reviewIntervalMs || time - lastSpoken.current < config.speechIntervalMs) return
    const batch = feed.read(cursor.current)
    const timerChanged = timerSignature !== lastTimer.current
    if (!batch.activities.length && !timerChanged) return
    cursor.current = batch.cursor
    lastTimer.current = timerSignature
    lastReview.current = time
    void generate({ character, kind: 'review', activities: batch.activities, context, recentReactions: recentReactions.current[character] })
  })
  const playMoment = useEffectEvent((next: PlayMoment) => {
    if (suppressed || preferences.hidden || preferences.muted || document.hidden || !ready.current || Date.now() < restingUntil.current) { pendingMoment.current = null; return }
    if (busy.current === 'review') cancel()
    const wait = config.commentaryIntervalMs - (Date.now() - lastCommentary.current)
    if (busy.current || wait > 0) {
      const held = pendingMoment.current
      if (!held || resultEvents.includes(next.event) || !resultEvents.includes(held.event)) pendingMoment.current = next
      if (!busy.current && momentTimer.current === undefined) {
        momentTimer.current = setTimeout(() => {
          momentTimer.current = undefined
          setFlush(count => count + 1)
        }, wait)
      }
      return
    }
    lastCommentary.current = Date.now()
    void generate({ character, kind: 'commentary', moment: next })
  })
  const momentId = moment?.id
  useEffect(() => {
    if (moment) playMoment(moment.moment)
    // oxlint-disable-next-line react/exhaustive-deps -- Only a new moment id should trigger commentary.
  }, [momentId])
  useEffect(() => {
    const next = pendingMoment.current
    if (!flush || !next || busy.current) return
    pendingMoment.current = null
    playMoment(next)
  }, [flush])
  useEffect(() => {
    const interval = setInterval(() => review(), config.reviewIntervalMs)
    return () => clearInterval(interval)
  }, [])
  useEffect(() => {
    if (!result || lastResult.current === result.id || suppressed || document.hidden) return
    lastResult.current = result.id
    feed.record({ kind: 'result', game: result.game, outcome: result.outcome })
  }, [result, suppressed, feed])
  const onVisibility = useEffectEvent(() => {
    if (document.hidden) { cancel(); setBubble('') }
    feed.clear()
    forgetPendingActivity()
  })
  useEffect(() => {
    const changed = () => onVisibility()
    document.addEventListener('visibilitychange', changed)
    return () => document.removeEventListener('visibilitychange', changed)
  }, [])

  function clearChat() {
    cancel()
    historiesRef.current = { ...historiesRef.current, [character]: [] }
    setHistories(historiesRef.current)
    setBubble('')
    setError('')
    feed.record({ kind: 'interface', action: 'chat-cleared' })
  }
  return {
    character, preferences, storageError, connection, error, quietError, pending, reviewing, bubble, bubbleKind, open, currentHistory, stage,
    changePreferences, connect, send, cancel, clearChat, closeChat, holdReaction: setBubbleHeld,
    dismissReaction: () => { setBubble(''); setBubbleHeld(false); feed.record({ kind: 'interface', action: 'reaction-dismissed' }) },
    toggleChat: () => {
      if (open) { closeChat(); return }
      setPreferences(current => ({ ...current, minimized: false }))
      setOpen(true)
      feed.record({ kind: 'interface', action: 'companion-opened' })
    },
  }
}
