import { useEffect, useRef, useState } from 'react'
import { Choice, HowToPlay, Metric, ResultCard } from './shared'
import type { GameProps } from './shared'
import './skill.css'

type Phase = 'ready' | 'running' | 'result' | 'hidden'
type Range = 'short' | 'any' | 'long'
const ranges: Record<Range, { min: number; max: number; key: string }> = {
  short: { min: 1, max: 7, key: 'stopwatchErrorMsShort' },
  any: { min: 1, max: 20, key: 'stopwatchErrorMs' },
  long: { min: 12, max: 30, key: 'stopwatchErrorMsLong' },
}
let lastRange: Range = 'any'
let history: { id: number; target: number; errorMs: number }[] = []
const pick = (range: Range) => Math.floor(Math.random() * (ranges[range].max - ranges[range].min + 1)) + ranges[range].min
const seconds = (ms: number) => `${(ms / 1000).toFixed(3)}s`
const tier = (ms: number) => ms <= 100 ? 'Spot on' : ms <= 300 ? 'Very close' : ms <= 1000 ? 'Close' : 'Keep practising'

export function Stopwatch({ bests, onRecord, onActive, onExit }: GameProps) {
  const [range, setRange] = useState(lastRange)
  const [target, setTarget] = useState(() => pick(lastRange))
  const [round, setRound] = useState(0)
  const [phase, setPhase] = useState<Phase>('ready')
  const [elapsedMs, setElapsedMs] = useState(0)
  const [newBest, setNewBest] = useState(false)
  const startedAt = useRef<number | null>(null)
  const pad = useRef<HTMLButtonElement>(null)
  const after = useRef<HTMLDivElement>(null)
  const keyboard = useRef(false)
  const differenceMs = elapsedMs - target * 1000
  const errorMs = Math.abs(differenceMs)
  const verdict = differenceMs === 0 ? 'Perfect timing!' :
    `${seconds(errorMs)} ${differenceMs < 0 ? 'too early' : 'too late'}.`
  const key = ranges[range].key
  const best = bests[key]
  const span = Math.max(1000, errorMs * 1.2)
  const average = history.reduce((sum, item) => sum + item.errorMs, 0) / history.length
  const worst = Math.max(1, ...history.map(item => item.errorMs))

  useEffect(() => {
    function hide() {
      if (document.hidden && startedAt.current !== null) {
        startedAt.current = null
        setPhase('hidden')
        onActive(false)
      }
    }
    document.addEventListener('visibilitychange', hide)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      onActive(false)
    }
  }, [onActive])
  useEffect(() => { pad.current?.focus({ preventScroll: true }) }, [round])
  useEffect(() => {
    if (keyboard.current && (phase === 'result' || phase === 'hidden')) after.current?.querySelector('button')?.focus({ preventScroll: true })
  }, [phase])

  function tap() {
    if (document.hidden) {
      startedAt.current = null
      setPhase('hidden')
      onActive(false)
      return
    }
    if (startedAt.current === null) {
      startedAt.current = performance.now()
      setPhase('running')
      onActive(true)
    } else {
      const elapsed = Math.max(0, Math.round(performance.now() - startedAt.current))
      startedAt.current = null
      const error = Math.abs(elapsed - target * 1000)
      history = [...history, { id: (history.at(-1)?.id ?? 0) + 1, target, errorMs: error }].slice(-5)
      setNewBest(best === undefined || error < best)
      setElapsedMs(elapsed)
      setPhase('result')
      onActive(false)
      onRecord(key, error, 'min')
    }
  }
  function nextRound(next: number) {
    setTarget(next)
    setElapsedMs(0)
    setPhase('ready')
    setRound(value => value + 1)
  }
  function choose(next: Range) {
    lastRange = next
    setRange(next)
    nextRound(pick(next))
  }

  return <div className="game-content">
    <div className="game-metrics skill-metrics">
      <Metric label="Target time" value={`${target} seconds`} />
      <Metric label="Your time" value={phase === 'result' ? seconds(elapsedMs) : 'Hidden until you stop'} />
      <Metric label="Best error" value={best === undefined ? 'Fresh start' : seconds(best)} />
    </div>
    <Choice label="Targets" value={range} onChange={choose} disabled={phase === 'running'}
      options={[{ id: 'short', label: 'Short 1-7' }, { id: 'any', label: 'Any 1-20' }, { id: 'long', label: 'Long 12-30' }]} />
    <HowToPlay><p>Press Start, count in your mind, then press Stop as close to the target as you can. There is no ticking clock or progress hint. Click, tap, or use Space or Enter. Switching tabs cancels the round.</p></HowToPlay>
    {phase === 'ready' || phase === 'running' ?
      <button type="button" ref={pad} className={`game-reaction skill-pad game-stopwatch-${phase}`}
        aria-label={phase === 'running' ? 'Stop stopwatch' : 'Start stopwatch'}
        onClick={event => { if (event.detail) keyboard.current = false; tap() }}
        onKeyDown={event => { keyboard.current = true; if (event.repeat && (event.key === 'Enter' || event.code === 'Space')) event.preventDefault() }}>
        <span className="game-reaction-orbit" aria-hidden="true">{phase === 'running' ? '?' : '\u25f7'}</span>
        <strong>{phase === 'running' ? 'Stop' : 'Start'}</strong>
        <span>{phase === 'running' ? 'Trust your inner clock.' : `Aim for ${target} seconds.`}</span>
      </button> :
      <div ref={after} onKeyDown={event => { if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault() }}>
        <ResultCard title={phase === 'result' ? verdict : 'Round interrupted'} newBest={phase === 'result' && newBest}
          detail={phase === 'result' ? `Target: ${target}.000s \u00b7 You stopped at: ${seconds(elapsedMs)}` : 'The page was hidden. No score was saved.'}>
          {phase === 'result' && <>
            <strong className="skill-tier">{tier(errorMs)}</strong>
            <div className="skill-track" aria-hidden="true">
              <span className="skill-track-target">Target</span>
              <span className="skill-track-you" style={{ left: `${50 + differenceMs / span * 50}%` }}>You</span>
              <small>{seconds(span)} early</small><small>{seconds(span)} late</small>
            </div>
          </>}
          <div className="game-result-actions">
            <button type="button" className="game-button" onClick={() => nextRound(pick(range))}>New random target</button>
            <button type="button" className="game-button game-button-quiet" onClick={() => nextRound(target)}>Same target again</button>
            {onExit && <button type="button" className="game-button game-button-quiet" onClick={onExit}>Arcade</button>}
          </div>
        </ResultCard>
      </div>}
    <p className="game-status" role="status">{phase === 'running' ? 'Stopwatch running. Count in your mind, then press Stop.' :
      phase === 'result' ? `${verdict} Absolute error: ${(errorMs / 1000).toFixed(3)} seconds.` :
        phase === 'hidden' ? 'Page hidden: round invalidated. Choose a new random target to try again.' :
          `Ready. Try to stop at ${target} seconds.`}</p>
    {history.length > 0 && <div className="skill-history">
      <p className="skill-note">Recent rounds. Average error {seconds(average)}. Shorter bars are better.</p>
      <ol aria-label="Recent rounds">{history.map(item => <li key={item.id}>
        <span className="skill-series-bar" aria-hidden="true"><i style={{ height: `${Math.max(6, item.errorMs / worst * 100)}%` }} /></span>
        <span>{item.target}s target</span><strong>{seconds(item.errorMs)}</strong>
      </li>)}</ol>
    </div>}
  </div>
}
