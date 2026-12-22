import { useCallback, useEffect, useRef, useState } from 'react'
import { advanceSnake, freeFood, queueTurns, snakeSpeeds } from './rules'
import type { Direction, Point, SnakeRun, SnakeSpeed } from './rules'
import { Button, Segmented } from '../ui'
import { ResultScreen } from './frame/ResultScreen'
import { Stage } from './frame/Stage'
import { StatCard } from './frame/StatCard'
import { DPad } from './retro/DPad'
import { EndScreen } from './retro/EndScreen'
import { useLinger } from './retro/useLinger'
import { Keys } from './retro/Keys'
import { moveKeys } from './retro/keyHints'
import { touch } from './retro/touch'
import { useThemeName } from './retro/theme'
import type { ThemeName } from './retro/theme'
import { HowToPlay } from './shared'
import { directionKey, useSwipe } from './controls'
import type { GameProps } from './shared'
import './retro/solo.css'
import './retro/retro.css'
import './boards.css'

// A lantern fruit, a golden apple, a donut.
const food: Record<ThemeName, React.ReactNode> = {
  anime: <><circle cx="12" cy="13" r="9" fill="#ffb02e" /><circle cx="12" cy="13" r="9" fill="none" stroke="#ffe3a8" strokeWidth="1.500" opacity=".6" /><path d="M12 5c1-3 4-4 6-3-1 3-4 4-6 3z" fill="#6cc4a4" /><circle cx="9" cy="10" r="2" fill="#fff2c8" /></>,
  heroes: <><path d="M12 7c3-3 10-2 10 5 0 6-4 11-7 11-1.500 0-2-.8-3-.8s-1.500.8-3 .8c-3 0-7-5-7-11 0-7 7-8 10-5z" fill="#ffd23f" stroke="#0b1020" strokeWidth="2" /><path d="M12 7c0-3 1-5 4-6" fill="none" stroke="#0b1020" strokeWidth="2" /><path d="M6 11c.5-2 2-3 3.500-3" fill="none" stroke="#fff6e0" strokeWidth="2" strokeLinecap="round" /></>,
  office: <><circle cx="12" cy="12" r="10.500" fill="#d99a55" /><circle cx="12" cy="11.500" r="9" fill="#f08aa6" /><circle cx="12" cy="12" r="3.500" fill="#1d3a30" /><path d="m6 9 2 1.500M15 5.500l-.5 2.500M18 12l-2.500.5M14 18l1-2M7 15l2-.5" stroke="#fff6e0" strokeWidth="1.600" strokeLinecap="round" /></>,
}

const SIZE = 16
const speedOptions = [
  { id: 'chill', label: 'Chill', hint: 'Slow' },
  { id: 'classic', label: 'Classic', hint: 'Normal' },
  { id: 'turbo', label: 'Turbo', hint: 'Fast' },
] as const
let lastSpeed: SnakeSpeed = 'classic'

type SnakeState = SnakeRun & {
  direction: Direction
  status: 'ready' | 'running' | 'paused' | 'dead' | 'won'
  pop: { at: Point; points: number; id: number } | null
  newBest: boolean
  best: number
}
function initialSnake(): SnakeState {
  const body = [{ x: 7, y: 8 }, { x: 6, y: 8 }, { x: 5, y: 8 }]
  return { body, food: freeFood(body, SIZE), bonus: null, score: 0, eaten: 0, direction: 'right', status: 'ready', pop: null, newBest: false, best: 0 }
}
const cellKey = (p: Point) => p.y * SIZE + p.x
function side(from: Point, to: Point | undefined) {
  if (!to) return ''
  return to.x > from.x ? 'boards-join-r' : to.x < from.x ? 'boards-join-l' : to.y > from.y ? 'boards-join-d' : 'boards-join-u'
}

export function Snake({ bests, onRecord, onActive, onComplete, onActivity, onReplay, onExit }: GameProps) {
  const [state, setState] = useState(initialSnake)
  const [speed, setSpeed] = useState(lastSpeed)
  const latest = useRef(state)
  const queued = useRef<Direction[]>([])
  const bestsRef = useRef(bests)
  const [notice, setNotice] = useState('')
  const board = useRef<HTMLDivElement>(null)
  const commit = useCallback((next: SnakeState) => {
    latest.current = next
    setState(next)
  }, [])
  const over = state.status === 'dead' || state.status === 'won'
  const { key, ms } = snakeSpeeds[speed]
  const ended = useLinger(over)
  const theme = useThemeName()

  useEffect(() => { bestsRef.current = bests })
  useEffect(() => { board.current?.focus({ preventScroll: true }) }, [])
  useEffect(() => {
    onActive(false)
    function hide() {
      if (document.hidden && latest.current.status === 'running') {
        commit({ ...latest.current, status: 'paused' })
        queued.current = []
        setNotice('Paused while the page was hidden. Resume when you’re ready.')
      }
    }
    document.addEventListener('visibilitychange', hide)
    return () => { document.removeEventListener('visibilitychange', hide); onActive(false) }
  }, [onActive, commit])

  useEffect(() => {
    if (state.status !== 'running') return
    const timer = setInterval(() => {
      const current = latest.current
      if (current.status !== 'running') return
      const direction = queued.current.shift() ?? current.direction
      const { ate, gotBonus, dead, won, ...run } = advanceSnake(current, direction, SIZE)
      if (ate) onActivity?.({ kind: 'game', game: 'snake', action: 'food', metrics: { score: run.score, length: run.body.length } })
      const pop = ate || gotBonus ? { at: run.body[0], points: run.score - current.score, id: (current.pop?.id ?? 0) + 1 } : current.pop
      const status = dead ? 'dead' : won ? 'won' : 'running'
      const previous = bestsRef.current[key] ?? 0
      commit({ ...current, ...run, direction, status, pop, newBest: run.score > previous, best: Math.max(previous, run.score) })
      if (status !== 'running') {
        onActive(false)
        onRecord(key, run.score, 'max')
        onComplete?.(won ? 'win' : 'loss')
      }
    }, ms)
    return () => clearInterval(timer)
  }, [state.status, key, ms, onActive, onRecord, onComplete, onActivity, commit])

  function activity(action: 'move' | 'start' | 'pause' | 'resume') {
    onActivity?.({ kind: 'game', game: 'snake', action, metrics: { score: latest.current.score, length: latest.current.body.length } })
  }
  function turn(direction: Direction) {
    if (latest.current.status !== 'running') return
    queued.current = queueTurns(latest.current.direction, queued.current, direction)
    activity('move')
  }
  function toggle(first?: Direction) {
    const current = latest.current
    if (current.status === 'dead' || current.status === 'won') return
    const status = current.status === 'running' ? 'paused' : 'running'
    activity(current.status === 'ready' ? 'start' : status === 'paused' ? 'pause' : 'resume')
    queued.current = first ? queueTurns(current.direction, [], first) : []
    commit({ ...current, status })
    onActive(true)
    setNotice('')
    board.current?.focus({ preventScroll: true })
  }
  function steer(direction: Direction) {
    if (latest.current.status === 'ready') toggle(direction)
    else turn(direction)
  }
  function choose(next: SnakeSpeed) {
    if (next === speed) return
    lastSpeed = next
    if (over) { onReplay?.(); return }
    setSpeed(next)
    board.current?.focus({ preventScroll: true })
  }
  const swipe = useSwipe(steer)

  const segments = new Map(state.body.map((p, i) => [cellKey(p), i]))
  const foodAt = state.food ? cellKey(state.food) : -1
  const bonus = state.bonus ? cellKey(state.bonus) : -1
  const statusText = state.status === 'ready' ? touch() ? 'Ready for a snack? Tap the board or Start.' : 'Ready for a snack? Press an arrow, tap the board or Start.'
    : state.status === 'dead' ? `Game over. You scored ${state.score} points.`
    : state.status === 'won' ? 'You filled the entire board. Legendary snack energy!'
    : state.status === 'paused' ? notice || 'Paused. Your snake is taking a breather.'
    : state.bonus ? `Golden snack! Grab it for +30 before it fades.` : 'Find the glowing snacks. Give yourself room to turn.'
  const help = <HowToPlay>
    <p>Eat snacks (+10), grow, and avoid walls and yourself. Every 5th snack drops a golden star worth +30 for a short time.</p>
    <p>Steer with arrow keys or WASD while the board is focused, swipe, or use the arrows. Space pauses.</p>
  </HowToPlay>
  const speeds = (hideLabel?: boolean) => <Segmented hideLabel={hideLabel} label="Speed" className="solo-segmented" value={speed} options={speedOptions} onChange={choose} disabled={state.status === 'running' || state.status === 'paused'} />

  if (ended) return <EndScreen onReplay={onReplay}>
    <ResultScreen game="snake" outcome={state.status === 'won' ? 'win' : 'done'} status={statusText}
      title={state.status === 'won' ? 'Board complete' : 'Run over'} newBest={state.newBest}
      detail={`${speedOptions.find(option => option.id === speed)!.label} speed.`}
      stats={[{ label: 'Score', value: state.score }, { label: 'Length', value: state.body.length }, { label: 'Best', value: state.best }]}
      primary={{ label: 'Play again', icon: 'restart', onClick: () => onReplay?.() }}
      actions={onExit ? [{ label: 'Back to arcade', icon: 'grid', onClick: onExit }] : []}>{speeds(true)}</ResultScreen>
    {help}
  </EndScreen>

  return <Stage game="snake" className={`game-content solo retro-game retro-${theme} snake-game`}
    left={<><div className="solo-hero"><StatCard label="Score" value={state.score} /></div>
      <StatCard label="Personal best" value={bests[key] ?? 0} />
      <StatCard label="Length" value={state.body.length} /></>}
    status={<p className="game-status" role="status">{statusText}</p>}
    right={speeds()}
    board={<div className="retro-cabinet"><div className="retro-screen" data-phase={state.status}>
        <div className="game-snake game-swipe" ref={board} tabIndex={0} role="group" aria-label="Snake playfield. Arrow keys or W A S D to steer. Space to pause."
          {...swipe}
          onKeyDown={event => {
            if (event.ctrlKey || event.metaKey || event.altKey) return
            const direction = directionKey(event)
            if (direction) steer(direction)
            const space = event.code === 'Space'
            if (space || (event.key === 'Enter' && event.target === event.currentTarget)) {
              event.preventDefault()
              if (event.repeat) return
              if (over) onReplay?.()
              else if (space || state.status !== 'running') toggle()
            }
          }}>
          {Array.from({ length: SIZE * SIZE }, (_, index) => {
            const x = index % SIZE
            const y = Math.floor(index / SIZE)
            const i = segments.get(index)
            let kind = ''
            if (i !== undefined) {
              const p = state.body[i]
              kind = `${i ? 'game-snake-body' : `game-snake-head boards-face-${state.direction}`} ${side(p, state.body[i - 1])} ${side(p, state.body[i + 1])}`
            } else if (index === foodAt) kind = 'game-snake-food'
            else if (index === bonus) kind = `boards-bonus ${state.bonus!.ticks <= 12 ? 'boards-bonus-ending' : ''}`
            return <span aria-hidden="true" key={index}
              className={`game-snake-cell ${(x + y) % 2 ? 'boards-checker' : ''} ${kind}`}
              style={i ? { '--mix': `${Math.round(100 - 45 * i / (state.body.length - 1))}%` } as React.CSSProperties : undefined}>
              {index === foodAt && <svg viewBox="0 0 24 24">{food[theme]}</svg>}
            </span>
          })}
          {state.pop && state.status === 'running' && <i className="boards-float boards-float-cell" key={state.pop.id} aria-hidden="true"
            style={{ left: `${(state.pop.at.x + .5) / SIZE * 100}%`, top: `${state.pop.at.y / SIZE * 100}%` }}>+{state.pop.points}</i>}
          {(state.status === 'ready' || state.status === 'paused') && <button type="button" className="game-board-overlay" onClick={() => toggle()}>
            <span className="retro-card"><strong>{state.status === 'ready' ? 'Pixel Snake' : 'Paused'}</strong>
              <span>{state.status === 'ready' ? touch() ? 'Tap or swipe to start' : 'Tap or press an arrow to start' : touch() ? 'Tap to resume' : 'Tap or press Space to resume'}</span></span>
          </button>}
          {over && <div className="game-board-overlay retro-ended" aria-hidden="true">
            <span className="retro-card"><strong>{state.status === 'won' ? 'Board complete' : 'Run over'}</strong></span>
          </div>}
        </div>
      </div></div>}
    footer={<>
      {!over && <div className="retro-actions">
        <div className="maze-pad"><DPad onMove={turn} disabled={state.status !== 'running'} /></div>
        <Button className="retro-toggle" variant="primary" icon={state.status === 'running' ? 'pause' : 'play'} onClick={() => toggle()}>
          <span>{state.status === 'ready' ? 'Start run' : state.status === 'running' ? 'Pause' : 'Resume'}</span></Button>
      </div>}
      <Keys rows={[[moveKeys, 'to steer'], [<kbd key="space">Space</kbd>, 'to pause']]} />
      {help}
    </>} />
}
