import { useCallback, useEffect, useRef, useState } from 'react'
import { freeFood, queueSnakeDirection, stepSnake } from './rules'
import type { Direction, Point } from './rules'
import { Directions, Metric } from './shared'
import { directionKey } from './controls'
import type { GameProps } from './shared'

const SIZE = 16
type SnakeState = {
  body: Point[]
  food: Point | null
  direction: Direction
  score: number
  status: 'ready' | 'running' | 'paused' | 'dead' | 'won'
}
function initialSnake(): SnakeState {
  const body = [{ x: 7, y: 8 }, { x: 6, y: 8 }, { x: 5, y: 8 }]
  return { body, food: freeFood(body, SIZE), direction: 'right', score: 0, status: 'ready' }
}

export function Snake({ bests, onRecord, onActive, onComplete, onActivity }: GameProps) {
  const [state, setState] = useState(initialSnake)
  const latest = useRef(state)
  const queued = useRef<Direction | null>(null)
  const [notice, setNotice] = useState('')
  const board = useRef<HTMLDivElement>(null)
  const commit = useCallback((next: SnakeState) => {
    latest.current = next
    setState(next)
  }, [])
  useEffect(() => {
    onActive(false)
    function hide() {
      if (document.hidden && latest.current.status === 'running') {
        commit({ ...latest.current, status: 'paused' })
        queued.current = null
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
      const direction = queued.current ?? current.direction
      queued.current = null
      const result = stepSnake(current.body, direction, current.food, SIZE)
      const food = result.ate ? freeFood(result.body, SIZE) : current.food
      const score = current.score + (result.ate ? 10 : 0)
      if (result.ate) onActivity?.({ kind: 'game', game: 'snake', action: 'food', metrics: { score, length: result.body.length } })
      const status = result.dead ? 'dead' : food === null ? 'won' : 'running'
      commit({ body: result.body, food, direction, score, status })
      if (status === 'dead' || status === 'won') {
        onActive(false)
        onRecord('snakeScore', score, 'max')
        onComplete?.(status === 'won' ? 'win' : 'loss')
      }
    }, 140)
    return () => clearInterval(timer)
  }, [state.status, onActive, onRecord, onComplete, onActivity, commit])

  function turn(direction: Direction) {
    if (latest.current.status !== 'running') return
    queued.current = queueSnakeDirection(latest.current.direction, queued.current, direction)
    onActivity?.({ kind: 'game', game: 'snake', action: 'move', metrics: { score: latest.current.score, length: latest.current.body.length } })
  }
  function toggle() {
    const current = latest.current
    if (current.status === 'dead' || current.status === 'won') return
    const status = current.status === 'running' ? 'paused' : 'running'
    onActivity?.({ kind: 'game', game: 'snake', action: current.status === 'ready' ? 'start' : status === 'paused' ? 'pause' : 'resume', metrics: { score: current.score, length: current.body.length } })
    commit({ ...current, status })
    queued.current = null
    onActive(true)
    setNotice('')
    board.current?.focus()
  }
  const statusText = state.status === 'ready' ? 'Ready for a snack? Press Start, then steer.'
    : state.status === 'dead' ? 'End of the trail! Hit Restart for a fresh snack run.'
    : state.status === 'won' ? 'You filled the entire board. Legendary snack energy!'
    : state.status === 'paused' ? notice || 'Paused. Your snake is taking a breather.'
    : 'Find the glowing snacks. Give yourself room to turn.'
  return <div className="game-content">
    <div className="game-metrics"><Metric label="Score" value={state.score} />
      <Metric label="Personal best" value={bests.snakeScore ?? 0} />
      <Metric label="Length" value={state.body.length} /></div>
    <p className="game-rules">Eat snacks (+10), grow, and avoid walls or yourself. Arrow keys / WASD work only with the board focused. Space pauses.</p>
    <div className="game-snake" ref={board} tabIndex={0} role="group" aria-label="Snake playfield. Arrow keys or W A S D to steer. Space to pause."
      onKeyDown={event => {
        const direction = directionKey(event)
        if (direction) turn(direction)
        if (event.code === 'Space') { event.preventDefault(); if (!event.repeat) toggle() }
      }}>
      {Array.from({ length: SIZE * SIZE }, (_, index) => {
        const x = index % SIZE
        const y = Math.floor(index / SIZE)
        const segment = state.body.findIndex(p => p.x === x && p.y === y)
        const food = state.food?.x === x && state.food?.y === y
        return <span aria-hidden="true" key={index}
          className={`game-snake-cell ${segment === 0 ? 'game-snake-head' : segment > 0 ? 'game-snake-body' : ''} ${food ? 'game-snake-food' : ''}`} />
      })}
      {state.status !== 'running' && <div className="game-board-overlay" aria-hidden="true">
        <strong>{state.status === 'ready' ? 'SNACK TIME' : state.status === 'paused' ? 'BREATHER' : state.status === 'won' ? 'BOARD COMPLETE' : 'NICE RUN'}</strong>
        <span>{state.status === 'ready' ? 'Start your sidequest below' : state.status === 'paused' ? 'Resume below' : `${state.score} points`}</span>
      </div>}
    </div>
    <div className="game-control-row"><button type="button" className="game-button"
      disabled={state.status === 'dead' || state.status === 'won'} onClick={toggle}>
      {state.status === 'ready' ? '▶ Start run' : state.status === 'running' ? 'Ⅱ Pause' : '▶ Resume'}</button>
      <Directions onMove={turn} disabled={state.status !== 'running'} /></div>
    <p className="game-status" role="status">{statusText}</p>
  </div>
}
