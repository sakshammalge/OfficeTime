import { useCallback, useEffect, useRef, useState } from 'react'
import type { MouseEvent, PointerEvent } from 'react'
import { HowToPlay, Metric, ResultCard } from './shared'
import type { GameProps } from './shared'
import './skill.css'

type Phase = 'ready' | 'waiting' | 'go' | 'result' | 'early' | 'hidden'
const SERIES = 5
const messages: Record<Phase, { title: string; detail: string }> = {
  ready: { title: 'Find your focus', detail: 'Tap to start your attempt' },
  waiting: { title: 'Wait for GO…', detail: 'Not yet. Let the signal come to you.' },
  go: { title: 'GO!', detail: 'Tap now!' },
  result: { title: 'Quick thinking!', detail: 'Tap to try another round' },
  early: { title: 'A little too eager', detail: 'False start — no record saved. Tap to retry.' },
  hidden: { title: 'Let’s try that again', detail: 'Page hidden: attempt invalidated. Tap to retry.' },
}
const icons: Record<Phase, string> = { ready: '◎', waiting: '✋', go: '⚡', result: '✓', early: '✕', hidden: '↻' }
const tier = (ms: number) => ms < 220 ? 'Lightning quick' : ms < 270 ? 'Sharp reflexes' : ms < 340 ? 'Nice and steady' : 'Warming up'

export function Reaction({ bests, onRecord, onActive, onComplete, onActivity, onReplay, onExit }: GameProps) {
  const [phase, setPhase] = useState<Phase>('ready')
  const phaseRef = useRef<Phase>('ready')
  const [times, setTimes] = useState<number[]>([])
  const [falseStarts, setFalseStarts] = useState(0)
  const [newBest, setNewBest] = useState(false)
  const goAt = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pressed = useRef(false)
  const summary = useRef<HTMLDivElement>(null)
  const done = times.length >= SERIES
  const last = times.at(-1)
  const average = done ? Math.round(times.reduce((sum, time) => sum + time, 0) / SERIES) : null
  const cancel = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current)
    timer.current = null
  }, [])
  const commit = useCallback((next: Phase) => {
    phaseRef.current = next
    setPhase(next)
  }, [])
  useEffect(() => {
    onActive(false)
    function hide() {
      if (document.hidden && (phaseRef.current === 'waiting' || phaseRef.current === 'go')) {
        cancel()
        commit('hidden')
        onActive(false)
      }
    }
    document.addEventListener('visibilitychange', hide)
    return () => { cancel(); document.removeEventListener('visibilitychange', hide); onActive(false) }
  }, [cancel, commit, onActive])
  useEffect(() => {
    if (done) summary.current?.querySelector('button')?.focus({ preventScroll: true })
  }, [done])

  function tap() {
    if (document.hidden) {
      cancel()
      commit('hidden')
      onActive(false)
      return
    }
    const current = phaseRef.current
    if (current === 'waiting') {
      onActivity?.({ kind: 'game', game: 'reaction', action: 'false-start', metrics: {} })
      cancel()
      setFalseStarts(count => count + 1)
      commit('early')
      onActive(false)
    } else if (current === 'go') {
      const time = Math.max(1, Math.round(performance.now() - goAt.current))
      onActivity?.({ kind: 'game', game: 'reaction', action: 'move', metrics: { reactionMs: time } })
      const next = [...times, time]
      setTimes(next)
      commit('result')
      onActive(false)
      onRecord('reactionMs', time, 'min')
      if (next.length === SERIES) {
        const mean = Math.round(next.reduce((sum, value) => sum + value, 0) / SERIES)
        setNewBest(bests.reactionAvgMs === undefined || mean < bests.reactionAvgMs)
        onRecord('reactionAvgMs', mean, 'min')
      }
      onComplete?.('completed')
    } else {
      onActivity?.({ kind: 'game', game: 'reaction', action: 'start', metrics: {} })
      cancel()
      commit('waiting')
      onActive(true)
      timer.current = setTimeout(() => {
        timer.current = null
        if (document.hidden || phaseRef.current !== 'waiting') {
          commit('hidden')
          onActive(false)
          return
        }
        goAt.current = performance.now()
        commit('go')
      }, 1600 + Math.random() * 3200)
    }
  }
  // Waiting and GO react on press for accurate timing. Starting uses click, so a swipe never begins a run.
  function press(event: PointerEvent) {
    pressed.current = false
    if (event.button > 0 || (phaseRef.current !== 'waiting' && phaseRef.current !== 'go')) return
    pressed.current = true
    tap()
  }
  function release(event: MouseEvent) {
    const handled = pressed.current && event.detail > 0
    pressed.current = false
    if (!handled) tap()
  }
  function restart() {
    if (onReplay) { onReplay(); return }
    setTimes([])
    setFalseStarts(0)
    commit('ready')
  }
  const slowest = Math.max(1, ...times)
  return <div className="game-content">
    <div className="game-metrics skill-metrics"><Metric label="Last reaction" value={last === undefined ? '—' : `${last} ms`} />
      <Metric label="Personal best" value={bests.reactionMs ? `${bests.reactionMs} ms` : 'Fresh start'} />
      <Metric label="Best average" value={bests.reactionAvgMs ? `${bests.reactionAvgMs} ms` : 'Fresh start'} /></div>
    <HowToPlay><p>Start an attempt, wait for the word GO, then tap as quickly as you can. Tapping early is a false start. Five valid tries make a series, and your average is saved. Keyboard: focus the pad and use Space or Enter. Switching tabs cancels the attempt.</p></HowToPlay>
    <ol className="skill-series" aria-label={`Series of ${SERIES} attempts`}>
      {Array.from({ length: SERIES }, (_, i) => <li key={i} className={times[i] ? 'skill-series-done' : ''}>
        <span className="skill-series-bar" aria-hidden="true"><i style={{ height: times[i] ? `${Math.max(15, times[i] / slowest * 100)}%` : 0 }} /></span>
        <span>{times[i] ? `${times[i]} ms` : `Try ${i + 1}`}</span>
      </li>)}
    </ol>
    <p className="skill-note">False starts: {falseStarts}</p>
    {done ? <div ref={summary} onKeyDown={event => { if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault() }}>
      <ResultCard title={`${average} ms average`} detail={tier(average!)} newBest={newBest} onReplay={restart} onExit={onExit}
        stats={[{ label: 'Fastest', value: `${Math.min(...times)} ms` }, { label: 'False starts', value: falseStarts }]} />
    </div> : <button type="button" className={`game-reaction skill-pad game-reaction-${phase}`}
      onPointerDown={press} onClick={release}
      onKeyDown={event => { if (event.repeat && (event.key === 'Enter' || event.code === 'Space')) event.preventDefault() }}>
      <span className="game-reaction-orbit" aria-hidden="true">{icons[phase]}</span>
      <strong>{phase === 'result' ? `${last} ms` : messages[phase].title}</strong>
      <span>{messages[phase].detail}</span>
    </button>}
    <p className="game-status" role="status">{phase === 'go' ? 'GO! React now.'
      : phase === 'result' ? `Valid reaction: ${last} milliseconds.${done ? ` Series complete: ${average} ms average.` : ''}`
      : `${messages[phase].title}. ${messages[phase].detail}`}</p>
  </div>
}
