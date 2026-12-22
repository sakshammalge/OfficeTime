import { useCallback, useEffect, useRef, useState } from 'react'
import type { MouseEvent, PointerEvent } from 'react'
import { ResultScreen } from './frame/ResultScreen'
import { Stage } from './frame/Stage'
import { StatCard } from './frame/StatCard'
import { useThemeName } from './retro/theme'
import { HowToPlay } from './shared'
import { Target } from './skill-art'
import type { GameProps } from './shared'
import './retro/solo.css'
import './skill.css'

type Phase = 'ready' | 'waiting' | 'go' | 'result' | 'early' | 'hidden'
const SERIES = 5
const messages: Record<Phase, { title: string; detail: string }> = {
  ready: { title: 'Find your focus', detail: 'Tap to start your attempt' },
  waiting: { title: 'Wait for GO…', detail: 'Not yet. Let the signal come to you.' },
  go: { title: 'GO!', detail: 'Tap now!' },
  result: { title: 'Quick thinking!', detail: 'Tap to try another round' },
  early: { title: 'A little too eager', detail: 'False start, no record saved. Tap to retry.' },
  hidden: { title: 'Let’s try that again', detail: 'Page hidden: attempt invalidated. Tap to retry.' },
}
const tier = (ms: number) => ms < 220 ? 'Lightning quick' : ms < 270 ? 'Sharp reflexes' : ms < 340 ? 'Nice and steady' : 'Warming up'

export function Reaction({ bests, onRecord, onActive, onComplete, onActivity, onReplay, onExit }: GameProps) {
  const [phase, setPhase] = useState<Phase>('ready')
  const phaseRef = useRef<Phase>('ready')
  const [times, setTimes] = useState<number[]>([])
  const [falseStarts, setFalseStarts] = useState(0)
  const [newBest, setNewBest] = useState(false)
  const theme = useThemeName()
  const goAt = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pressed = useRef(false)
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
  const status = phase === 'go' ? 'GO! React now.'
    : phase === 'result' ? `Valid reaction: ${last} milliseconds.${done ? ` Series complete: ${average} ms average.` : ''}`
    : `${messages[phase].title}. ${messages[phase].detail}`
  const help = <HowToPlay><p>Start an attempt, wait for the word GO, then tap as quickly as you can. Tapping early is a false start. Five valid tries make a series, and your average is saved. Keyboard: focus the pad and use Space or Enter. Switching tabs cancels the attempt.</p></HowToPlay>
  const series = <ol className="skill-series" aria-label={`Series of ${SERIES} attempts`}>
    {Array.from({ length: SERIES }, (_, i) => <li key={i} className={times[i] ? 'skill-series-done' : ''}>
      <span className="skill-series-bar" aria-hidden="true"><i style={{ height: times[i] ? `${Math.max(15, times[i] / slowest * 100)}%` : 0 }} /></span>
      <span>{times[i] ? `${times[i]} ms` : `Try ${i + 1}`}</span>
    </li>)}
  </ol>

  if (done) return <>
    <ResultScreen game="reaction" outcome="done" status={status} title={`${average} ms average`} detail={tier(average!)} newBest={newBest}
      stats={[{ label: 'Fastest', value: `${Math.min(...times)} ms` }, { label: 'Slowest', value: `${Math.max(...times)} ms` }, { label: 'False starts', value: falseStarts }]}
      board={<div className="skill-extra">{series}</div>}
      primary={{ label: 'Play again', icon: 'restart', onClick: restart }}
      actions={onExit ? [{ label: 'Back to arcade', icon: 'grid', onClick: onExit }] : []} />
    {help}
  </>

  return <Stage game="reaction" className="game-content solo reaction-game" ratio={1.15}
    left={<>
      <StatCard label="Last" value={last === undefined ? 'None' : `${last} ms`} />
      <StatCard label="Personal best" value={bests.reactionMs ? `${bests.reactionMs} ms` : 'None yet'} />
      <StatCard label="Best average" value={bests.reactionAvgMs ? `${bests.reactionAvgMs} ms` : 'None yet'} />
    </>}
    status={<p className="game-status" role="status">{status}</p>}
    right={<div className="skill-panel">{series}<p className="skill-note">False starts: {falseStarts}</p></div>}
    board={<button type="button" className={`game-reaction skill-pad game-reaction-${phase}`}
      onPointerDown={press} onClick={release}
      onKeyDown={event => { if (event.repeat && (event.key === 'Enter' || event.code === 'Space')) event.preventDefault() }}>
      <Target theme={theme} phase={phase} />
      <strong>{phase === 'result' ? `${last} ms` : messages[phase].title}</strong>
      <span>{messages[phase].detail}</span>
    </button>}
    footer={help} />
}
