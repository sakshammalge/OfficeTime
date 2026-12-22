// The rack, shared by the computer, pass and play and online games. It only draws and reports the chosen column.
import { useId, useState } from 'react'
import type { CSSProperties, KeyboardEvent, Ref } from 'react'
import { FOUR_COLUMNS, FOUR_ROWS } from '../four-rules'
import type { FourCells, FourPlayer } from '../four-rules'
import './fourrow.css'

// The second signal besides colour: the first disc wears a star, the other a ring.
export function Disc({ player }: { player: FourPlayer }) {
  return <svg className={`fr-disc fr-disc-${player}`} viewBox="0 0 40 40" aria-hidden="true">
    <circle className="fr-disc-face" cx="20" cy="20" r="19" />
    {player === 0 ? <path className="fr-mark" d="m20 8 3.4 7.3 8 1-5.9 5.5 1.5 7.9-7-3.9-7 3.9 1.5-7.9-5.9-5.5 8-1Z" />
      : <circle className="fr-ring" cx="20" cy="20" r="8.5" />}
  </svg>
}

export function SoundToggle({ on, toggle }: { on: boolean; toggle: () => void }) {
  return <button type="button" className="game-button game-button-quiet fr-small" aria-pressed={on} onClick={toggle}>Sound {on ? 'on' : 'off'}</button>
}

const count = (n: number) => `${n} ${n === 1 ? 'disc' : 'discs'}`
const stack = (cells: FourCells, column: number) =>
  Array.from({ length: FOUR_ROWS }, (_, i) => cells[(FOUR_ROWS - 1 - i) * FOUR_COLUMNS + column]).filter(player => player !== null)

type Props = {
  cells: FourCells
  last: number | null
  line: readonly number[]
  turn: FourPlayer | null // whose disc a tap would drop, null when nobody here may play
  names: readonly [string, string]
  onDrop: (column: number) => void
  boardRef?: Ref<HTMLDivElement>
}

export function Board({ cells, last, line, turn, names, onDrop, boardRef }: Props) {
  const [active, setActive] = useState(3)
  const description = useId()
  const columns = Array.from({ length: FOUR_COLUMNS }, (_, column) => stack(cells, column))

  const drop = (column: number) => {
    setActive(column)
    if (turn !== null && columns[column].length < FOUR_ROWS) onDrop(column)
  }
  function keys(event: KeyboardEvent<HTMLDivElement>) {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    // A held key must not fill the column.
    if (event.repeat && (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown')) { event.preventDefault(); return }
    const buttons = event.currentTarget.querySelectorAll('button')
    const from = [...buttons].indexOf(event.target as HTMLButtonElement)
    const at = from < 0 ? active : from
    let column: number
    if (event.key === 'ArrowLeft') column = Math.max(0, at - 1)
    else if (event.key === 'ArrowRight') column = Math.min(FOUR_COLUMNS - 1, at + 1)
    else if (event.key === 'ArrowDown') column = at
    else if (/^[1-7]$/.test(event.key) && !event.repeat) column = Number(event.key) - 1
    else return
    event.preventDefault()
    setActive(column)
    buttons[column].focus()
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') drop(column)
  }

  return <div className={`fr-rack${line.length ? ' fr-decided' : ''}`} role="group" aria-label="Four in a Row board"
    aria-describedby={description} ref={boardRef} onKeyDown={keys}>
    {columns.map((discs, column) => {
      const full = discs.length === FOUR_ROWS
      return <button type="button" key={column} className="fr-column" tabIndex={column === active ? 0 : -1}
        aria-label={`Column ${column + 1}, ${full ? 'full' : count(discs.length)}`} aria-disabled={turn === null || full}
        onClick={() => drop(column)} onFocus={() => setActive(column)}>
        {Array.from({ length: FOUR_ROWS }, (_, row) => {
          const cell = row * FOUR_COLUMNS + column
          const player = cells[cell]
          const ghost = player === null && turn !== null && row === FOUR_ROWS - 1 - discs.length
          const state = `${cell === last ? ' is-last' : ''}${line.includes(cell) ? ' is-won' : ''}${ghost ? ' fr-ghost' : ''}`
          return <span key={row} className={`fr-cell${state}`} data-cell={cell} style={{ '--row': row } as CSSProperties}>
            {player !== null ? <Disc player={player} /> : ghost && <Disc player={turn} />}
          </span>
        })}
      </button>
    })}
    <p className="fr-sr" id={description}>{columns.every(discs => !discs.length) ? 'The board is empty.' :
      columns.map((discs, column) => discs.length ? `Column ${column + 1} from the bottom: ${discs.map(player => names[player!]).join(', ')}. ` : '').join('')}</p>
  </div>
}
