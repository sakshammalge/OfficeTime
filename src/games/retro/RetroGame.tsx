import { useEffect, useRef } from 'react'
import type { CSSProperties, HTMLAttributes, ReactNode, Ref } from 'react'
import { Metric } from '../shared'
import '../boards.css'
import './retro.css'

export type RetroPhase = 'ready' | 'running' | 'paused' | 'over'
export type RetroStage = Pick<HTMLAttributes<HTMLDivElement>,
  'onKeyDown' | 'onKeyUp' | 'onBlur' | 'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel' | 'onPointerLeave'>
export type RetroGameProps = {
  metrics: { label: string; value: string | number }[]
  status: string
  phase: RetroPhase
  overlay: { title: string; hint: string }
  canvas: { width: number; height: number; ref: Ref<HTMLCanvasElement>; label: string }
  sound: { on: boolean; toggle: () => void }
  onToggle: () => void
  stage?: RetroStage
  controls?: ReactNode
  result?: ReactNode
  help?: ReactNode
}

export function RetroGame({ metrics, status, phase, overlay, canvas, sound, onToggle, stage = {}, controls, result, help }: RetroGameProps) {
  const board = useRef<HTMLDivElement>(null)
  const summary = useRef<HTMLDivElement>(null)
  const focusBoard = () => board.current?.focus({ preventScroll: true })
  useEffect(focusBoard, [])
  useEffect(() => {
    if (phase === 'running') focusBoard()
    if (phase === 'over') summary.current?.scrollIntoView?.({ block: 'nearest' })
  }, [phase])
  const { onKeyDown, onBlur, ...handlers } = stage
  const ratio = { '--ratio': canvas.width / canvas.height } as CSSProperties

  return <div className="game-content retro-game">
    <div className="retro-play">
      <div className="game-metrics boards-metrics">{metrics.map(metric => <Metric key={metric.label} {...metric} />)}</div>
      <div className="retro-stage" style={ratio}>
        <div className="retro-cabinet">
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
              <strong>{overlay.title}</strong><span>{overlay.hint}</span>
            </button>}
            {phase === 'over' && <div className="game-board-overlay boards-overlay-end" aria-hidden="true"><strong>{overlay.title}</strong></div>}
          </div>
        </div>
      </div>
      <div className="retro-side">
        <p className="game-status" role="status">{status}</p>
        {phase !== 'over' && controls}
        <div className="retro-buttons">
          {phase !== 'over' && <button type="button" className="game-button" onClick={onToggle}>
            {phase === 'ready' ? '▶ Start' : phase === 'running' ? 'Ⅱ Pause' : '▶ Resume'}</button>}
          <button type="button" className="game-button game-button-quiet" aria-pressed={sound.on} onClick={sound.toggle}>
            {sound.on ? 'Sound on' : 'Sound off'}</button>
        </div>
        {phase === 'over' && result && <div ref={summary}>{result}</div>}
        {help}
      </div>
    </div>
  </div>
}
