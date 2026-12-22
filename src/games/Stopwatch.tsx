import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { Button, Segmented } from '../ui'
import { ResultScreen } from './frame/ResultScreen'
import { Stage } from './frame/Stage'
import { StatCard } from './frame/StatCard'
import { HowToPlay } from './shared'
import type { GameProps } from './shared'
import './retro/solo.css'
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
    if (keyboard.current && (phase === 'result' || phase === 'hidden')) after.current?.querySelector<HTMLButtonElement>('.result-screen button, .skill-hidden button')?.focus({ preventScroll: true })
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

  const status = phase === 'running' ? 'Stopwatch running. Count in your mind, then press Stop.' :
    phase === 'result' ? `${verdict} Absolute error: ${(errorMs / 1000).toFixed(3)} seconds.` :
      phase === 'hidden' ? 'Page hidden: round invalidated. Choose a new random target to try again.' :
        `Ready. Try to stop at ${target} seconds.`
  const help = <HowToPlay><p>Press Start, count in your mind, then press Stop as close to the target as you can. There is no ticking clock or progress hint. Click, tap, or use Space or Enter. Switching tabs cancels the round.</p></HowToPlay>
  const recent = history.length > 0 && <div className="skill-history">
    <p className="skill-note">Recent rounds. Average error {seconds(average)}. Shorter bars are better.</p>
    <ol aria-label="Recent rounds">{history.map(item => <li key={item.id}>
      <span className="skill-series-bar" aria-hidden="true"><i style={{ height: `${Math.max(6, item.errorMs / worst * 100)}%` }} /></span>
      <span>{item.target}s target</span><strong>{seconds(item.errorMs)}</strong>
    </li>)}</ol>
  </div>
  const noRepeat = (event: KeyboardEvent) => { if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault() }

  if (phase === 'result') return <div ref={after} className="solo-end" onKeyDown={noRepeat}>
    <ResultScreen game="stopwatch" outcome="done" status={status} title={verdict} newBest={newBest} board={<div className="skill-extra">
        <strong className="skill-tier">{tier(errorMs)}</strong>
        <div className="skill-track" aria-hidden="true">
          <span className="skill-track-target">Target</span>
          <span className="skill-track-you" style={{ left: `${50 + differenceMs / span * 50}%` }}>You</span>
          <small>{seconds(span)} early</small><small>{seconds(span)} late</small>
        </div>
        {recent}
      </div>}
      detail={`Target: ${target}.000s. You stopped at: ${seconds(elapsedMs)}`}
      stats={[{ label: 'Target', value: `${target}s` }, { label: 'Your time', value: seconds(elapsedMs) }, { label: 'Best error', value: seconds(Math.min(errorMs, best ?? errorMs)) }]}
      primary={{ label: 'New random target', icon: 'dice', onClick: () => nextRound(pick(range)) }}
      actions={[{ label: 'Same target again', icon: 'restart', onClick: () => nextRound(target) },
        ...onExit ? [{ label: 'Back to arcade', icon: 'grid' as const, onClick: onExit }] : []]} />
    {help}
  </div>

  return <Stage game="stopwatch" className="game-content solo stopwatch-game" ratio={1.15}
    left={<>
      <StatCard label="Target time" value={`${target} seconds`} />
      <StatCard label="Your time" value={<span className="skill-hidden-value">Hidden until you stop</span>} />
      <StatCard label="Best error" value={best === undefined ? 'None yet' : seconds(best)} />
    </>}
    status={<p className="game-status" role="status">{status}</p>}
    right={<div className="skill-panel">
      <Segmented label="Targets" className="solo-segmented skill-ranges" value={range} onChange={choose} disabled={phase === 'running'}
        options={[{ id: 'short', label: 'Short 1-7' }, { id: 'any', label: 'Any 1-20' }, { id: 'long', label: 'Long 12-30' }]} />
      {recent}
    </div>}
    board={phase === 'hidden' ? <div ref={after} className="skill-hidden" onKeyDown={noRepeat}>
      <strong>Round interrupted</strong>
      <p>The page was hidden. No score was saved.</p>
      <Button variant="primary" icon="dice" onClick={() => nextRound(pick(range))}>New random target</Button>
      <Button icon="restart" onClick={() => nextRound(target)}>Same target again</Button>
    </div> : <div className={`skill-stop skill-stop-${phase}`}>
      <button type="button" ref={pad} className={`skill-button game-stopwatch-${phase}`}
        aria-label={phase === 'running' ? 'Stop stopwatch' : 'Start stopwatch'}
        onClick={event => { if (event.detail) keyboard.current = false; tap() }}
        onKeyDown={event => { keyboard.current = true; if (event.repeat && (event.key === 'Enter' || event.code === 'Space')) event.preventDefault() }}>
        <span>{phase === 'running' ? 'Stop' : 'Start'}</span>
      </button>
      <p>{phase === 'running' ? 'Trust your inner clock.' : `Aim for ${target} seconds.`}</p>
    </div>}
    footer={help} />
}
