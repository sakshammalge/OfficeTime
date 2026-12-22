import { Icon } from '../../ui'
import type { Direction } from '../rules'

const arrows = [['up', 'arrow-up'], ['left', 'arrow-left'], ['down', 'arrow-down'], ['right', 'arrow-right']] as const

export function DPad({ onMove, disabled = false }: { onMove: (direction: Direction) => void; disabled?: boolean }) {
  return <div className="dpad" role="group" aria-label="Direction controls">
    {arrows.map(([direction, icon]) => <button key={direction} type="button" disabled={disabled}
      className={`ui-button ui-button-secondary dpad-${direction}`} aria-label={`Move ${direction}`}
      // The board keeps keyboard focus.
      onPointerDown={event => event.preventDefault()} onClick={() => onMove(direction)}><Icon name={icon} size={24} /></button>)}
  </div>
}
