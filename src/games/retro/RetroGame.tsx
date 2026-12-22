import { useEffect, useRef } from 'react'
import type { HTMLAttributes, ReactNode, Ref } from 'react'
import { useGameBar } from '../../shell/gameBar'
import { Button } from '../../ui'
import { Stage } from '../frame/Stage'
import { StatCard } from '../frame/StatCard'
import type { GameId } from '../ids'
import { EndScreen } from './EndScreen'
import { useLinger } from './useLinger'
import { useThemeName } from './theme'
import './solo.css'
import './retro.css'

export type RetroPhase = 'ready' | 'running' | 'paused' | 'over'
export type RetroStage = Pick<HTMLAttributes<HTMLDivElement>,
  'onKeyDown' | 'onKeyUp' | 'onBlur' | 'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel' | 'onPointerLeave'>
export type RetroGameProps = {
  game?: GameId
  metrics: { label: string; value: ReactNode }[]
  status: string
  phase: RetroPhase
  overlay: { title: string; hint: string }
  canvas: { width: number; height: number; ref: Ref<HTMLCanvasElement>; label: string }
  sound: { on: boolean; toggle: () => void }
  onToggle: () => void
  onReplay?: () => void
  stage?: RetroStage
  controls?: ReactNode // on-screen pad for touch
  keys?: ReactNode     // keyboard help for the side column
  extra?: ReactNode    // one more panel beside the board on wide screens
  result?: ReactNode   // the whole result screen
  help?: ReactNode
}

export function RetroGame({ game = 'bricks', metrics, status, phase, overlay, canvas, sound, onToggle, onReplay, stage = {}, controls, keys, extra, result, help }: RetroGameProps) {
  const board = useRef<HTMLDivElement>(null)
  const theme = useThemeName()
  const bar = useGameBar()
  const ended = useLinger(phase === 'over' && !!result)
  const focusBoard = () => board.current?.focus({ preventScroll: true })
  useEffect(focusBoard, [])
  useEffect(() => { if (phase === 'running') focusBoard() }, [phase])
  const { onKeyDown, onBlur, ...handlers } = stage

  if (ended) return <EndScreen onReplay={onReplay}>{result}{help}</EndScreen>

  return <Stage game={game} ratio={canvas.width / canvas.height} className={`game-content solo retro-game retro-${theme}`}
    left={metrics.map((metric, i) => <div key={metric.label} className={i ? 'solo-cell' : 'solo-cell solo-hero'}><StatCard {...metric} /></div>)}
    status={<p className="game-status" role="status">{status}</p>}
    right={extra}
    board={<div className="retro-cabinet">
      <div className="retro-screen" ref={board} tabIndex={0} role="group" aria-label={canvas.label} data-phase={phase}
        {...handlers}
        // Enter and Space on the overlay button must reach only the button, or one press toggles twice.
        onKeyDown={event => {
          if (event.target !== event.currentTarget && (event.key === 'Enter' || event.key === ' ')) return
          onKeyDown?.(event)
        }}
        // Only report focus leaving the board, not moving inside it.
        onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) onBlur?.(event) }}>
        <canvas ref={canvas.ref} width={canvas.width} height={canvas.height} aria-hidden="true" />
        {(phase === 'ready' || phase === 'paused') && <button type="button" className="game-board-overlay" onClick={onToggle}>
          <span className="retro-card"><strong>{overlay.title}</strong><span>{overlay.hint}</span></span>
        </button>}
        {phase === 'over' && <div className="game-board-overlay retro-ended" aria-hidden="true"><span className="retro-card"><strong>{overlay.title}</strong></span></div>}
      </div>
    </div>}
    footer={<>
      {phase !== 'over' && <div className="retro-actions">
        {controls}
        <Button className="retro-toggle" variant="primary" icon={phase === 'running' ? 'pause' : 'play'}
          // While playing the board keeps the keyboard.
          onPointerDown={event => event.preventDefault()} onClick={onToggle}>
          <span>{phase === 'ready' ? 'Start' : phase === 'running' ? 'Pause' : 'Resume'}</span></Button>
        {!bar && <Button aria-pressed={sound.on} onClick={sound.toggle}>{sound.on ? 'Sound on' : 'Sound off'}</Button>}
      </div>}
      {keys}
      {help}
    </>} />
}
