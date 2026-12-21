import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, RefObject } from 'react'
import type { GameProps } from './shared'
import { battleshipFleet, fireShot, fleetReady, placeShip, shipFootprint, type ShipId, type ShipPlacement } from './rules'
import { computerTarget, randomFleet } from './solo-ai'

type Player = 0 | 1
type Phase = 'setup' | 'placement-handoff' | 'placement' | 'turn-handoff' | 'targeting' | 'shot-result' | 'finished'
type Match = {
  phase: Phase
  player: Player
  fleets: [ShipPlacement[], ShipPlacement[]]
  shots: [number[], number[]]
  result: string
}
const coordinate = (cell: number) => `${String.fromCharCode(65 + Math.floor(cell / 10))}${cell % 10 + 1}`
const shipName = (id: ShipId) => battleshipFleet.find(ship => ship.id === id)!.name

function OceanGrid({ label, ships, shots, hits = [], selected, preview = [], invalid = false, onSelect, onPreview, interactive = false }: {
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
}) {
  const [focus, setFocus] = useState(0)
  const grid = useRef<HTMLDivElement>(null)
  function navigate(event: KeyboardEvent<HTMLButtonElement>, cell: number) {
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
  return <div className="game-ocean" role="group" aria-label={label}>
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
          const text = sunk ? 'S' : fired ? hit ? 'X' : '-' : ship ? '=' : ''
          const className = `game-ocean-cell ocean-${state}${selected === cell ? ' ocean-selected' : ''}${preview.includes(cell) ? invalid ? ' ocean-invalid' : ' ocean-preview' : ''}`
          const description = `${coordinate(cell)}: ${state}${ship ? ` ${shipName(ship.id)}` : ''}`
          return interactive ? <button type="button" className={className} key={cell} data-cell={cell}
            tabIndex={focus === cell ? 0 : -1} aria-label={description}
            aria-pressed={selected === cell} aria-disabled={fired}
            onFocus={() => { setFocus(cell); onPreview?.(cell) }} onPointerEnter={() => onPreview?.(cell)}
            onKeyDown={event => navigate(event, cell)} onClick={() => onSelect?.(cell)}>{text}</button> :
            <span className={className} key={cell} role="img" aria-label={description}>{text}</span>
        })}
      </div>)}
    </div>
  </div>
}

export function Battleship(props: GameProps) {
  return props.mode === 'solo' ? <BattleshipSolo {...props} /> : <BattleshipDuo {...props} />
}

function PlacementBoard({ title, fleet, onFleet, lockLabel, onLock, headingRef }: {
  title: string
  fleet: ShipPlacement[]
  onFleet: (fleet: ShipPlacement[]) => void
  lockLabel: string
  onLock: () => void
  headingRef: RefObject<HTMLHeadingElement | null>
}) {
  const [selectedShip, setSelectedShip] = useState<ShipId>('carrier')
  const [vertical, setVertical] = useState(false)
  const [anchor, setAnchor] = useState<number | null>(null)
  const [error, setError] = useState('')
  const selectedDefinition = battleshipFleet.find(ship => ship.id === selectedShip)!
  const footprint = anchor === null ? null : shipFootprint(anchor, selectedDefinition.length, vertical)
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
    <p className="game-hint">Choose a ship, choose its orientation, then select its starting square. Select a placed ship to reposition or remove it. Arrow keys move between squares; Enter places.</p>
    <div className="game-fleet-picker" role="group" aria-label="Choose a ship">{battleshipFleet.map(ship =>
      <button type="button" className="game-button game-button-quiet" key={ship.id} aria-pressed={selectedShip === ship.id}
        onClick={() => selectShip(ship.id)}>{ship.name} ({ship.length}){fleet.some(item => item.id === ship.id) ? ' - placed' : ''}</button>)}</div>
    <div className="game-duo-actions">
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
      <button type="button" className="game-button game-button-quiet" onClick={() => {
        onFleet(randomFleet())
        selectShip('carrier')
      }}>Random layout</button>
    </div>
    <p className="game-status" role="status">{fleet.length} / 5 ships placed. Selected: {selectedDefinition.name}, {vertical ? 'vertical' : 'horizontal'}.</p>
    <OceanGrid label="Your placement ocean" ships={fleet} shots={[]} interactive onSelect={place}
      onPreview={setAnchor} preview={footprint?.cells} invalid={!!previewError} />
    <p className="game-hint">{anchor === null ? 'Focus or point to a square to preview the ship.' : `Start: ${coordinate(anchor)}. ${previewError || 'Placement fits.'}`}</p>
    {error && <p className="game-error" role="alert">{error}</p>}
    <button type="button" className="game-button" disabled={!fleetReady(fleet)} onClick={onLock}>{lockLabel}</button>
  </>
}

function BattleshipDuo({ onActive, onComplete }: GameProps) {
  const [match, setMatch] = useState<Match>({ phase: 'setup', player: 0, fleets: [[], []], shots: [[], []], result: '' })
  const [target, setTarget] = useState<number | null>(null)
  const [error, setError] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const reported = useRef(false)
  const opponent: Player = match.player === 0 ? 1 : 0
  const fleet = match.fleets[match.player]
  const outgoing = match.shots[match.player]
  const handoff = match.phase === 'placement-handoff' || match.phase === 'turn-handoff'

  useEffect(() => { onActive(match.phase !== 'setup' && match.phase !== 'finished') }, [match.phase, onActive])
  useEffect(() => () => onActive(false), [onActive])
  useEffect(() => {
    if (match.phase !== 'finished' || reported.current) return
    reported.current = true
    onComplete?.(match.player === 0 ? 'player-1-win' : 'player-2-win')
  }, [match.phase, match.player, onComplete])
  useEffect(() => { heading.current?.focus({ preventScroll: true }) }, [match.phase, match.player])

  function fire() {
    if (target === null) { setError('Select an untried target before firing.'); return }
    const result = fireShot(match.fleets[opponent], outgoing, target)
    if (result.error) { setError(result.error); return }
    setMatch(current => {
      if (current.phase !== 'targeting') return current
      const shots: Match['shots'] = [...current.shots]
      shots[current.player] = result.shots
      return {
        ...current, shots, phase: result.won ? 'finished' : 'shot-result',
        result: `${coordinate(target)}: ${result.hit ? result.sunk ? `Hit! ${shipName(result.sunk)} sunk!` : 'Hit!' : 'Miss.'}`,
      }
    })
    setTarget(null)
    setError('')
  }

  return <div className="game-content game-duo game-battleship">
    <p className="game-rules">Place five ships on your 10-by-10 ocean: lengths 5, 4, 3, 3 and 2. Ships may touch but cannot overlap. Take one shot per turn, even after a hit. Sink the opposing fleet to win.</p>
    {match.phase === 'setup' ? <div className="game-duo-handoff">
      <h3 ref={heading} tabIndex={-1}>Two captains. Two secret fleets.</h3>
      <p>Player 1 places ships first and fires first. Pass the device privately after each layout and shot. No timers or online play.</p>
      <button type="button" className="game-button" onClick={() => setMatch(current => ({ ...current, phase: 'placement-handoff' }))}>Start Battleship match</button>
    </div> : handoff ? <div className="game-duo-handoff">
      <h3 ref={heading} tabIndex={-1}>Pass to Player {match.player + 1}</h3>
      <p>{match.phase === 'placement-handoff' ? 'The other captain must look away while you arrange your fleet.' : `Your turn to fire at Player ${opponent + 1}'s board. Both fleets stay hidden; only hits, misses and sunk ships are shown.`}</p>
      <button type="button" className="game-button" onClick={() => setMatch(current =>
        current.phase === 'placement-handoff' ? { ...current, phase: 'placement' } :
          current.phase === 'turn-handoff' ? { ...current, phase: 'targeting' } : current
      )}>I am Player {match.player + 1} - ready</button>
    </div> : match.phase === 'placement' ? <PlacementBoard title={`Player ${match.player + 1}: place your fleet`} fleet={fleet} headingRef={heading}
      lockLabel="Lock fleet and pass device"
      onFleet={next => setMatch(current => {
        if (current.phase !== 'placement') return current
        const fleets: Match['fleets'] = [...current.fleets]
        fleets[current.player] = next
        return { ...current, fleets }
      })}
      onLock={() => setMatch(current => {
        if (current.phase !== 'placement' || !fleetReady(current.fleets[current.player])) return current
        return { ...current, phase: current.player === 0 ? 'placement-handoff' : 'turn-handoff', player: current.player === 0 ? 1 : 0 }
      })} />
    : match.phase === 'finished' ? <>
      <h3 ref={heading} tabIndex={-1}>Player {match.player + 1} wins Battleship!</h3>
      <p className="game-status" role="status">{match.result} All five enemy ships have been sunk. Use Restart above for a new match.</p>
      <div className="game-oceans">{([0, 1] as const).map(player => <OceanGrid key={player} label={`Player ${player + 1} final fleet`}
        ships={match.fleets[player]} shots={match.shots[player === 0 ? 1 : 0]} />)}</div>
    </> : <>
      <h3 ref={heading} tabIndex={-1}>Player {match.player + 1}: {match.phase === 'shot-result' ? 'shot result' : 'choose your target'}</h3>
      <p className="game-status" role="status">{match.phase === 'shot-result' ? `${match.result} Your turn is over, even on a hit.` :
        target === null ? 'Select an untried square, then confirm with Fire missile.' : `Target ${coordinate(target)} selected. Fire missile to confirm.`}</p>
      {error && <p className="game-error" role="alert">{error}</p>}
      <p className="game-hint">Player 1 stays on the left, Player 2 on the right (stacked in that order on small screens). Both fleets are hidden. X = hit, - = miss, S = sunk. Fire at Player {opponent + 1}'s fleet. Arrow keys navigate; Enter selects a target.</p>
      <div className="game-oceans">
        {([0, 1] as const).map(owner => {
          const shots = match.shots[owner === 0 ? 1 : 0]
          const sunkShips = match.fleets[owner].filter(ship => ship.cells.every(cell => shots.includes(cell)))
          const hits = shots.filter(cell => match.fleets[owner].some(ship => ship.cells.includes(cell)))
          return <div key={owner}>
            <OceanGrid label={`Player ${owner + 1} fleet`} ships={sunkShips} shots={shots} hits={hits}
              selected={owner === opponent ? target : null}
              interactive={match.phase === 'targeting' && owner === opponent} onSelect={cell => {
                if (shots.includes(cell)) { setError('You already fired at that square. Choose an untried target.'); return }
                setTarget(cell)
                setError('')
              }} />
            <p>Ships sunk: {sunkShips.length} / 5{!!sunkShips.length && ` (${sunkShips.map(ship => shipName(ship.id)).join(', ')})`}</p>
          </div>
        })}
      </div>
      {match.phase === 'targeting' ? <button type="button" className="game-button" disabled={target === null} onClick={fire}>Fire missile</button> :
        <button type="button" className="game-button" onClick={() => setMatch(current => current.phase !== 'shot-result' ? current :
          { ...current, player: current.player === 0 ? 1 : 0, phase: 'turn-handoff', result: '' }
        )}>End turn - pass device</button>}
    </>}
    <p className="game-hint">Friendly pass-and-play, not tamper-proof privacy. Ship layouts and shots stay in this match only; refreshing or restarting clears them.</p>
  </div>
}


type SoloPhase = 'placement' | 'targeting' | 'computer' | 'finished'
type SoloMatch = {
  phase: SoloPhase
  fleet: ShipPlacement[]
  enemy: ShipPlacement[]
  shots: number[]
  enemyShots: number[]
  playerResult: string
  computerResult: string
  winner: 'player' | 'computer' | null
}
const shotText = (cell: number, result: { hit: boolean; sunk: ShipId | null }) =>
  `${coordinate(cell)}: ${result.hit ? result.sunk ? `Hit! ${shipName(result.sunk)} sunk!` : 'Hit!' : 'Miss.'}`

function BattleshipSolo({ onActive, onComplete, onRecord }: GameProps) {
  const [match, setMatch] = useState<SoloMatch>({
    phase: 'placement', fleet: [], enemy: [], shots: [], enemyShots: [], playerResult: '', computerResult: '', winner: null,
  })
  const [target, setTarget] = useState<number | null>(null)
  const [error, setError] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const reported = useRef(false)
  const playing = match.phase === 'targeting' || match.phase === 'computer'

  useEffect(() => { onActive(playing) }, [playing, onActive])
  useEffect(() => () => onActive(false), [onActive])
  useEffect(() => { heading.current?.focus({ preventScroll: true }) }, [match.phase])
  useEffect(() => {
    if (match.phase !== 'finished' || !match.winner || reported.current) return
    reported.current = true
    onRecord(match.winner === 'player' ? 'bsWins' : 'bsLosses', 1, 'add')
    onComplete?.(match.winner === 'player' ? 'win' : 'loss')
  }, [match.phase, match.winner, onComplete, onRecord])
  useEffect(() => {
    if (match.phase !== 'computer') return
    const timer = window.setTimeout(() => {
      const hits = match.enemyShots.filter(cell => match.fleet.some(ship => ship.cells.includes(cell)))
      const sunkCells = match.fleet.filter(ship => ship.cells.every(cell => match.enemyShots.includes(cell))).flatMap(ship => ship.cells)
      const cell = computerTarget(match.enemyShots, hits, sunkCells)
      const result = fireShot(match.fleet, match.enemyShots, cell)
      if (result.error) return
      setMatch(current => current.phase !== 'computer' ? current : {
        ...current, enemyShots: result.shots, computerResult: `Computer fired at ${shotText(cell, result)}`,
        phase: result.won ? 'finished' : 'targeting', winner: result.won ? 'computer' : null,
      })
    }, 600)
    return () => window.clearTimeout(timer)
  }, [match])

  function fire() {
    if (target === null) { setError('Select an untried target before firing.'); return }
    const result = fireShot(match.enemy, match.shots, target)
    if (result.error) { setError(result.error); return }
    setMatch(current => current.phase !== 'targeting' ? current : {
      ...current, shots: result.shots, playerResult: `You fired at ${shotText(target, result)}`, computerResult: '',
      phase: result.won ? 'finished' : 'computer', winner: result.won ? 'player' : null,
    })
    setTarget(null)
    setError('')
  }

  const sunkShips = match.enemy.filter(ship => ship.cells.every(cell => match.shots.includes(cell)))
  const playerHits = match.shots.filter(cell => match.enemy.some(ship => ship.cells.includes(cell)))
  const finished = match.phase === 'finished'
  return <div className="game-content game-battleship">
    <p className="game-rules">Place five ships on your 10-by-10 ocean: lengths 5, 4, 3, 3 and 2. Ships may touch but cannot overlap. Take one shot per turn, even after a hit, then the computer answers. Sink the computer's fleet before it sinks yours.</p>
    {match.phase === 'placement' ? <PlacementBoard title="Place your fleet" fleet={match.fleet} headingRef={heading}
      lockLabel="Lock fleet and start battle"
      onFleet={fleet => setMatch(current => current.phase !== 'placement' ? current : { ...current, fleet })}
      onLock={() => setMatch(current => current.phase !== 'placement' || !fleetReady(current.fleet) ? current : { ...current, phase: 'targeting', enemy: randomFleet() })} />
    : <>
      <h3 ref={heading} tabIndex={-1}>{finished ? match.winner === 'player' ? 'You win Battleship!' : 'The computer wins Battleship' : match.phase === 'computer' ? 'Computer is aiming...' : 'Choose your target'}</h3>
      <div className="game-solo-log" role="status">
        <p>{finished ? match.winner === 'player' ? 'All five computer ships have been sunk.' : 'All five of your ships have been sunk.' :
          match.phase === 'computer' ? 'The computer is taking aim. Please wait.' :
            target === null ? 'Select an untried square on the computer fleet, then confirm with Fire missile.' : `Target ${coordinate(target)} selected. Fire missile to confirm.`}</p>
        {match.playerResult && <p>{match.playerResult}</p>}
        {match.computerResult && <p>{match.computerResult}</p>}
      </div>
      {error && <p className="game-error" role="alert">{error}</p>}
      <p className="game-hint">X = hit, - = miss, S = sunk, = = your ship. Arrow keys navigate; Enter selects a target. {finished ? 'Use Restart above for a new match.' : ''}</p>
      <div className="game-oceans">
        <div>
          <OceanGrid label="Your fleet" ships={match.fleet} shots={match.enemyShots} />
          <p>Ships lost: {match.fleet.filter(ship => ship.cells.every(cell => match.enemyShots.includes(cell))).length} / 5</p>
        </div>
        <div>
          <OceanGrid label="Computer fleet" ships={finished ? match.enemy : sunkShips} shots={match.shots} hits={playerHits}
            selected={target} interactive={match.phase === 'targeting'} onSelect={cell => {
              if (match.shots.includes(cell)) { setError('You already fired at that square. Choose an untried target.'); return }
              setTarget(cell)
              setError('')
            }} />
          <p>Ships sunk: {sunkShips.length} / 5{!!sunkShips.length && ` (${sunkShips.map(ship => shipName(ship.id)).join(', ')})`}</p>
        </div>
      </div>
      {!finished && <button type="button" className="game-button" disabled={match.phase !== 'targeting' || target === null} onClick={fire}>Fire missile</button>}
    </>}
    <p className="game-hint">Ship layouts and shots stay in this match only; refreshing or restarting clears them.</p>
  </div>
}
