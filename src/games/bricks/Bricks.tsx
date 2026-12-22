import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { Button, Icon } from '../../ui'
import { ResultScreen } from '../frame/ResultScreen'
import { StatCard } from '../frame/StatCard'
import { HoldButton } from '../retro/HoldButton'
import { Keys } from '../retro/Keys'
import { arrowKeys } from '../retro/keyHints'
import { Lives } from '../retro/Lives'
import { RetroGame } from '../retro/RetroGame'
import { touch } from '../retro/touch'
import type { RetroPhase } from '../retro/RetroGame'
import { useRetroSound } from '../retro/sound'
import type { RetroCue } from '../retro/sound'
import { useThemeName } from '../retro/theme'
import { useCanvasLoop } from '../retro/useCanvasLoop'
import { usePauseWhenAway } from '../retro/usePauseWhenAway'
import { HowToPlay } from '../shared'
import type { GameProps } from '../shared'
import { createFx, draw, updateFx } from './draw'
import { buildBricks, createGame, HEIGHT, launch, step, waiting, WIDTH } from './engine'
import type { Game, GameEvent, Input } from './engine'
import { levelName, levels } from './levels'

const cues: Partial<Record<GameEvent['type'], RetroCue>> = {
  wall: 'hit', paddle: 'hit', hit: 'hit', break: 'break', launch: 'shoot', power: 'power', lost: 'hurt', level: 'level', over: 'over',
}
const TAP_SLOP = 10

// Steel never breaks, so it is not counted.
const breakable = (bricks: Game['bricks']) => bricks.reduce((n, brick) => n + Number(brick.kind !== 'steel'), 0)
function hudOf(game: Game) {
  return { score: game.score, level: game.level, lives: game.lives, left: breakable(game.bricks), waiting: waiting(game) }
}

export function Bricks({ bests, onRecord, onActive, onComplete, onActivity, onReplay, onExit }: GameProps) {
  const [game] = useState(() => createGame())
  const [fx] = useState(() => createFx(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false))
  const [hud, setHud] = useState(() => hudOf(game))
  const [phase, setPhase] = useState<RetroPhase>('ready')
  const [startBest] = useState(() => bests.bricksScore ?? 0)
  const live = useRef<RetroPhase>('ready')
  const shown = useRef(hud)
  const input = useRef<Input>({ left: false, right: false, pointer: null })
  const held = useRef({ keyLeft: false, keyRight: false, padLeft: false, padRight: false })
  const press = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const sound = useRetroSound()
  const theme = useThemeName()

  useEffect(() => () => onActive(false), [onActive])
  usePauseWhenAway(pause)

  function setRun(next: RetroPhase) {
    live.current = next
    setPhase(next)
  }
  function metrics() {
    return { score: game.score, level: game.level, lives: game.lives }
  }
  function activity(action: 'start' | 'pause' | 'resume') {
    onActivity?.({ kind: 'game', game: 'bricks', action, metrics: metrics() })
  }
  function syncHud() {
    const next = hudOf(game)
    const last = shown.current
    if (next.score === last.score && next.level === last.level && next.lives === last.lives && next.left === last.left && next.waiting === last.waiting) return
    shown.current = next
    setHud(next)
  }
  function release() {
    held.current = { keyLeft: false, keyRight: false, padLeft: false, padRight: false }
    input.current.left = input.current.right = false
    press.current = null
  }
  function hold(key: keyof typeof held.current, down: boolean) {
    const keys = held.current
    keys[key] = down
    input.current.left = keys.keyLeft || keys.padLeft
    input.current.right = keys.keyRight || keys.padRight
    // The keys take over from wherever the pointer last was.
    if (down) input.current.pointer = null
  }
  function pause() {
    if (live.current !== 'running') return
    release()
    setRun('paused')
    activity('pause')
  }
  function toggle() {
    const current = live.current
    if (current === 'over') return
    if (current === 'running') { pause(); return }
    onActive(true)
    setRun('running')
    activity(current === 'ready' ? 'start' : 'resume')
  }
  function fire(events: GameEvent[]) {
    for (const event of events) {
      const cue = cues[event.type]
      if (cue) sound.play(cue)
    }
  }
  function serve() {
    if (live.current !== 'running') return
    fire(launch(game, Math.random))
    syncHud()
  }
  function tick(dt: number) {
    if (live.current !== 'running') return
    const events = step(game, dt, input.current, Math.random)
    updateFx(fx, game, events, dt)
    fire(events)
    for (const event of events) {
      if (event.type === 'level') onActivity?.({ kind: 'game', game: 'bricks', action: 'match', metrics: { score: game.score, level: event.cleared, lives: game.lives } })
    }
    syncHud()
    if (game.over) {
      release()
      setRun('over')
      onActive(false)
      onRecord('bricksScore', game.score, 'max')
      onComplete?.('loss')
    }
  }
  useCanvasLoop(canvas, { width: WIDTH, height: HEIGHT, running: phase === 'running', step: tick, draw: ctx => draw(ctx, game, fx, theme, live.current === 'ready') })

  function point(event: PointerEvent<HTMLElement>) {
    const rect = canvas.current!.getBoundingClientRect()
    if (rect.width) input.current.pointer = (event.clientX - rect.left) / rect.width * WIDTH
  }
  function keyName(event: KeyboardEvent) {
    const key = event.key.toLowerCase()
    return key === 'arrowleft' || key === 'a' ? 'keyLeft' : key === 'arrowright' || key === 'd' ? 'keyRight' : null
  }
  const stage = {
    onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      const direction = keyName(event)
      if (direction) {
        event.preventDefault()
        if (live.current === 'running') hold(direction, true)
        return
      }
      const space = event.code === 'Space'
      if (!space && event.key !== 'Enter' && event.key.toLowerCase() !== 'p') return
      event.preventDefault()
      if (event.repeat) return
      if (live.current === 'over') onReplay?.()
      else if (live.current === 'running' && event.key.toLowerCase() !== 'p' && waiting(game)) serve()
      else toggle()
    },
    onKeyUp(event: KeyboardEvent<HTMLDivElement>) {
      const direction = keyName(event)
      if (direction) hold(direction, false)
    },
    onBlur: release,
    onPointerDown(event: PointerEvent<HTMLDivElement>) {
      if (live.current !== 'running' || event.button > 0) return
      try { event.currentTarget.setPointerCapture?.(event.pointerId) } catch { /* pointer already gone */ }
      press.current = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false }
      point(event)
    },
    onPointerMove(event: PointerEvent<HTMLDivElement>) {
      if (live.current !== 'running') return
      // A resting mouse must not fight the keys, so only real movement counts.
      if (event.pointerType === 'mouse' ? !event.movementX && !event.movementY && !press.current : press.current?.id !== event.pointerId) return
      const from = press.current
      if (from && Math.hypot(event.clientX - from.x, event.clientY - from.y) > TAP_SLOP) from.moved = true
      point(event)
    },
    onPointerUp(event: PointerEvent<HTMLDivElement>) {
      const from = press.current
      if (!from || from.id !== event.pointerId) return
      press.current = null
      // A drag only steers; a tap or click serves.
      if (event.pointerType === 'mouse' || !from.moved) serve()
    },
    onPointerCancel() { press.current = null },
  }

  const best = Math.max(bests.bricksScore ?? 0, hud.score)
  const status = phase === 'ready' ? touch() ? 'Press Start, then tap to launch the ball.' : 'Press Start, then tap or press Space to launch the ball.'
    : phase === 'paused' ? 'Paused. The wall can wait.'
    : phase === 'over' ? `Game over. You scored ${hud.score} points and reached level ${hud.level}.`
    : hud.waiting ? `Level ${hud.level}: ${levelName(hud.level, theme)}. ${touch() ? 'Tap' : 'Tap or press Space'} to launch.`
    : `Level ${hud.level}: ${levelName(hud.level, theme)}. Keep the ball in play.`
  const total = breakable(buildBricks(hud.level))
  const nights = levels.length
  const help = <HowToPlay>
    <p>Clear every brick to reach the next level. The ball leaves the paddle at a sharper angle the nearer it lands to an end.</p>
    <p>Bordered bricks take two hits. Striped steel bricks never break and do not need to.</p>
    <p>Catch falling tags: W wide desk, E extra balls, S slow time, N sticky notes, L extra life.</p>
    <p>Drag or move the mouse over the board, or use arrows and A or D. Space or a tap launches. Space or P pauses.</p>
  </HowToPlay>

  return <RetroGame game="bricks"
    metrics={[{ label: 'Score', value: hud.score.toLocaleString('en-US') }, { label: 'Best', value: best.toLocaleString('en-US') }, { label: 'Level', value: hud.level }, { label: 'Lives', value: <Lives theme={theme} lives={hud.lives} /> }]}
    status={status} phase={phase} sound={sound} onToggle={toggle} onReplay={onReplay} stage={stage}
    overlay={phase === 'ready' ? { title: 'Brick Breaker', hint: touch() ? 'Tap to start' : 'Tap or press Space to start' }
      : phase === 'paused' ? { title: 'Paused', hint: touch() ? 'Tap to resume' : 'Tap or press Space to resume' } : { title: 'Out of balls', hint: '' }}
    canvas={{ width: WIDTH, height: HEIGHT, ref: canvas, label: 'Brick Breaker board. Move with the arrow keys, A and D, mouse or finger. Space launches and pauses, P pauses.' }}
    controls={<div className="retro-pad">
      <HoldButton label="Move paddle left" disabled={phase !== 'running'} onPress={() => hold('padLeft', true)} onRelease={() => hold('padLeft', false)}><Icon name="arrow-left" size={30} /></HoldButton>
      <Button disabled={phase !== 'running' || !hud.waiting}
        onPointerDown={event => event.preventDefault()} onClick={serve}>Launch</Button>
      <HoldButton label="Move paddle right" className="pad-last" disabled={phase !== 'running'} onPress={() => hold('padRight', true)} onRelease={() => hold('padRight', false)}><Icon name="arrow-right" size={30} /></HoldButton>
    </div>}
    keys={<Keys rows={[[arrowKeys, 'or the mouse to move'], [<kbd key="space">Space</kbd>, 'to launch and pause']]} />}
    extra={<div className="retro-extra">
      <StatCard label={`Level ${hud.level}`} value={levelName(hud.level, theme)}
        detail={<span className="retro-dots" role="img" aria-label={`Level ${(hud.level - 1) % nights + 1} of ${nights}`}>{levels.map((level, i) => <i key={level.name} className={i <= (hud.level - 1) % nights ? 'is-on' : ''} />)}</span>} />
      <StatCard label="Bricks cleared" value={<>{total - hud.left} <small>of {total}</small></>}
        detail={<span className="retro-meter" aria-hidden="true"><i style={{ width: `${(total - hud.left) / total * 100}%` }} /></span>} />
    </div>}
    result={<ResultScreen game="bricks" outcome="done" title="Out of balls" status={status}
      detail={`You reached ${levelName(hud.level, theme)}, level ${hud.level}.`} newBest={hud.score > startBest}
      stats={[{ label: 'Score', value: hud.score.toLocaleString('en-US') }, { label: 'Level', value: hud.level }, { label: 'Best', value: best.toLocaleString('en-US') }]}
      primary={{ label: 'Play again', icon: 'restart', onClick: () => onReplay?.() }}
      actions={onExit ? [{ label: 'Back to arcade', icon: 'grid', onClick: onExit }] : []} />}
    help={help} />
}
