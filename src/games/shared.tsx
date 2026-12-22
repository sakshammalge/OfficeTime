import type { ReactNode } from 'react'
import type { Direction } from './rules'
import type { GameOutcome, PlayMoment } from '../companion/dialogue'
import type { GameActivity } from '../companion/activity'

export type RecordScore = (key: string, value: number, mode: 'max' | 'min' | 'add') => void
// Handed to poker so its full-screen table can keep showing the user's finish-time countdown.
export type FinishClock = { parts: string[]; hasTimer: boolean; completed: boolean }
export type GameProps = {
  bests: Record<string, number>
  onRecord: RecordScore
  onActive: (active: boolean) => void
  onComplete?: (outcome: GameOutcome) => void
  onActivity?: (event: GameActivity) => void
  mode?: 'solo' | 'duo'
  onMoment?: (moment: PlayMoment) => void
  finish?: FinishClock
  onExit?: () => void
  onTurn?: (yourTurn: boolean) => void
  onReplay?: () => void // start a fresh run in the same mode
  onBackToChoice?: () => void // online lobby: back to "who are you playing?"
}

export function Metric({ label, value }: { label: string; value: string | number }) {
  return <div className="game-metric"><span>{label}</span><strong>{value}</strong></div>
}

export function Directions({ onMove, disabled = false }: {
  onMove: (direction: Direction) => void
  disabled?: boolean
}) {
  return <div className="game-directions" aria-label="Direction controls">
    {(['up', 'left', 'down', 'right'] as Direction[]).map((direction, i) =>
      <button className={`game-direction game-direction-${direction}`} type="button"
        aria-label={`Move ${direction}`} disabled={disabled}
        onClick={() => onMove(direction)} key={direction}>{['↑', '←', '↓', '→'][i]}</button>)}
  </div>
}

export function HowToPlay({ children }: { children: ReactNode }) {
  return <details className="game-howto"><summary>How to play</summary><div className="game-rules">{children}</div></details>
}

export function Choice<T extends string>({ label, value, options, onChange, disabled }: {
  label: string
  value: T
  options: readonly { id: T; label: string; hint?: string }[]
  onChange: (id: T) => void
  disabled?: boolean
}) {
  return <div className="game-choice" role="group" aria-label={label}>
    <span className="game-choice-label">{label}</span>
    <div className="game-choice-options">{options.map(option =>
      <button type="button" key={option.id} aria-pressed={option.id === value} title={option.hint}
        disabled={disabled} onClick={() => onChange(option.id)}>{option.label}</button>)}</div>
  </div>
}

// Not a live region: each game keeps its own single status line.
export function ResultCard({ title, detail, stats, newBest, onReplay, onExit, replayLabel = 'Play again', children }: {
  title: ReactNode
  detail?: ReactNode
  stats?: { label: string; value: string | number }[]
  newBest?: boolean
  onReplay?: () => void
  onExit?: () => void
  replayLabel?: string
  children?: ReactNode
}) {
  return <div className="game-result">
    {newBest && <span className="game-result-badge">New personal best</span>}
    <h3>{title}</h3>
    {detail && <p className="game-result-detail">{detail}</p>}
    {!!stats?.length && <dl className="game-result-stats">{stats.map(stat =>
      <div key={stat.label}><dt>{stat.label}</dt><dd>{stat.value}</dd></div>)}</dl>}
    {children}
    {(onReplay || onExit) && <div className="game-result-actions">
      {onReplay && <button type="button" className="game-button" onClick={onReplay}>{replayLabel}</button>}
      {onExit && <button type="button" className="game-button game-button-quiet" onClick={onExit}>Arcade</button>}
    </div>}
  </div>
}
