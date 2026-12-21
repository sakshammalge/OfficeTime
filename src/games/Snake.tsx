import { useCallback, useEffect, useRef, useState } from 'react'
import { advanceSnake, freeFood, queueTurns, snakeSpeeds } from './rules'
import type { Direction, Point, SnakeRun, SnakeSpeed } from './rules'
import { Choice, Directions, HowToPlay, Metric, ResultCard } from './shared'
import { directionKey, useSwipe } from './controls'
import type { GameProps } from './shared'
import './boards.css'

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
  const summary = useRef<HTMLDivElement>(null)
  const commit = useCallback((next: SnakeState) => {
    latest.current = next
    setState(next)
  }, [])
  const over = state.status === 'dead' || state.status === 'won'
  const { key, ms } = snakeSpeeds[speed]

  useEffect(() => { bestsRef.current = bests })
  useEffect(() => { board.current?.focus({ preventScroll: true }) }, [])
  useEffect(() => { if (over) summary.current?.scrollIntoView?.({ block: 'nearest' }) }, [over])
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
  const food = state.food ? cellKey(state.food) : -1
  const bonus = state.bonus ? cellKey(state.bonus) : -1
  const statusText = state.status === 'ready' ? 'Ready for a snack? Press an arrow, tap the board or Start.'
    : state.status === 'dead' ? `Game over. You scored ${state.score} points.`
    : state.status === 'won' ? 'You filled the entire board. Legendary snack energy!'
    : state.status === 'paused' ? notice || 'Paused. Your snake is taking a breather.'
    : state.bonus ? `Golden snack! Grab it for +30 before it fades.` : 'Find the glowing snacks. Give yourself room to turn.'
  return <div className="game-content boards-game">
    <div className="game-metrics boards-metrics"><Metric label="Score" value={state.score} />
      <Metric label="Personal best" value={bests[key] ?? 0} />
      <Metric label="Length" value={state.body.length} /></div>
    <div className="boards-play boards-snake">
      <div className="boards-top">
        <Choice label="Speed" value={speed} options={speedOptions} onChange={choose} disabled={state.status === 'running' || state.status === 'paused'} />
        <p className="game-status" role="status">{statusText}</p>
      </div>
      <div className="boards-stage">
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
            } else if (index === food) kind = 'game-snake-food'
            else if (index === bonus) kind = `boards-bonus ${state.bonus!.ticks <= 12 ? 'boards-bonus-ending' : ''}`
            return <span aria-hidden="true" key={index}
              className={`game-snake-cell ${(x + y) % 2 ? 'boards-checker' : ''} ${kind}`}
              style={i ? { '--mix': `${Math.round(100 - 60 * i / (state.body.length - 1))}%` } as React.CSSProperties : undefined} />
          })}
          {state.pop && state.status === 'running' && <i className="boards-float boards-float-cell" key={state.pop.id} aria-hidden="true"
            style={{ left: `${(state.pop.at.x + .5) / SIZE * 100}%`, top: `${state.pop.at.y / SIZE * 100}%` }}>+{state.pop.points}</i>}
          {(state.status === 'ready' || state.status === 'paused') && <button type="button" className="game-board-overlay" onClick={() => toggle()}>
            <strong>{state.status === 'ready' ? 'SNACK TIME' : 'BREATHER'}</strong>
            <span>{state.status === 'ready' ? 'Tap or press an arrow to start' : 'Tap or press Space to resume'}</span>
          </button>}
          {over && <div className="game-board-overlay boards-overlay-end" aria-hidden="true">
            <strong>{state.status === 'won' ? 'BOARD COMPLETE' : 'NICE RUN'}</strong>
          </div>}
        </div>
      </div>
      <div className="boards-bottom">
        {over ? <div ref={summary}>
          <ResultCard title={state.status === 'won' ? 'Board complete' : 'Run over'} newBest={state.newBest} onReplay={onReplay} onExit={onExit}
            stats={[{ label: 'Score', value: state.score }, { label: 'Length', value: state.body.length }, { label: 'Best', value: state.best }]} />
        </div> : <div className="game-control-row boards-controls">
          <button type="button" className="game-button" onClick={() => toggle()}>
            {state.status === 'ready' ? '▶ Start run' : state.status === 'running' ? 'Ⅱ Pause' : '▶ Resume'}</button>
          <Directions onMove={turn} disabled={state.status !== 'running'} />
        </div>}
        <HowToPlay>
          <p>Eat snacks (+10), grow, and avoid walls and yourself. Every 5th snack drops a golden star worth +30 for a short time.</p>
          <p>Steer with arrow keys or WASD while the board is focused, swipe, or use the arrows. Space pauses.</p>
        </HowToPlay>
      </div>
    </div>
  </div>
}
