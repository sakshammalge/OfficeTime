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
