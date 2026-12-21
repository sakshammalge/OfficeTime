import { useCallback, useEffect, useRef, useState } from 'react'
import { Metric } from './shared'
import type { GameProps } from './shared'

type Phase = 'ready' | 'waiting' | 'go' | 'result' | 'early' | 'hidden'
const messages: Record<Phase, { title: string; detail: string }> = {
  ready: { title: 'Find your focus', detail: 'Tap to start your attempt' },
  waiting: { title: 'Wait for GO…', detail: 'Not yet. Let the signal come to you.' },
  go: { title: 'GO!', detail: 'Tap now!' },
  result: { title: 'Quick thinking!', detail: 'Tap to try another round' },
  early: { title: 'A little too eager', detail: 'False start — no record saved. Tap to retry.' },
  hidden: { title: 'Let’s try that again', detail: 'Page hidden: attempt invalidated. Tap to retry.' },
}

export function Reaction({ bests, onRecord, onActive, onComplete, onActivity }: GameProps) {
  const [phase, setPhase] = useState<Phase>('ready')
  const phaseRef = useRef<Phase>('ready')
  const [result, setResult] = useState<number | null>(null)
  const goAt = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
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
      commit('early')
      onActive(false)
    } else if (current === 'go') {
      const time = Math.max(1, Math.round(performance.now() - goAt.current))
      onActivity?.({ kind: 'game', game: 'reaction', action: 'move', metrics: { reactionMs: time } })
      setResult(time)
      commit('result')
      onActive(false)
      onRecord('reactionMs', time, 'min')
      onComplete?.('completed')
    } else {
      onActivity?.({ kind: 'game', game: 'reaction', action: 'start', metrics: {} })
      cancel()
      setResult(null)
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
  return <div className="game-content">
    <div className="game-metrics"><Metric label="Last reaction" value={result === null ? '—' : `${result} ms`} />
      <Metric label="Personal best" value={bests.reactionMs ? `${bests.reactionMs} ms` : 'Fresh start'} />
      <Metric label="Goal" value="Wait → GO → tap" /></div>
    <p className="game-rules">Wait for the word GO, then tap as quickly as you can. Clicking early cancels the attempt. Keyboard: focus the pad and use Space or Enter.</p>
    <button type="button" className={`game-reaction game-reaction-${phase}`} onClick={tap}
      onKeyDown={event => { if (event.repeat && (event.key === 'Enter' || event.code === 'Space')) event.preventDefault() }}>
      <span className="game-reaction-orbit" aria-hidden="true">{phase === 'go' ? '⚡' : phase === 'waiting' ? '◌' : '◎'}</span>
      <strong>{phase === 'result' ? `${result} ms` : messages[phase].title}</strong>
      <span>{messages[phase].detail}</span>
    </button>
    <p className="game-status" role="status">{phase === 'go' ? 'GO! React now.'
      : phase === 'result' ? `Valid reaction: ${result} milliseconds.`
      : `${messages[phase].title}. ${messages[phase].detail}`}</p>
    <p className="game-hint">The signal changes after a random delay. Switching tabs invalidates the run.</p>
  </div>
}
