import { useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode, RefObject } from 'react'
import { battleshipFleet, fleetReady, placeShip, type ShipId, type ShipPlacement } from './rules'
import { coordinate, shipName } from './battleship-helpers'
import { randomFleet } from './solo-ai'
import './duel.css'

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
          const content = <>
            {ship && <i aria-hidden="true" className={`hull hull-${ship.cells[1] - ship.cells[0] === 10 ? 'v' : 'h'} hull-${at === 0 ? 'start' : at === ship.cells.length - 1 ? 'end' : 'middle'}`} />}
            {fired && <i aria-hidden="true" className={sunk ? 'mark-cross' : hit ? 'mark-burst' : 'mark-ripple'} />}
          </>
          const className = `game-ocean-cell ocean-${state}${selected === cell ? ' ocean-selected' : ''}${last === cell ? ' ocean-last' : ''}${preview.includes(cell) ? invalid ? ' ocean-invalid' : ' ocean-preview' : ''}`
          const description = `${coordinate(cell)}: ${state}${ship ? ` ${shipName(ship.id)}` : ''}`
          return interactive ? <button type="button" className={className} key={cell} data-cell={cell}
            tabIndex={focus === cell ? 0 : -1} aria-label={description}
            aria-pressed={selected === cell} aria-disabled={fired || locked}
            onFocus={() => { setFocus(cell); onPreview?.(cell) }} onPointerEnter={() => onPreview?.(cell)}
            onKeyDown={event => navigate(event, cell)} onClick={() => onSelect?.(cell)}>{content}</button> :
            <span className={className} key={cell} role="img" aria-label={description}>{content}</span>
        })}
      </div>)}
    </div>
  </div>
}

export function FleetTracker({ label, sunk }: { label: string; sunk: readonly ShipPlacement[] }) {
  return <ul className="duel-tracker" aria-label={`${label} status`}>{battleshipFleet.map(ship => {
    const down = sunk.some(item => item.id === ship.id)
    // Names stay in aria-label only, so hidden boards never print them.
    return <li key={ship.id} className={down ? 'is-down' : ''} aria-label={`${ship.name}, length ${ship.length}: ${down ? 'sunk' : 'afloat'}`} title={`${ship.name}: ${down ? 'sunk' : 'afloat'}`}>
      {Array.from({ length: ship.length }, (_, i) => <i key={i} />)}
    </li>
  })}</ul>
}

export function Legend({ own = false }: { own?: boolean }) {
  return <ul className="duel-legend" aria-label="Legend">
    {own && <li><b className="key-ship" />Your ship</li>}
    <li><b className="key-hit"><i className="mark-burst" /></b>Hit</li>
    <li><b><i className="mark-ripple" /></b>Miss</li>
    <li><b className="key-sunk"><i className="mark-cross" /></b>Sunk</li>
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
        <p className="game-hint">{anchor === null ? 'Focus or point to a square to preview the ship.' : `Start: ${coordinate(anchor)}. ${previewError || 'Placement fits.'}`}</p>
      </div>
      <div className="duel-placement-controls">
        {extra}
        <p className="game-hint">Pick a ship, then its starting square. Press R to rotate.</p>
        <div className="game-fleet-picker" role="group" aria-label="Choose a ship">{battleshipFleet.map(ship =>
          <button type="button" className="game-button game-button-quiet" key={ship.id} aria-pressed={selectedShip === ship.id}
            onClick={() => selectShip(ship.id)}>{ship.name} ({ship.length}){fleet.some(item => item.id === ship.id) ? ' - placed' : ''}</button>)}</div>
        <div className="game-duo-actions">
          <button type="button" className="game-button" onClick={() => {
            onFleet(randomFleet())
            selectShip('carrier')
          }}>Random layout</button>
          <button type="button" className="game-button game-button-quiet" onClick={() => setVertical(value => !value)}>Rotate - {vertical ? 'vertical' : 'horizontal'}</button>
          <button type="button" className="game-button game-button-quiet" disabled={!fleet.some(ship => ship.id === selectedShip)}
            onClick={() => {
              onFleet(fleet.filter(ship => ship.id !== selectedShip))
              setAnchor(null)
              setError('')
            }}>Remove {selectedDefinition.name}</button>
          <button type="button" className="game-button game-button-quiet" disabled={!fleet.length} onClick={() => {
            onFleet([])
            selectShip('carrier')
          }}>Clear layout</button>
        </div>
        <p className="game-status" role="status">{fleet.length} / 5 ships placed. Selected: {selectedDefinition.name}, {vertical ? 'vertical' : 'horizontal'}.</p>
        {error && <p className="game-error" role="alert">{error}</p>}
        <button type="button" className="game-button duel-lock" disabled={lockDisabled || !fleetReady(fleet)} onClick={onLock}>{lockLabel}</button>
      </div>
    </div>
  </>
}
