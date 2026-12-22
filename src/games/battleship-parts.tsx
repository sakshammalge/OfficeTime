import { memo, useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode, RefObject } from 'react'
import { battleshipFleet, fleetReady, placeShip, type ShipId, type ShipPlacement } from './rules'
import { coordinate, shipName } from './battleship-helpers'
import { randomFleet } from './solo-ai'
import { Button } from '../ui'
import './duel.css'

// One square's worth of hull, pointing west to east; upright ships turn it a quarter.
const hulls = {
  start: 'M3 20C9 10 19 8 26 8H42V32H26C19 32 9 30 3 20Z',
  middle: 'M-2 8H42V32H-2Z',
  end: 'M-2 8H29C35 8 37 12 37 20S35 32 29 32H-2Z',
}
function Hull({ part, vertical }: { part: keyof typeof hulls; vertical: boolean }) {
  return <svg aria-hidden="true" className={`hull hull-${vertical ? 'v' : 'h'} hull-${part}`} viewBox="0 0 40 40" width="40" height="40">
    <g transform={vertical ? 'rotate(90 20 20)' : undefined}>
      <path className="hull-body" d={hulls[part]} />
      {part === 'middle' ? <><path className="hull-deck" d="M-2 14H42M-2 26H42" /><circle className="hull-turret" cx="20" cy="20" r="5" /></>
        : part === 'start' ? <><path className="hull-deck" d="M14 14H42M14 26H42" /><circle className="hull-turret" cx="27" cy="20" r="4" /></>
        : <><path className="hull-deck" d="M-2 14H24M-2 26H24" /><rect className="hull-turret" x="12" y="15" width="12" height="10" rx="2" /></>}
    </g>
  </svg>
}
export function Mark({ kind }: { kind: 'burst' | 'ripple' | 'cross' }) {
  return <svg aria-hidden="true" className={`mark mark-${kind}`} viewBox="0 0 40 40" width="40" height="40">
    {kind === 'burst' ? <><path className="burst-outer" d="M20 2l4.500 10 9.500-5-3 10.500L38 21l-9 4 3.500 10.500-9.500-4.500L18 38l-2.500-10L5 31l5-9-8-6 11-.5L11 5l7.500 8Z" /><circle className="burst-core" cx="20" cy="21" r="5.500" /></>
      : kind === 'ripple' ? <><circle className="ripple-ring" cx="20" cy="20" r="11" /><circle className="ripple-dot" cx="20" cy="20" r="4" /></>
      : <><path className="cross-edge" d="M9 9 31 31M31 9 9 31" /><path className="cross-line" d="M9 9 31 31M31 9 9 31" /></>}
  </svg>
}

/** A still picture of a fleet at sea for the setup, not a board: nothing in it can be read out or clicked. */
export function FleetArt({ ships, shots, label }: { ships: readonly ShipPlacement[]; shots: readonly number[]; label: string }) {
  return <svg className="bs-art" viewBox="-6 -6 412 412" role="img" aria-label={label}>
    <rect className="bs-art-sheet" x="-6" y="-6" width="412" height="412" rx="14" />
    {Array.from({ length: 100 }, (_, cell) => {
      const ship = ships.find(item => item.cells.includes(cell))
      const at = ship ? ship.cells.indexOf(cell) : 0
      return <g key={cell} transform={`translate(${cell % 10 * 40} ${Math.floor(cell / 10) * 40})`}>
        <rect className="bs-art-water" x="1" y="1" width="38" height="38" rx="4" />
        {ship && <Hull vertical={ship.cells[1] - ship.cells[0] === 10} part={at === 0 ? 'start' : at === ship.cells.length - 1 ? 'end' : 'middle'} />}
        {shots.includes(cell) && <Mark kind={ship ? 'burst' : 'ripple'} />}
      </g>
    })}
  </svg>
}

type CellProps = {
  cell: number
  className: string
  label: string
  part: keyof typeof hulls | null
  vertical: boolean
  mark: 'burst' | 'ripple' | 'cross' | null
  interactive: boolean
  tabStop: boolean
  pressed: boolean
  disabled: boolean
  on: RefObject<CellHandlers>
}
type CellHandlers = {
  focus: (cell: number) => void
  hover: (cell: number) => void
  key: (event: KeyboardEvent<HTMLButtonElement>, cell: number) => void
  click: (cell: number) => void
}
// Memoised: a shot changes one or two of a hundred squares, so only those are drawn again.
const Square = memo(function Square({ cell, className, label, part, vertical, mark, interactive, tabStop, pressed, disabled, on }: CellProps) {
  const content = <>
    {part && <Hull vertical={vertical} part={part} />}
    {mark && <Mark kind={mark} />}
  </>
  return interactive ? <button type="button" className={className} data-cell={cell}
    tabIndex={tabStop ? 0 : -1} aria-label={label} aria-pressed={pressed} aria-disabled={disabled}
    onFocus={() => on.current.focus(cell)} onPointerEnter={() => on.current.hover(cell)}
    onKeyDown={event => on.current.key(event, cell)} onClick={() => on.current.click(cell)}>{content}</button> :
    <span className={className} role="img" aria-label={label}>{content}</span>
})

export function OceanGrid({ label, ships, shots, hits = [], selected, preview = [], invalid = false, onSelect, onPreview, interactive = false, target = false, locked = false }: {
  label: string
  ships: readonly ShipPlacement[]
  shots: readonly number[]
  hits?: readonly number[]
  selected?: number | null
  preview?: readonly number[]
  invalid?: boolean
  onSelect?: (cell: number) => void
  onPreview?: (cell: number) => void
  interactive?: boolean
  target?: boolean
  locked?: boolean // nothing can be picked right now, but focus stays where it is
}) {
  const [focus, setFocus] = useState(0)
  const grid = useRef<HTMLDivElement>(null)
  const last = shots[shots.length - 1]
  function navigate(event: KeyboardEvent<HTMLButtonElement>, cell: number) {
    // A held key must not select and then fire.
    if (event.repeat && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); return }
    let next = cell
    const row = Math.floor(cell / 10)
    const column = cell % 10
    if (event.key === 'ArrowLeft') next = row * 10 + Math.max(0, column - 1)
    else if (event.key === 'ArrowRight') next = row * 10 + Math.min(9, column + 1)
    else if (event.key === 'ArrowUp') next = Math.max(0, row - 1) * 10 + column
    else if (event.key === 'ArrowDown') next = Math.min(9, row + 1) * 10 + column
    else if (event.key === 'Home') next = event.ctrlKey ? 0 : row * 10
    else if (event.key === 'End') next = event.ctrlKey ? 99 : row * 10 + 9
    else return
    event.preventDefault()
    setFocus(next)
    grid.current?.querySelector<HTMLButtonElement>(`[data-cell="${next}"]`)?.focus()
  }
  const handlers: CellHandlers = {
    focus: cell => { setFocus(cell); onPreview?.(cell) },
    hover: cell => onPreview?.(cell),
    key: navigate,
    click: cell => onSelect?.(cell),
  }
  const on = useRef(handlers)
  useLayoutEffect(() => { on.current = handlers })
  return <div className={`game-ocean${target ? ' ocean-target' : ''}`} role="group" aria-label={label}>
    <h4>{label}</h4>
    <div className="game-ocean-grid" ref={grid}>
      <span aria-hidden="true" />
      {Array.from({ length: 10 }, (_, column) => <span className="game-ocean-axis" key={`col-${column}`} aria-hidden="true">{column + 1}</span>)}
      {Array.from({ length: 10 }, (_, row) => <div className="game-ocean-row" key={row}>
        <span className="game-ocean-axis" aria-hidden="true">{String.fromCharCode(65 + row)}</span>
        {Array.from({ length: 10 }, (_, column) => {
          const cell = row * 10 + column
          const ship = ships.find(item => item.cells.includes(cell))
          const fired = shots.includes(cell)
          const sunk = ship && ship.cells.every(index => shots.includes(index))
          const hit = !!ship || hits.includes(cell)
          const state = sunk ? 'sunk' : fired ? hit ? 'hit' : 'miss' : ship ? 'ship' : 'water'
          const at = ship ? ship.cells.indexOf(cell) : 0
          return <Square key={cell} cell={cell} on={on}
            className={`game-ocean-cell ocean-${state}${selected === cell ? ' ocean-selected' : ''}${last === cell ? ' ocean-last' : ''}${preview.includes(cell) ? invalid ? ' ocean-invalid' : ' ocean-preview' : ''}`}
            label={`${coordinate(cell)}: ${state}${ship ? ` ${shipName(ship.id)}` : ''}`}
            part={!ship ? null : at === 0 ? 'start' : at === ship.cells.length - 1 ? 'end' : 'middle'}
            vertical={!!ship && ship.cells[1] - ship.cells[0] === 10}
            mark={!fired ? null : sunk ? 'cross' : hit ? 'burst' : 'ripple'}
            interactive={interactive} tabStop={focus === cell} pressed={selected === cell} disabled={fired || locked} />
        })}
      </div>)}
    </div>
  </div>
}

export function FleetTracker({ label, sunk }: { label: string; sunk: readonly ShipPlacement[] }) {
  return <ul className="duel-tracker" aria-label={`${label} status`}>{battleshipFleet.map(ship => {
    const down = sunk.some(item => item.id === ship.id)
    const length = ship.length * 12
    // Names stay in aria-label only, so hidden boards never print them.
    return <li key={ship.id} className={down ? 'is-down' : ''} aria-label={`${ship.name}, length ${ship.length}: ${down ? 'sunk' : 'afloat'}`} title={`${ship.name}: ${down ? 'sunk' : 'afloat'}`}>
      <svg aria-hidden="true" viewBox={`0 0 ${length} 14`} width={length} height="14">
        <path className="tracker-hull" d={`M1 7C4 2 8 1.500 12 1.500H${length - 5}C${length - 2} 1.500 ${length - 1} 4 ${length - 1} 7S${length - 2} 12.500 ${length - 5} 12.500H12C8 12.500 4 12 1 7Z`} />
        {down && <path className="tracker-strike" d={`M0 11 ${length} 3`} />}
      </svg>
    </li>
  })}</ul>
}

export function Legend({ own = false }: { own?: boolean }) {
  return <ul className="duel-legend" aria-label="Legend">
    {own && <li><b><Hull part="middle" vertical={false} /></b>Your ship</li>}
    <li><b><Mark kind="burst" /></b>Hit</li>
    <li><b><Mark kind="ripple" /></b>Miss</li>
    <li><b className="key-sunk"><Mark kind="cross" /></b>Sunk</li>
  </ul>
}

export function BattleLog({ entries }: { entries: readonly string[] }) {
  if (!entries.length) return null
  return <ol className="duel-log" aria-label="Battle log, newest first">{entries.slice(-6).reverse().map((entry, i) =>
    <li key={entries.length - i}>{entry}</li>)}</ol>
}

export function PlacementBoard({ title, fleet, onFleet, lockLabel, onLock, headingRef, extra, lockDisabled = false }: {
  title: string
  fleet: ShipPlacement[]
  onFleet: (fleet: ShipPlacement[]) => void
  lockLabel: string
  onLock: () => void
  headingRef: RefObject<HTMLHeadingElement | null>
  extra?: ReactNode
  lockDisabled?: boolean
}) {
  const [selectedShip, setSelectedShip] = useState<ShipId>('carrier')
  const [vertical, setVertical] = useState(false)
  const [anchor, setAnchor] = useState<number | null>(null)
  const [error, setError] = useState('')
  const selectedDefinition = battleshipFleet.find(ship => ship.id === selectedShip)!
  // Clipped to the board, so a ship that does not fit still shows where it sticks out.
  const footprint = anchor === null ? [] : Array.from({ length: selectedDefinition.length }, (_, i) => anchor + i * (vertical ? 10 : 1))
    .filter(cell => cell < 100 && (vertical || Math.floor(cell / 10) === Math.floor(anchor / 10)))
  const previewError = anchor === null ? '' : placeShip(fleet, selectedShip, anchor, vertical).error

  function selectShip(id: ShipId) {
    setSelectedShip(id)
    setAnchor(null)
    setError('')
  }

  function place(cell: number) {
    setAnchor(cell)
    const placed = placeShip(fleet, selectedShip, cell, vertical)
    if (placed.error) { setError(placed.error); return }
    onFleet(placed.fleet)
    setError('')
    const next = battleshipFleet.find(ship => !placed.fleet.some(item => item.id === ship.id))
    if (next) setSelectedShip(next.id)
    setAnchor(null)
  }

  return <>
    <h3 ref={headingRef} tabIndex={-1}>{title}</h3>
    <div className="duel-placement" onKeyDown={event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || event.key.toLowerCase() !== 'r') return
      event.preventDefault()
      setVertical(value => !value)
    }}>
      <div className="duel-placement-board" onPointerLeave={() => setAnchor(null)}>
        <OceanGrid label="Your placement ocean" ships={fleet} shots={[]} interactive onSelect={place}
          onPreview={setAnchor} preview={footprint} invalid={!!previewError} />
        <p className="game-hint">{anchor === null ? matchMedia?.('(pointer: coarse)').matches ? 'Tap a square to place the ship.' : 'Focus or point to a square to preview the ship.' : `Start: ${coordinate(anchor)}. ${previewError || 'Placement fits.'}`}</p>
      </div>
      <div className="duel-placement-controls">
        {extra}
        <p className="game-hint">Pick a ship, then its starting square.{matchMedia?.('(pointer: coarse)').matches ? '' : ' Press R to rotate.'}</p>
        <div className="game-fleet-picker" role="group" aria-label="Choose a ship">{battleshipFleet.map(ship =>
          <Button key={ship.id} aria-pressed={selectedShip === ship.id} icon={fleet.some(item => item.id === ship.id) ? 'check' : undefined}
            onClick={() => selectShip(ship.id)}>{ship.name} ({ship.length}){fleet.some(item => item.id === ship.id) && <span className="duel-sr">, placed</span>}</Button>)}</div>
        <div className="game-duo-actions">
          <Button icon="dice" onClick={() => {
            onFleet(randomFleet())
            selectShip('carrier')
          }}>Random layout</Button>
          <Button icon="restart" onClick={() => setVertical(value => !value)}>Rotate: {vertical ? 'vertical' : 'horizontal'}</Button>
          <Button disabled={!fleet.some(ship => ship.id === selectedShip)}
            onClick={() => {
              onFleet(fleet.filter(ship => ship.id !== selectedShip))
              setAnchor(null)
              setError('')
            }}>Remove {selectedDefinition.name}</Button>
          <Button disabled={!fleet.length} onClick={() => {
            onFleet([])
            selectShip('carrier')
          }}>Clear layout</Button>
        </div>
        <p className="game-status" role="status">{fleet.length} / 5 ships placed. Selected: {selectedDefinition.name}, {vertical ? 'vertical' : 'horizontal'}.</p>
        {error && <p className="game-error" role="alert">{error}</p>}
        <Button variant="primary" size="l" className="duel-lock" disabled={lockDisabled || !fleetReady(fleet)} onClick={onLock}>{lockLabel}</Button>
      </div>
    </div>
  </>
}
