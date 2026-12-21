import { useEffect, useRef, useState } from 'react'
import { Metric } from './shared'
import type { GameProps } from './shared'

type Phase = 'ready' | 'running' | 'result' | 'hidden'

export function Stopwatch({ bests, onRecord, onActive }: GameProps) {
  const [target, setTarget] = useState(() => Math.floor(Math.random() * 20) + 1)
  const [phase, setPhase] = useState<Phase>('ready')
  const [elapsedMs, setElapsedMs] = useState(0)
  const startedAt = useRef<number | null>(null)
  const differenceMs = elapsedMs - target * 1000
  const errorMs = Math.abs(differenceMs)
  const verdict = differenceMs === 0 ? 'Perfect timing!' :
    `${(errorMs / 1000).toFixed(3)}s ${differenceMs < 0 ? 'too early' : 'too late'}.`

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
      setElapsedMs(elapsed)
      setPhase('result')
      onActive(false)
      onRecord('stopwatchErrorMs', Math.abs(elapsed - target * 1000), 'min')
    }
  }

  function nextRound() {
    setTarget(Math.floor(Math.random() * 20) + 1)
    setElapsedMs(0)
    setPhase('ready')
  }

  return <div className="game-content">
    <div className="game-metrics">
      <Metric label="Target time" value={`${target} seconds`} />
      <Metric label="Your time" value={phase === 'result' ? `${(elapsedMs / 1000).toFixed(3)}s` : 'Hidden until you stop'} />
      <Metric label="Best error" value={bests.stopwatchErrorMs === undefined ? 'Fresh start' : `${(bests.stopwatchErrorMs / 1000).toFixed(3)}s`} />
    </div>
    <p className="game-rules">Your target is {target} seconds. Press Start, count in your mind, then press Stop as close to the target as you can. No ticking clock or progress hints! The smallest absolute error wins.</p>
    {phase === 'ready' || phase === 'running' ?
      <button type="button" className={`game-reaction game-stopwatch-${phase}`}
        aria-label={phase === 'running' ? 'Stop stopwatch' : 'Start stopwatch'}
        onClick={tap}
        onKeyDown={event => { if (event.repeat && (event.key === 'Enter' || event.code === 'Space')) event.preventDefault() }}>
        <span className="game-reaction-orbit" aria-hidden="true">{phase === 'running' ? '?' : '\u25f7'}</span>
        <strong>{phase === 'running' ? 'Stop' : 'Start'}</strong>
        <span>{phase === 'running' ? 'Trust your inner clock.' : `Aim for ${target} seconds.`}</span>
      </button> :
      <div className="game-stopwatch-result">
        <strong>{phase === 'result' ? verdict : 'Round interrupted'}</strong>
        <p>{phase === 'result' ? `Target: ${target}.000s \u00b7 You stopped at: ${(elapsedMs / 1000).toFixed(3)}s` : 'The page was hidden. No score was saved.'}</p>
        <button type="button" className="game-button" onClick={nextRound}>New random target</button>
      </div>}
    <p className="game-status" role="status">{phase === 'running' ? 'Stopwatch running. Count in your mind, then press Stop.' :
      phase === 'result' ? `${verdict} Absolute error: ${(errorMs / 1000).toFixed(3)} seconds.` :
        phase === 'hidden' ? 'Page hidden: round invalidated. Choose a new random target to try again.' :
          `Ready. Try to stop at ${target} seconds.`}</p>
    <p className="game-hint">Targets are whole seconds from 1 to 20. Use a click, tap, or focus the button and use Space or Enter. Switching tabs invalidates the round.</p>
  </div>
}
