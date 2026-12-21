import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode, RefObject } from 'react'
import { Choice, HowToPlay, Metric, ResultCard, type GameProps } from './shared'
import { battleshipFleet, fireShot, fleetReady, placeShip, type ShipId, type ShipPlacement } from './rules'
import { levelTarget, randomFleet, type BattleLevel } from './solo-ai'
import './duel.css'

type Player = 0 | 1
type Phase = 'setup' | 'placement-handoff' | 'placement' | 'turn-handoff' | 'targeting' | 'shot-result' | 'finished'
type Match = {
  phase: Phase
  player: Player
  fleets: [ShipPlacement[], ShipPlacement[]]
  shots: [number[], number[]]
  result: string
  log: string[]
}
const coordinate = (cell: number) => `${String.fromCharCode(65 + Math.floor(cell / 10))}${cell % 10 + 1}`
const shipName = (id: ShipId) => battleshipFleet.find(ship => ship.id === id)!.name

const levels = [
  { id: 'easy', label: 'Easy', hint: 'Mostly random shots' },
  { id: 'normal', label: 'Normal', hint: 'Hunts around its hits' },
  { id: 'hard', label: 'Hard', hint: 'Works out where ships can still be' },
] as const
let lastLevel: BattleLevel = 'normal'
const sunkIn = (fleet: readonly ShipPlacement[], shots: readonly number[]) => fleet.filter(ship => ship.cells.every(cell => shots.includes(cell)))
const logText = (who: string, cell: number, result: { hit: boolean; sunk: ShipId | null }) =>
  `${who} ${coordinate(cell)} ${result.sunk ? `sunk ${shipName(result.sunk)}` : result.hit ? 'hit' : 'miss'}`

function OceanGrid({ label, ships, shots, hits = [], selected, preview = [], invalid = false, onSelect, onPreview, interactive = false, target = false }: {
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
            aria-pressed={selected === cell} aria-disabled={fired}
            onFocus={() => { setFocus(cell); onPreview?.(cell) }} onPointerEnter={() => onPreview?.(cell)}
            onKeyDown={event => navigate(event, cell)} onClick={() => onSelect?.(cell)}>{content}</button> :
            <span className={className} key={cell} role="img" aria-label={description}>{content}</span>
        })}
      </div>)}
    </div>
  </div>
}

function FleetTracker({ label, sunk }: { label: string; sunk: readonly ShipPlacement[] }) {
  return <ul className="duel-tracker" aria-label={`${label} status`}>{battleshipFleet.map(ship => {
    const down = sunk.some(item => item.id === ship.id)
    // Names stay in aria-label only, so hidden boards never print them.
    return <li key={ship.id} className={down ? 'is-down' : ''} aria-label={`${ship.name}, length ${ship.length}: ${down ? 'sunk' : 'afloat'}`} title={`${ship.name}: ${down ? 'sunk' : 'afloat'}`}>
      {Array.from({ length: ship.length }, (_, i) => <i key={i} />)}
    </li>
  })}</ul>
}

function Legend({ own = false }: { own?: boolean }) {
  return <ul className="duel-legend" aria-label="Legend">
    {own && <li><b className="key-ship" />Your ship</li>}
    <li><b className="key-hit"><i className="mark-burst" /></b>Hit</li>
    <li><b><i className="mark-ripple" /></b>Miss</li>
    <li><b className="key-sunk"><i className="mark-cross" /></b>Sunk</li>
  </ul>
}

function BattleLog({ entries }: { entries: readonly string[] }) {
  if (!entries.length) return null
  return <ol className="duel-log" aria-label="Battle log, newest first">{entries.slice(-6).reverse().map((entry, i) =>
    <li key={entries.length - i}>{entry}</li>)}</ol>
}

export function Battleship(props: GameProps) {
  return props.mode === 'solo' ? <BattleshipSolo {...props} /> : <BattleshipDuo {...props} />
}

function PlacementBoard({ title, fleet, onFleet, lockLabel, onLock, headingRef, extra }: {
  title: string
  fleet: ShipPlacement[]
  onFleet: (fleet: ShipPlacement[]) => void
  lockLabel: string
  onLock: () => void
  headingRef: RefObject<HTMLHeadingElement | null>
  extra?: ReactNode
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
        <button type="button" className="game-button duel-lock" disabled={!fleetReady(fleet)} onClick={onLock}>{lockLabel}</button>
      </div>
    </div>
  </>
}

function BattleshipDuo({ onActive, onComplete, onReplay, onExit }: GameProps) {
  const [match, setMatch] = useState<Match>({ phase: 'setup', player: 0, fleets: [[], []], shots: [[], []], result: '', log: [] })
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
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    heading.current?.scrollIntoView?.({ block: 'nearest' })
  }, [match.phase, match.player])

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
        result: shotText(target, result), log: [...current.log, logText(`P${current.player + 1}`, target, result)],
      }
    })
    setTarget(null)
    setError('')
  }

  const fireLabel = <>Fire missile{target !== null && ` at ${coordinate(target)}`}</>
  const belowBoards = match.phase === 'targeting' || match.phase === 'shot-result' || match.phase === 'finished'
  const howTo = <HowToPlay><p>Place five ships on your 10-by-10 ocean: lengths 5, 4, 3, 3 and 2. Ships may touch but cannot overlap. Take one shot per turn, even after a hit. Sink the opposing fleet to win.</p>
      <p>Select a square, then select it again or press Fire missile. Arrow keys move between squares. Player 1 stays first and Player 2 second. Both fleets stay hidden during turns.</p></HowToPlay>

  return <div className="game-content game-duo game-battleship">
    {!belowBoards && howTo}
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
      <h3 ref={heading} tabIndex={-1} className="duel-sr">Match over</h3>
      <p className="game-status" role="status">{match.result} All five enemy ships have been sunk.</p>
      <ResultCard title={`Player ${match.player + 1} wins Battleship!`} onReplay={onReplay} onExit={onExit}
        stats={[{ label: 'Shots', value: outgoing.length }, { label: 'Accuracy', value: accuracy(outgoing, match.fleets[opponent]) }]} />
      <div className="game-oceans">{([0, 1] as const).map(player => <OceanGrid key={player} label={`Player ${player + 1} final fleet`}
        ships={match.fleets[player]} shots={match.shots[player === 0 ? 1 : 0]} />)}</div>
      <Legend />
    </> : <>
      <h3 ref={heading} tabIndex={-1}>Player {match.player + 1}: {match.phase === 'shot-result' ? 'shot result' : 'choose your target'}</h3>
      <p className="game-status" role="status">{match.phase === 'shot-result' ? `${match.result} Your turn is over, even on a hit.` :
        target === null ? `Select a square on Player ${opponent + 1}'s board.` : `Target ${coordinate(target)} selected. Select it again or press Fire missile.`}</p>
      {error && <p className="game-error" role="alert">{error}</p>}
      <div className="game-oceans">
        {([0, 1] as const).map(owner => {
          const shots = match.shots[owner === 0 ? 1 : 0]
          const sunkShips = sunkIn(match.fleets[owner], shots)
          const hits = shots.filter(cell => match.fleets[owner].some(ship => ship.cells.includes(cell)))
          return <div key={owner} className={`duel-side${owner === opponent ? ' duel-side-target' : ''}`}>
            <OceanGrid label={`Player ${owner + 1} fleet`} ships={sunkShips} shots={shots} hits={hits}
              selected={owner === opponent ? target : null} target={owner === opponent}
              interactive={match.phase === 'targeting' && owner === opponent} onSelect={cell => {
                if (shots.includes(cell)) { setError('You already fired at that square. Choose an untried target.'); return }
                if (cell === target) { fire(); return }
                setTarget(cell)
                setError('')
              }} />
            {owner === opponent && (match.phase === 'targeting' ? <button type="button" className="game-button duel-fire" disabled={target === null} onClick={fire}>{fireLabel}</button> :
              <button type="button" className="game-button duel-fire" onClick={() => setMatch(current => current.phase !== 'shot-result' ? current :
                { ...current, player: current.player === 0 ? 1 : 0, phase: 'turn-handoff', result: '' }
              )}>End turn - pass device</button>)}
            <p className="duel-count">Ships sunk: {sunkShips.length} / 5</p>
            <FleetTracker label={`Player ${owner + 1} fleet`} sunk={sunkShips} />
          </div>
        })}
      </div>
      <Legend />
      <BattleLog entries={match.log} />
    </>}
    <p className="game-hint">Friendly pass-and-play, not tamper-proof privacy. Ship layouts and shots stay in this match only.</p>
    {belowBoards && howTo}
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
  level: BattleLevel
  log: string[]
}
function shotText(cell: number, result: { hit: boolean; sunk: ShipId | null }) {
  return `${coordinate(cell)}: ${result.hit ? result.sunk ? `Hit! ${shipName(result.sunk)} sunk!` : 'Hit!' : 'Miss.'}`
}
function accuracy(shots: readonly number[], fleet: readonly ShipPlacement[]) {
  const hits = shots.filter(cell => fleet.some(ship => ship.cells.includes(cell))).length
  return `${shots.length ? Math.round(hits / shots.length * 100) : 0}%`
}

function BattleshipSolo({ bests, onActive, onComplete, onRecord, onReplay, onExit }: GameProps) {
  const [match, setMatch] = useState<SoloMatch>(() => ({
    phase: 'placement', fleet: [], enemy: [], shots: [], enemyShots: [], playerResult: '', computerResult: '', winner: null, level: lastLevel, log: [],
  }))
  const [target, setTarget] = useState<number | null>(null)
  const [error, setError] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const end = useRef<HTMLDivElement>(null)
  const oceans = useRef<HTMLDivElement>(null)
  const reported = useRef(false)
  const playing = match.phase === 'targeting' || match.phase === 'computer'
  const finished = match.phase === 'finished'
  // Focus moves between stages only, so the target grid keeps its place while turns alternate.
  const stage = match.phase === 'placement' || finished ? match.phase : 'battle'

  useEffect(() => { onActive(playing) }, [playing, onActive])
  useEffect(() => () => onActive(false), [onActive])
  useEffect(() => {
    const element = stage === 'finished' ? end.current : heading.current
    element?.focus({ preventScroll: true })
    element?.scrollIntoView?.({ block: 'nearest' })
  }, [stage])
  useEffect(() => {
    if (match.phase !== 'finished' || !match.winner || reported.current) return
    reported.current = true
    onRecord(match.winner === 'player' ? 'bsWins' : 'bsLosses', 1, 'add')
    if (match.winner === 'player' && match.level === 'hard') onRecord('bsWinsHard', 1, 'add')
    onComplete?.(match.winner === 'player' ? 'win' : 'loss')
  }, [match.phase, match.winner, match.level, onComplete, onRecord])
  useEffect(() => {
    if (match.phase !== 'computer') return
    const timer = window.setTimeout(() => {
      const hits = match.enemyShots.filter(cell => match.fleet.some(ship => ship.cells.includes(cell)))
      const sunk = sunkIn(match.fleet, match.enemyShots)
      const lengths = battleshipFleet.filter(ship => !sunk.some(item => item.id === ship.id)).map(ship => ship.length)
      const cell = levelTarget(match.level, match.enemyShots, hits, sunk.flatMap(ship => ship.cells), lengths)
      const result = fireShot(match.fleet, match.enemyShots, cell)
      if (result.error) return
      setMatch(current => current.phase !== 'computer' ? current : {
        ...current, enemyShots: result.shots, computerResult: `Computer fired at ${shotText(cell, result)}`,
        log: [...current.log, logText('Computer', cell, result)],
        phase: result.won ? 'finished' : 'targeting', winner: result.won ? 'computer' : null,
      })
    }, 600)
    return () => window.clearTimeout(timer)
  }, [match])

  function fire() {
    if (target === null) { setError('Select an untried target before firing.'); return }
    const result = fireShot(match.enemy, match.shots, target)
    if (result.error) { setError(result.error); return }
    oceans.current?.querySelector<HTMLButtonElement>(`.ocean-target [data-cell="${target}"]`)?.focus({ preventScroll: true })
    setMatch(current => current.phase !== 'targeting' ? current : {
      ...current, shots: result.shots, playerResult: `You fired at ${shotText(target, result)}`, computerResult: '',
      log: [...current.log, logText('You', target, result)],
      phase: result.won ? 'finished' : 'computer', winner: result.won ? 'player' : null,
    })
    setTarget(null)
    setError('')
  }

  const sunkShips = sunkIn(match.enemy, match.shots)
  const lost = sunkIn(match.fleet, match.enemyShots)
  const playerHits = match.shots.filter(cell => match.enemy.some(ship => ship.cells.includes(cell)))
  const levelName = levels.find(item => item.id === match.level)!.label
  const records = <div className="game-metrics">
    <Metric label="Wins" value={bests.bsWins ?? 0} />
    <Metric label="Losses" value={bests.bsLosses ?? 0} />
    <Metric label="Hard wins" value={bests.bsWinsHard ?? 0} />
  </div>
  const belowBoards = match.phase !== 'placement'
  const howTo = <HowToPlay><p>Place five ships on your 10-by-10 ocean: lengths 5, 4, 3, 3 and 2. Ships may touch but cannot overlap. Take one shot per turn, even after a hit, then the computer answers. Sink the computer's fleet before it sinks yours.</p>
      <p>Select a square, then select it again or press Fire missile. Arrow keys move between squares.</p></HowToPlay>

  return <div className="game-content game-battleship duel-solo">
    {!belowBoards && howTo}
    {match.phase === 'placement' ? <PlacementBoard title="Place your fleet" fleet={match.fleet} headingRef={heading}
      lockLabel="Lock fleet and start battle"
      extra={<>
        {records}
        <Choice label="Computer" value={match.level} options={levels} onChange={level => {
          lastLevel = level
          setMatch(current => ({ ...current, level }))
        }} />
      </>}
      onFleet={fleet => setMatch(current => current.phase !== 'placement' ? current : { ...current, fleet })}
      onLock={() => setMatch(current => current.phase !== 'placement' || !fleetReady(current.fleet) ? current : { ...current, phase: 'targeting', enemy: randomFleet() })} />
    : <>
      <div className="duel-bar">
        <h3 ref={heading} tabIndex={-1} className={finished ? 'duel-sr' : ''}>{finished ? 'Match over' : match.phase === 'computer' ? 'Computer is aiming...' : 'Choose your target'}</h3>
        <span className="duel-level">Computer: {levelName}</span>
      </div>
      <div className="game-status game-solo-log" role="status">
        <p>{finished ? match.winner === 'player' ? 'All five computer ships have been sunk.' : 'All five of your ships have been sunk.' :
          match.phase === 'computer' ? 'The computer is taking aim. Please wait.' :
            target === null ? 'Select a square on the computer fleet.' : `Target ${coordinate(target)} selected. Select it again or press Fire missile.`}</p>
        {match.playerResult && <p>{match.playerResult}</p>}
        {match.computerResult && <p>{match.computerResult}</p>}
      </div>
      {error && <p className="game-error" role="alert">{error}</p>}
      {finished && <div ref={end} tabIndex={-1} className="duel-end">
        <ResultCard title={match.winner === 'player' ? 'You win Battleship!' : 'The computer wins Battleship'}
          detail={`${levelName} computer`}
          stats={[{ label: 'Shots', value: match.shots.length }, { label: 'Accuracy', value: accuracy(match.shots, match.enemy) }]}
          onReplay={onReplay} onExit={onExit} />
        {records}
      </div>}
      <div className="game-oceans" ref={oceans}>
        <div className="duel-side duel-side-own">
          <OceanGrid label="Your fleet" ships={match.fleet} shots={match.enemyShots} />
          <p className="duel-count">Ships lost: {lost.length} / 5</p>
          <FleetTracker label="Your fleet" sunk={lost} />
        </div>
        <div className="duel-side duel-side-target">
          <OceanGrid label="Computer fleet" ships={finished ? match.enemy : sunkShips} shots={match.shots} hits={playerHits}
            selected={target} target interactive={!finished} onSelect={cell => {
              if (match.phase !== 'targeting') return
              if (match.shots.includes(cell)) { setError('You already fired at that square. Choose an untried target.'); return }
              if (cell === target) { fire(); return }
              setTarget(cell)
              setError('')
            }} />
          {!finished && <button type="button" className="game-button duel-fire" disabled={match.phase !== 'targeting' || target === null} onClick={fire}>
            Fire missile{target !== null && ` at ${coordinate(target)}`}</button>}
          <p className="duel-count">Ships sunk: {sunkShips.length} / 5</p>
          <FleetTracker label="Computer fleet" sunk={sunkShips} />
        </div>
      </div>
      <Legend own />
      <BattleLog entries={match.log} />
    </>}
    <p className="game-hint">Ship layouts and shots stay in this match only; refreshing or restarting clears them.</p>
    {belowBoards && howTo}
  </div>
}
