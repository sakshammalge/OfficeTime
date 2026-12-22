import { useCallback, useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { directionKey } from '../controls'
import { RetroGame, type RetroPhase } from '../retro/RetroGame'
import { touch } from '../retro/touch'
import { useRetroSound, type RetroCue } from '../retro/sound'
import { ResultScreen } from '../frame/ResultScreen'
import { DPad } from '../retro/DPad'
import { Keys } from '../retro/Keys'
import { moveKeys } from '../retro/keyHints'
import { Lives } from '../retro/Lives'
import { useThemeName } from '../retro/theme'
import { useCanvasLoop } from '../retro/useCanvasLoop'
import { usePauseWhenAway } from '../retro/usePauseWhenAway'
import type { Direction } from '../rules'
import { HowToPlay, type GameProps } from '../shared'
import { CAST, draw, HEIGHT, WIDTH } from './draw'
import { createGame, step, steer, type MazeEvent, type MazeGame } from './engine'

const DRAG = 18
const CUES: Record<MazeEvent, RetroCue> = { crumb: 'eat', power: 'power', bump: 'break', bonus: 'win', hurt: 'hurt', level: 'level', extra: 'level', over: 'over' }
const hudOf = (game: MazeGame) => ({ score: game.score, lives: game.lives, level: game.level, mode: game.mode, bumped: game.bumped, flustered: game.fluster > 0 })
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

export function Maze({ bests, onRecord, onActive, onComplete, onActivity, onReplay, onExit }: GameProps) {
  const [game] = useState(() => createGame())
  const [hud, setHud] = useState(() => hudOf(game))
  const [phase, setPhase] = useState<RetroPhase>('ready')
  const [result, setResult] = useState<{ best: number; newBest: boolean } | null>(null)
  const phaseRef = useRef<RetroPhase>('ready')
  const shown = useRef(hud)
  const drag = useRef<{ id: number; x: number; y: number; turned: boolean } | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const theme = useThemeName()
  const sound = useRetroSound()
  const [reduced] = useState(reducedMotion)
  const cast = CAST[theme]

  useEffect(() => {
    onActive(false)
    return () => onActive(false)
  }, [onActive])

  function go(next: RetroPhase) {
    phaseRef.current = next
    setPhase(next)
  }
  function activity(action: 'start' | 'pause' | 'resume' | 'match', level = game.level) {
    onActivity?.({ kind: 'game', game: 'maze', action, metrics: { score: game.score, level, lives: game.lives } })
  }
  function toggle() {
    const current = phaseRef.current
    if (current === 'over') return
    if (current === 'running') { activity('pause'); go('paused'); return }
    activity(current === 'ready' ? 'start' : 'resume')
    if (current === 'ready') onActive(true)
    go('running')
  }
  const pause = useCallback(() => {
    if (phaseRef.current !== 'running') return
    phaseRef.current = 'paused'
    setPhase('paused')
    onActivity?.({ kind: 'game', game: 'maze', action: 'pause', metrics: { score: game.score, level: game.level, lives: game.lives } })
  }, [game, onActivity])
  usePauseWhenAway(pause)

  function turn(direction: Direction) {
    if (phaseRef.current === 'ready') toggle()
    if (phaseRef.current === 'running') steer(game, direction)
  }

  function finish() {
    const previous = bests.mazeScore ?? 0
    go('over')
    setResult({ best: Math.max(previous, game.score), newBest: game.score > previous })
    onActive(false)
    onRecord('mazeScore', game.score, 'max')
    onComplete?.('loss')
  }

  useCanvasLoop(canvas, {
    width: WIDTH,
    height: HEIGHT,
    running: phase === 'running',
    step: dt => {
      if (phaseRef.current !== 'running') return
      for (const event of step(game, dt, Math.random)) {
        sound.play(CUES[event])
        if (event === 'level') activity('match')
        if (event === 'over') finish()
      }
      const next = hudOf(game)
      if (Object.entries(next).some(([name, value]) => shown.current[name as keyof typeof next] !== value)) {
        shown.current = next
        setHud(next)
      }
    },
    draw: (ctx, time) => draw(ctx, game, theme, time, reduced, phaseRef.current === 'ready'),
  })

  // A drag can turn again and again without lifting: each turn starts a new measurement.
  function dragged(event: PointerEvent, distance: number) {
    const from = drag.current
    if (!from || from.id !== event.pointerId) return
    const x = event.clientX - from.x
    const y = event.clientY - from.y
    if (Math.max(Math.abs(x), Math.abs(y)) < distance) return
    drag.current = { id: from.id, x: event.clientX, y: event.clientY, turned: true }
    turn(Math.abs(x) > Math.abs(y) ? x > 0 ? 'right' : 'left' : y > 0 ? 'down' : 'up')
  }

  const status = phase === 'over' ? `Game over. You scored ${hud.score} points and reached level ${hud.level}.`
    : phase === 'ready' ? 'Collect every crumb. Press an arrow, swipe or Start.'
    : phase === 'paused' ? 'Paused. The chase waits for you.'
    : hud.mode === 'getset' ? `Level ${hud.level}. Get set, pick your first turn.`
    : hud.mode === 'dying' ? 'Caught! Your crumbs stay collected.'
    : hud.mode === 'clear' ? `Level ${hud.level} cleared.`
    : hud.flustered ? 'They are flustered. Bump them for bonus points.'
    : `Grab the ${cast.power} to turn the tables.`

  const best = Math.max(bests.mazeScore ?? 0, hud.score)
  const help = <HowToPlay>
    <p>Guide {cast.hero} and collect every crumb. Dodge {cast.villains.slice(0, 3).join(', ')} and {cast.villains[3]}.</p>
    <p>{cast.villains[0]} heads straight for you, {cast.villains[1]} aims ahead of you, {cast.villains[2]} closes in from the other side and {cast.villains[3]} drifts off when near.</p>
    <p>The {cast.power} fluster everyone: bump them for 200, 400, 800 and 1600. A ! above a villain means it is about to recover. The {cast.bonus} appears twice per maze. Extra life at 10,000.</p>
    <p>Arrow keys or WASD, swipe or drag, or use the arrows. Early turns are remembered. Side tunnels wrap around. Space or P pauses.</p>
  </HowToPlay>

  return <div ref={root} className="solo-end"
    // Buttons must not steal focus from the board, or pressing one would pause the run.
    onPointerDown={event => { if ((event.target as Element).closest('button')) event.preventDefault() }}>
    <RetroGame game="maze"
      metrics={[{ label: 'Score', value: hud.score.toLocaleString('en-US') }, { label: 'Best', value: best.toLocaleString('en-US') }, { label: 'Level', value: hud.level },
        { label: 'Lives', value: <Lives theme={theme} lives={hud.lives} /> }]}
      status={status}
      phase={phase}
      onReplay={onReplay}
      overlay={phase === 'ready' ? { title: 'Maze Chase', hint: touch() ? 'Tap to start' : 'Tap, press Space or an arrow to start' }
        : phase === 'paused' ? { title: 'Paused', hint: touch() ? 'Tap to resume' : 'Tap or press Space to resume' }
        : { title: 'Caught out', hint: '' }}
      canvas={{ width: WIDTH, height: HEIGHT, ref: canvas, label: 'Maze Chase playfield. Arrow keys or W A S D to steer. Space or P to pause.' }}
      sound={sound}
      onToggle={toggle}
      stage={{
        onKeyDown: event => {
          if (event.ctrlKey || event.metaKey || event.altKey) return
          const direction = directionKey(event)
          if (direction) { turn(direction); return }
          const space = event.code === 'Space'
          const p = event.key.toLowerCase() === 'p'
          if (!space && !p) return
          event.preventDefault()
          if (event.repeat) return
          if (phaseRef.current === 'over') { if (space) onReplay?.() }
          else if (space || phaseRef.current !== 'ready') toggle()
        },
        onBlur: event => { if (!root.current?.contains(event.relatedTarget)) pause() },
        onPointerDown: event => {
          if (event.pointerType === 'mouse' || (event.target as Element).closest('button')) return
          try { event.currentTarget.setPointerCapture?.(event.pointerId) } catch { /* pointer already gone */ }
          drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, turned: false }
        },
        onPointerMove: event => dragged(event, DRAG),
        onPointerUp: event => {
          if (!drag.current?.turned) dragged(event, DRAG)
          drag.current = null
        },
        onPointerCancel: () => { drag.current = null },
      }}
      controls={<div className="maze-pad"><DPad onMove={turn} disabled={phase === 'paused'} /></div>}
      keys={<Keys rows={[[moveKeys, 'to steer'], [<kbd key="space">Space</kbd>, 'to pause']]} />}
      result={result && <ResultScreen game="maze" outcome="done" status={status} title="Run over" newBest={result.newBest}
        detail={`The chase ended on level ${hud.level}.`}
        stats={[{ label: 'Score', value: hud.score.toLocaleString('en-US') }, { label: 'Level', value: hud.level }, { label: 'Villains bumped', value: hud.bumped }, { label: 'Best', value: result.best.toLocaleString('en-US') }]}
        primary={{ label: 'Play again', icon: 'restart', onClick: () => onReplay?.() }}
        actions={onExit ? [{ label: 'Back to arcade', icon: 'grid', onClick: onExit }] : []} />}
      help={help}
    />
  </div>
}
