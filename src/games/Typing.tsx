import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { sprintRemaining, typingScore } from './rules'
import { Segmented } from '../ui'
import { ResultScreen } from './frame/ResultScreen'
import { Stage } from './frame/Stage'
import { StatCard } from './frame/StatCard'
import { useLinger } from './retro/useLinger'
import { HowToPlay } from './shared'
import { replaceRecord } from './controls'
import type { GameProps } from './shared'
import './retro/solo.css'
import './skill.css'

const passages = [
  'A tiny plant lives beside the office window. Every morning it leans toward the light, asking for nothing more than a little water and a place to grow. Today, take a page from its quiet playbook. Stretch toward something good, make room for a fresh idea, and remember that small progress is still progress. ',
  'The best ideas sometimes arrive during a short walk. Leave the stubborn problem on your desk for a moment and let your thoughts wander. Notice the shapes of the clouds and the rhythm of your steps. When you return, the answer may be waiting in a place you had not thought to look. A fresh perspective is a very useful tool. ',
  'Someone left a note on the kitchen table: the next great adventure starts after tea. Nobody knew who wrote it, but everyone agreed with the plan. Cups were filled, stories were shared, and a difficult afternoon suddenly felt a little lighter. Sometimes a good team is simply a group of people who make room for each other. ',
  'On Friday the new colleague brought a tin of homemade biscuits and set it in the middle of the room. There was no speech and no special reason. People wandered over, took one, and stayed to chat for a minute. By noon the quiet corner had become a meeting place, and three small puzzles had been solved over crumbs. ',
  'A good checklist is a kind friend. It remembers the boring details so your mind can enjoy the interesting ones. Write down the first step, then the next, and cross each line with a small flourish when it is done. The list does not mind if you move slowly. It only waits, patient and tidy, until you are ready again. ',
  'The printer on the second floor has a reputation. It hums, it blinks, and it asks for paper at the most dramatic moments. Yet on calm days it works perfectly, as if nothing had ever happened. We have decided to treat it gently, to thank it after large jobs, and to keep a spare ream nearby, just in case. ',
  'Rain tapped on the windows while the team finished the last slide. Someone switched on a warm lamp, and someone else put the kettle on. Nobody rushed. The work was nearly done, the deadline was kind, and the room felt calm and bright. Later they would remember the soft light more than the chart on the screen. ',
  'When a task feels too large, make it smaller. Open the file, read the first paragraph, and fix one thing you notice. That is enough to begin. Momentum is shy at first, but it grows with every tiny win. Before long you will look up, surprised to find that the mountain has turned into a gentle hill behind you. ',
  'Our lunch table has one simple rule: there is always room for another chair. We talk about films, gardens, weekend plans, and the best way to cook rice. Work can wait for half an hour. When we return to our desks, the afternoon seems shorter, and the person who sat alone last week is now saving seats. ',
  'Each evening, take one minute to close the day well. Save your notes, clear the cup from your desk, and write a single line about what went right. It might be a helpful answer, a finished draft, or a joke that landed. Tomorrow you will arrive to a clean space and a friendly message from your past self. ',
]
type Duration = '15' | '30' | '60'
let lastDuration: Duration = '30'

const Passage = memo(function Passage({ target, value, done }: { target: string; value: string; done: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  const cursor = Math.min(value.length, target.length - 1)
  useLayoutEffect(() => {
    const element = box.current
    const current = element?.children[cursor] as HTMLElement | undefined
    // Keep the current line second from the top.
    if (element && current) element.scrollTop = current.offsetTop - (parseFloat(getComputedStyle(element).lineHeight) || 0)
  }, [cursor])
  return <div ref={box} id="game-typing-passage" className="skill-passage" role="group" aria-label="Passage to type">
    {Array.from(target).map((character, i) => <span key={i}
      className={`${i < value.length ? value[i] === character ? 'game-char-correct' : 'game-char-wrong' : ''} ${i === cursor && !done ? 'game-char-cursor' : ''}`}>{character}</span>)}
  </div>
})

export function Typing({ bests, onRecord, onActive, onComplete, onActivity, onReplay, onExit }: GameProps) {
  const [target] = useState(() => {
    const start = Math.floor(Math.random() * passages.length)
    let text = ''
    for (let i = 0; i < passages.length && (i < 3 || text.length < 1100); i++) text += passages[(start + i) % passages.length]
    return text
  })
  const [duration, setDuration] = useState(lastDuration)
  const roundMs = Number(duration) * 1000
  const suffix = duration === '30' ? '' : duration
  const wpmKey = `typingWpm${suffix}`
  const accuracyKey = `typingAccuracy${suffix}`
  const [value, setValue] = useState('')
  const valueRef = useRef('')
  const misses = useRef<Record<string, number>>({})
  const deadline = useRef(0)
  const [remaining, setRemaining] = useState(roundMs)
  const [phase, setPhase] = useState<'ready' | 'running' | 'done'>('ready')
  const finished = useRef(false)
  const [qualified, setQualified] = useState(true)
  const qualifiedRef = useRef(true)
  const [final, setFinal] = useState<(ReturnType<typeof typingScore> & { errors: number; missed: string; newBest: boolean }) | null>(null)
  const [focused, setFocused] = useState(false)
  const input = useRef<HTMLTextAreaElement>(null)
  const ended = useLinger(!!final, 700)

  const finish = useCallback(() => {
    if (finished.current || !deadline.current) return
    finished.current = true
    const score = typingScore(target, valueRef.current, roundMs)
    const best = bests[wpmKey]
    const improved = qualifiedRef.current && (best === undefined || score.wpm > best
      || (score.wpm === best && score.accuracy > (bests[accuracyKey] ?? 0)))
    const counted = Object.entries(misses.current).sort((a, b) => b[1] - a[1])
    setFinal({
      ...score, newBest: improved && score.wpm > 0,
      errors: counted.reduce((sum, [, count]) => sum + count, 0),
      missed: counted.slice(0, 3).map(([character, count]) => `${character === ' ' ? 'space' : character} ×${count}`).join(', '),
    })
    setRemaining(0)
    setPhase('done')
    onActive(false)
    onComplete?.('completed')
    if (improved) {
      onRecord(wpmKey, score.wpm, 'max')
      replaceRecord(onRecord, bests, accuracyKey, score.accuracy)
    }
  }, [target, roundMs, wpmKey, accuracyKey, bests, onRecord, onActive, onComplete])
  useEffect(() => {
    onActive(false)
    return () => onActive(false)
  }, [onActive])
  useEffect(() => {
    if (window.matchMedia?.('(pointer: fine)').matches) input.current?.focus({ preventScroll: true })
  }, [])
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

  function choose(next: Duration) {
    lastDuration = next
    setDuration(next)
    setRemaining(Number(next) * 1000)
    input.current?.focus({ preventScroll: true })
  }
  function type(next: string) {
    if (finished.current) return
    if (deadline.current && Date.now() >= deadline.current) { finish(); return }
    if (!deadline.current && next.length > 0) {
      deadline.current = Date.now() + roundMs
      setPhase('running')
      onActive(true)
    }
    let from = 0
    while (from < next.length && next[from] === valueRef.current[from]) from++
    for (let i = from; i < next.length; i++) if (next[i] !== target[i]) misses.current[target[i]] = (misses.current[target[i]] ?? 0) + 1
    valueRef.current = next
    setValue(next)
    const progress = typingScore(target, next, Math.max(1, roundMs - sprintRemaining(deadline.current, Date.now())))
    onActivity?.({ kind: 'game', game: 'typing', action: 'typed', metrics: { typed: next.length, accuracy: progress.accuracy } })
  }
  function disqualify() {
    if (finished.current) return
    onActivity?.({ kind: 'game', game: 'typing', action: 'practice-only', metrics: {} })
    qualifiedRef.current = false
    setQualified(false)
  }
  const score = final ?? typingScore(target, value, phase === 'ready' ? 0 : roundMs - remaining)
  const status = phase === 'done' ? `${score.wpm} WPM at ${score.accuracy}% accuracy. ${qualified ? 'Sprint complete. Nicely focused!' : 'Practice only: paste or drop was attempted, so no record was saved.'}`
        : !qualified ? 'Practice only: paste or drop was blocked. Restart for a record-eligible sprint.'
        : phase === 'running' ? 'You’re in the flow. Keep going!'
        : 'No rush. The clock starts on your first character.'
  const help = <HowToPlay><p>Type the passage exactly. The clock starts with your first character and uses a fixed deadline, even if you switch tabs. WPM is correct characters divided by 5 per minute. Accuracy counts the characters on screen, so Backspace helps. Pasting or dropping text makes the run practice only.</p></HowToPlay>
  const durations = <Segmented label="Duration" className="solo-segmented" value={duration} onChange={choose} disabled={phase !== 'ready'}
    options={[{ id: '15', label: '15s' }, { id: '30', label: '30s' }, { id: '60', label: '60s' }]} />

  if (ended && final) return <>
    <ResultScreen game="typing" outcome="done" status={status} title={`${final.wpm} WPM`} newBest={final.newBest}
      detail={qualified ? final.missed ? `Most missed: ${final.missed}` : 'No missed characters.' : 'Practice run. No record saved.'}
      stats={[{ label: 'Accuracy', value: `${final.accuracy}%` }, { label: 'Errors', value: final.errors },
        { label: 'Best', value: bests[wpmKey] === undefined ? 'None yet' : `${bests[wpmKey]} WPM` }]}
      primary={{ label: 'Play again', icon: 'restart', onClick: () => onReplay?.() }}
      actions={onExit ? [{ label: 'Back to arcade', icon: 'grid', onClick: onExit }] : []} />
    {help}
  </>

  return <Stage game="typing" className="game-content solo typing-game" ratio={1.5}
    left={<>
      <StatCard label="Time left" value={`${Math.ceil(remaining / 1000)}s`} />
      <StatCard label={final ? 'Final WPM' : 'Live WPM'} value={score.wpm} />
      <StatCard label="Accuracy" value={`${score.accuracy}%`} />
      <StatCard label="Best" value={bests[wpmKey] !== undefined ? `${bests[wpmKey]} WPM` : 'None yet'} detail={bests[wpmKey] !== undefined ? `${bests[accuracyKey] ?? 100}% accurate` : undefined} />
    </>}
    right={durations}
    status={<p id="game-typing-status" className={`game-status ${!qualified ? 'game-status-warning' : ''}`} role="status">{status}</p>}
    board={<div className="skill-sheet">
      <div className="skill-time" aria-hidden="true"><i style={{ width: `${remaining / roundMs * 100}%` }} /></div>
    <div className={`skill-typebox ${focused ? 'skill-typebox-focused' : ''} ${phase === 'done' ? 'skill-typebox-done' : ''}`}>
      <Passage target={target} value={value} done={phase === 'done'} />
      <label className="skill-sr" htmlFor="game-typing-input">Your typing area</label>
      <textarea ref={input} id="game-typing-input" className="skill-typing-input" value={value}
        onChange={event => type(event.target.value)} disabled={phase === 'done'}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        onSelect={event => {
          // The caret is invisible, so it always stays at the end.
          const box = event.currentTarget
          const end = box.value.length
          if (box.selectionStart !== end || box.selectionEnd !== end) box.setSelectionRange(end, end)
        }}
        onPaste={event => { event.preventDefault(); disqualify() }}
        onDrop={event => { event.preventDefault(); disqualify() }}
        onBeforeInput={event => {
          const type = (event.nativeEvent as InputEvent).inputType
          if (type === 'insertFromPaste' || type === 'insertFromDrop') { event.preventDefault(); disqualify() }
        }}
        maxLength={target.length} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
        aria-describedby="game-typing-passage game-typing-status" />
      {!focused && phase !== 'done' && <span className="skill-focus-note" aria-hidden="true">Click or tap here to type</span>}
    </div>
    </div>}
    footer={help} />
}
