import { useCallback, useEffect, useRef, useState } from 'react'
import { sprintRemaining, typingScore } from './rules'
import { Metric } from './shared'
import { replaceRecord } from './controls'
import type { GameProps } from './shared'

const passages = [
  'A tiny plant lives beside the office window. Every morning it leans toward the light, asking for nothing more than a little water and a place to grow. Today, take a page from its quiet playbook. Stretch toward something good, make room for a fresh idea, and remember that small progress is still progress. ',
  'The best ideas sometimes arrive during a short walk. Leave the stubborn problem on your desk for a moment and let your thoughts wander. Notice the shapes of the clouds and the rhythm of your steps. When you return, the answer may be waiting in a place you had not thought to look. A fresh perspective is a very useful tool. ',
  'Someone left a note on the kitchen table: the next great adventure starts after tea. Nobody knew who wrote it, but everyone agreed with the plan. Cups were filled, stories were shared, and a difficult afternoon suddenly felt a little lighter. Sometimes a good team is simply a group of people who make room for each other. ',
]
const ROUND_MS = 30000

export function Typing({ bests, onRecord, onActive, onComplete, onActivity }: GameProps) {
  const [target] = useState(() => {
    const start = Math.floor(Math.random() * passages.length)
    return [passages[start], passages[(start + 1) % passages.length], passages[(start + 2) % passages.length]].join('')
  })
  const [value, setValue] = useState('')
  const valueRef = useRef('')
  const deadline = useRef(0)
  const [remaining, setRemaining] = useState(ROUND_MS)
  const [phase, setPhase] = useState<'ready' | 'running' | 'done'>('ready')
  const finished = useRef(false)
  const [qualified, setQualified] = useState(true)
  const qualifiedRef = useRef(true)
  const [final, setFinal] = useState<ReturnType<typeof typingScore> | null>(null)

  const finish = useCallback(() => {
    if (finished.current || !deadline.current) return
    finished.current = true
    const score = typingScore(target, valueRef.current, ROUND_MS)
    setFinal(score)
    setRemaining(0)
    setPhase('done')
    onActive(false)
    onComplete?.('completed')
    if (qualifiedRef.current && (bests.typingWpm === undefined || score.wpm > bests.typingWpm
      || (score.wpm === bests.typingWpm && score.accuracy > (bests.typingAccuracy ?? 0)))) {
      onRecord('typingWpm', score.wpm, 'max')
      replaceRecord(onRecord, bests, 'typingAccuracy', score.accuracy)
    }
  }, [target, bests, onRecord, onActive, onComplete])
  useEffect(() => {
    onActive(false)
    return () => onActive(false)
  }, [onActive])
  useEffect(() => {
    if (phase !== 'running') return
    function tick() {
      const left = sprintRemaining(deadline.current, Date.now())
      setRemaining(left)
      if (left === 0) finish()
    }
    const timer = setInterval(tick, 100)
    document.addEventListener('visibilitychange', tick)
    window.addEventListener('focus', tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
      window.removeEventListener('focus', tick)
    }
  }, [phase, finish])

  function input(next: string) {
    if (finished.current) return
    if (deadline.current && Date.now() >= deadline.current) { finish(); return }
    if (!deadline.current && next.length > 0) {
      deadline.current = Date.now() + ROUND_MS
      setPhase('running')
      onActive(true)
    }
    valueRef.current = next
    setValue(next)
    const progress = typingScore(target, next, Math.max(1, ROUND_MS - sprintRemaining(deadline.current, Date.now())))
    onActivity?.({ kind: 'game', game: 'typing', action: 'typed', metrics: { typed: next.length, accuracy: progress.accuracy } })
  }
  function disqualify() {
    if (finished.current) return
    onActivity?.({ kind: 'game', game: 'typing', action: 'practice-only', metrics: {} })
    qualifiedRef.current = false
    setQualified(false)
  }
  const score = final ?? typingScore(target, value, phase === 'ready' ? 0 : ROUND_MS - remaining)
  const cursor = Math.min(value.length, target.length - 1)
  return <div className="game-content">
    <div className="game-metrics"><Metric label="Time left" value={`${Math.ceil(remaining / 1000)}s`} />
      <Metric label={final ? 'Final WPM' : 'Live WPM'} value={score.wpm} />
      <Metric label="Accuracy" value={`${score.accuracy}%`} />
      <Metric label="Personal best" value={bests.typingWpm !== undefined ? `${bests.typingWpm} WPM · ${bests.typingAccuracy ?? 100}%` : 'Fresh start'} /></div>
    <p className="game-rules">Type the passage exactly. Your 30 seconds start with the first character. Correct characters ÷ 5 determine WPM; accuracy counts all current characters. Backspace is welcome.</p>
    <div className="game-passage" aria-label="Passage to type" tabIndex={0}>
      {Array.from(target).map((character, i) => <span key={i}
        className={`${i < value.length ? value[i] === character ? 'game-char-correct' : 'game-char-wrong' : ''} ${i === cursor && phase !== 'done' ? 'game-char-cursor' : ''}`}>{character}</span>)}
    </div>
    <label className="game-input-label" htmlFor="game-typing-input">{phase === 'done' ? 'Sprint complete' : 'Your typing area'}</label>
    <textarea id="game-typing-input" className="game-typing-input" value={value}
      onChange={event => input(event.target.value)} disabled={phase === 'done'}
      onPaste={event => { event.preventDefault(); disqualify() }}
      onDrop={event => { event.preventDefault(); disqualify() }}
      onBeforeInput={event => {
        const type = (event.nativeEvent as InputEvent).inputType
        if (type === 'insertFromPaste' || type === 'insertFromDrop') { event.preventDefault(); disqualify() }
      }}
      placeholder="Start typing here when you’re ready…" maxLength={target.length}
      autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
      aria-describedby="game-typing-status" />
    <p id="game-typing-status" className={`game-status ${!qualified ? 'game-status-warning' : ''}`} role="status">
      {phase === 'done' ? `${score.wpm} WPM at ${score.accuracy}% accuracy. ${qualified ? 'Sprint complete — nicely focused!' : 'Practice only: paste or drop was attempted, so no record was saved.'}`
        : !qualified ? 'Practice only: paste or drop was blocked. Restart for a record-eligible sprint.'
        : phase === 'running' ? 'You’re in the flow. Keep going!'
        : 'No rush to begin. The clock starts on your first character.'}
    </p>
    <p className="game-hint">The clock uses a fixed deadline, including time away from this tab. Paste and text-drop attempts disqualify this run.</p>
  </div>
}
