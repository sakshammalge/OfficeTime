import { useEffect, useRef, useState } from 'react'
import { HowToPlay, type GameProps } from './shared'
import { Button } from '../ui'
import { useKit } from '../themes/kit'
import { PlayerCard } from './frame/PlayerCard'
import { ResultScreen } from './frame/ResultScreen'
import { SetupScreen } from './frame/SetupScreen'
import { Stage } from './frame/Stage'
import { StatCard } from './frame/StatCard'
import { HandOver } from './versus'
import { opponentSection, type Opponent, useFromTop } from './versus-options'
import { battleshipFleet, fireShot, fleetReady, type ShipPlacement } from './rules'
import { BattleLog, FleetArt, FleetTracker, Legend, OceanGrid, PlacementBoard } from './battleship-parts'
import { accuracy, coordinate, logText, shotText, sunkIn } from './battleship-helpers'
import { levelTarget, randomFleet, type BattleLevel } from './solo-ai'
import './duel.css'

type Player = 0 | 1
type Phase = 'placement-handoff' | 'placement' | 'turn-handoff' | 'targeting' | 'shot-result' | 'finished'
type Match = {
  phase: Phase
  player: Player
  fleets: [ShipPlacement[], ShipPlacement[]]
  shots: [number[], number[]]
  result: string
  log: string[]
}
const levels = [
  { id: 'easy', label: 'Easy', hint: 'Mostly random shots' },
  { id: 'normal', label: 'Normal', hint: 'Hunts around its hits' },
  { id: 'hard', label: 'Hard', hint: 'Works out where ships can still be' },
] as const
let lastLevel: BattleLevel = 'normal'
let lastOpponent: Opponent = 'solo'
export function Battleship(props: GameProps) {
  if (!props.mode && props.onChooseMode) return <BattleshipSetup {...props} />
  return props.mode === 'duo' ? <BattleshipDuo {...props} /> : <BattleshipSolo {...props} />
}

const howTo = (solo: boolean) => <HowToPlay><p>Place five ships on your 10-by-10 ocean: lengths 5, 4, 3, 3 and 2. Ships may touch but cannot overlap. Take one shot per turn, even after a hit{solo ? ", then the computer answers. Sink the computer's fleet before it sinks yours." : '. Sink the opposing fleet to win.'}</p>
  <p>Select a square, then select it again or press Fire missile. Arrow keys move between squares.{solo ? '' : ' Player 1 stays first and Player 2 second. Both fleets stay hidden during turns.'}</p>
  <p>{solo ? 'Ship layouts and shots stay in this match only; refreshing or restarting clears them.' : 'Friendly pass-and-play, not tamper-proof privacy. Ship layouts and shots stay in this match only.'}</p></HowToPlay>

// A small fleet at sea, to show what the board looks like.
const sampleFleet: ShipPlacement[] = [{ id: 'carrier', cells: [11, 12, 13, 14, 15] }, { id: 'battleship', cells: [37, 47, 57, 67] }, { id: 'cruiser', cells: [51, 52, 53] }, { id: 'destroyer', cells: [83, 84] }]

function BattleshipSetup({ onChooseMode }: GameProps) {
  const [opponent, setOpponent] = useState(lastOpponent)
  const [level, setLevel] = useState(lastLevel)
  return <>
    <SetupScreen game="battleship" title="Set up Battleship" intro="Hide your fleet, then find theirs one shot at a time."
      sections={[opponentSection(opponent, setOpponent),
        ...opponent === 'solo' ? [{ id: 'level', kind: 'level' as const, label: 'Computer', value: level, onChange: (value: string) => setLevel(value as BattleLevel),
          options: levels.map(item => ({ value: item.id, label: item.label, note: item.hint })) }] : [],
      ]}
      preview={<div className="game-battleship bs-preview"><FleetArt label="An example fleet" ships={sampleFleet} shots={[13, 14, 28, 66]} /></div>}
      previewCaption="10 by 10, five ships"
      summary={opponent === 'duo' ? 'Player 1 places ships first and fires first. Pass the device privately after each layout and shot.' : undefined}
      start={{ label: 'Start game', onClick: () => { lastOpponent = opponent; lastLevel = level; onChooseMode!(opponent) } }} />
    {howTo(opponent === 'solo')}
  </>
}

const changeAndLeave = ({ onChooseMode, onExit }: GameProps) => [
  ...onChooseMode ? [{ label: 'Change setup', icon: 'settings' as const, onClick: () => onChooseMode(null) }] : [],
  ...onExit ? [{ label: 'Back to arcade', icon: 'grid' as const, onClick: onExit }] : [],
]

function BattleshipDuo(props: GameProps) {
  const { onActive, onComplete, onReplay } = props
  const { Token } = useKit()
  const [match, setMatch] = useState<Match>({ phase: 'placement-handoff', player: 0, fleets: [[], []], shots: [[], []], result: '', log: [] })
  const [target, setTarget] = useState<number | null>(null)
  const [error, setError] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const reported = useRef(false)
  const opponent: Player = match.player === 0 ? 1 : 0
  const fleet = match.fleets[match.player]
  const outgoing = match.shots[match.player]
  const handoff = match.phase === 'placement-handoff' || match.phase === 'turn-handoff'

  useFromTop(match.phase === 'finished')
  useEffect(() => { onActive(match.phase !== 'finished') }, [match.phase, onActive])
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
  const rules = howTo(false)

  if (handoff) return <>
    <HandOver game="battleship" player={match.player} headingRef={heading} className="game-duo-handoff"
      text={match.phase === 'placement-handoff' ? 'The other captain must look away while you arrange your fleet.' : `Your turn to fire at Player ${opponent + 1}'s board. Both fleets stay hidden; only hits, misses and sunk ships are shown.`}
      onReady={() => setMatch(current =>
        current.phase === 'placement-handoff' ? { ...current, phase: 'placement' } :
          current.phase === 'turn-handoff' ? { ...current, phase: 'targeting' } : current)} />
    {rules}
  </>

  if (match.phase === 'placement') return <Stage game="battleship" className="game-content game-duo game-battleship vs-single bs-place" board={
    <div className="bs-placing"><PlacementBoard title={`Player ${match.player + 1}: place your fleet`} fleet={fleet} headingRef={heading}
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
      })} />{rules}</div>} />

  if (match.phase === 'finished') return <>
    <ResultScreen game="battleship" outcome="done" status={`${match.result} All five enemy ships have been sunk.`}
      title={`Player ${match.player + 1} wins Battleship!`} detail="All five enemy ships have been sunk."
      stats={[{ label: 'Shots', value: outgoing.length }, { label: 'Accuracy', value: accuracy(outgoing, match.fleets[opponent]) }]}
      board={<div className="game-battleship bs-final">
        <div className="game-oceans">{([0, 1] as const).map(player => <OceanGrid key={player} label={`Player ${player + 1} final fleet`}
          ships={match.fleets[player]} shots={match.shots[player === 0 ? 1 : 0]} />)}</div>
        <Legend />
      </div>} boardCaption="Both fleets revealed"
      primary={{ label: 'Play again', icon: 'restart', onClick: () => onReplay?.() }} actions={changeAndLeave(props)} />
    {rules}
  </>

  return <Stage game="battleship" className="game-content game-duo game-battleship vs-two"
    status={<div className="vs-turn">
      <h3 ref={heading} tabIndex={-1}>Player {match.player + 1}: {match.phase === 'shot-result' ? 'shot result' : 'choose your target'}</h3>
      <p className="game-status" role="status">{match.phase === 'shot-result' ? `${match.result} Your turn is over, even on a hit.` :
        target === null ? `Select a square on Player ${opponent + 1}'s board.` : `Target ${coordinate(target)} selected. Select it again or press Fire missile.`}</p>
      {error && <p className="game-error" role="alert">{error}</p>}
    </div>}
    left={<>
      {([0, 1] as const).map(player => <PlayerCard key={player} name={`Player ${player + 1}`} token={<Token player={player} />} active={match.player === player}
        detail={`Ships lost: ${sunkIn(match.fleets[player], match.shots[player === 0 ? 1 : 0]).length} of 5`} />)}
    </>}
    board={<div className="game-oceans bs-oceans">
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
          {owner === opponent && (match.phase === 'targeting' ? <Button variant="primary" className="duel-fire" disabled={target === null} onClick={fire}>{fireLabel}</Button> :
            <Button variant="primary" className="duel-fire" onClick={() => setMatch(current => current.phase !== 'shot-result' ? current :
              { ...current, player: current.player === 0 ? 1 : 0, phase: 'turn-handoff', result: '' }
            )}>End turn - pass device</Button>)}
          <p className="duel-count">Ships sunk: {sunkShips.length} / 5</p>
          <FleetTracker label={`Player ${owner + 1} fleet`} sunk={sunkShips} />
        </div>
      })}
    </div>}
    footer={<><Legend /><BattleLog entries={match.log} />{rules}</>} />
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
function BattleshipSolo(props: GameProps) {
  const { bests, onActive, onComplete, onRecord, onReplay, onChooseMode } = props
  const { Token } = useKit()
  const [match, setMatch] = useState<SoloMatch>(() => ({
    phase: 'placement', fleet: [], enemy: [], shots: [], enemyShots: [], playerResult: '', computerResult: '', winner: null, level: lastLevel, log: [],
  }))
  const [target, setTarget] = useState<number | null>(null)
  const [error, setError] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const oceans = useRef<HTMLDivElement>(null)
  const reported = useRef(false)
  const playing = match.phase === 'targeting' || match.phase === 'computer'
  const finished = match.phase === 'finished'
  // Focus moves between stages only, so the target grid keeps its place while turns alternate.
  const stage = match.phase === 'placement' || finished ? match.phase : 'battle'

  useFromTop(finished)
  useEffect(() => { onActive(playing) }, [playing, onActive])
  useEffect(() => () => onActive(false), [onActive])
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    heading.current?.scrollIntoView?.({ block: 'nearest' })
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
  const records = [{ label: 'Wins', value: bests.bsWins ?? 0 }, { label: 'Losses', value: bests.bsLosses ?? 0 }, { label: 'Hard wins', value: bests.bsWinsHard ?? 0 }]
  const rules = howTo(true)
  const ownMap = <OceanGrid label="Your fleet" ships={match.fleet} shots={match.enemyShots} />

  if (match.phase === 'placement') return <Stage game="battleship" className="game-content game-battleship duel-solo vs-single bs-place" board={
    <div className="bs-placing"><PlacementBoard title="Place your fleet" fleet={match.fleet} headingRef={heading}
      lockLabel="Lock fleet and start battle"
      extra={<div className="bs-level"><span>Computer: {levelName}</span>{onChooseMode && <Button size="s" icon="settings" onClick={() => onChooseMode(null)}>Change setup</Button>}</div>}
      onFleet={fleet => setMatch(current => current.phase !== 'placement' ? current : { ...current, fleet })}
      onLock={() => setMatch(current => current.phase !== 'placement' || !fleetReady(current.fleet) ? current : { ...current, phase: 'targeting', enemy: randomFleet() })} />{rules}</div>} />

  if (finished) {
    const ending = match.winner === 'player' ? 'All five computer ships have been sunk.' : 'All five of your ships have been sunk.'
    return <>
      <ResultScreen game="battleship" outcome={match.winner === 'player' ? 'win' : 'loss'} status={`${ending} ${match.winner === 'player' ? match.playerResult : match.computerResult}`}
        title={match.winner === 'player' ? 'You win Battleship!' : 'The computer wins Battleship'} detail={`${levelName} computer. ${ending}`}
        stats={[{ label: 'Shots', value: match.shots.length }, { label: 'Accuracy', value: accuracy(match.shots, match.enemy) }, ...records.slice(0, 2)]}
        board={<div className="game-battleship bs-final">
          <div className="game-oceans">{ownMap}<OceanGrid label="Computer fleet" ships={match.enemy} shots={match.shots} hits={playerHits} /></div>
          <Legend own />
        </div>} boardCaption="Both fleets revealed"
        primary={{ label: 'Play again', icon: 'restart', onClick: () => onReplay?.() }} actions={changeAndLeave(props)} />
      {rules}
    </>
  }

  return <Stage game="battleship" className="game-content game-battleship duel-solo vs-two"
    status={<div className="vs-turn">
      <h3 ref={heading} tabIndex={-1}>{match.phase === 'computer' ? 'Computer is aiming' : 'Choose your target'}</h3>
      <div className="game-status game-solo-log" role="status">
        <p>{match.phase === 'computer' ? 'The computer is taking aim. Please wait.' :
          target === null ? 'Select a square on the computer fleet.' : `Target ${coordinate(target)} selected. Select it again or press Fire missile.`}</p>
        {match.playerResult && <p>{match.playerResult}</p>}
        {match.computerResult && <p>{match.computerResult}</p>}
      </div>
      {error && <p className="game-error" role="alert">{error}</p>}
    </div>}
    left={<>
      <PlayerCard name="You" token={<Token player={0} />} detail={`Ships lost: ${lost.length} of 5`} active={match.phase === 'targeting'} />
      <PlayerCard name="Computer" token={<Token player={1} />} detail={`${levelName} level`} active={match.phase === 'computer'} />
    </>}
    board={<div className="game-oceans bs-oceans" ref={oceans}>
      <div className="duel-side duel-side-own">
        {ownMap}
        <p className="duel-count">Ships lost: {lost.length} / 5</p>
        <FleetTracker label="Your fleet" sunk={lost} />
      </div>
      <div className="duel-side duel-side-target">
        <OceanGrid label="Computer fleet" ships={sunkShips} shots={match.shots} hits={playerHits}
          selected={target} target interactive onSelect={cell => {
            if (match.phase !== 'targeting') return
            if (match.shots.includes(cell)) { setError('You already fired at that square. Choose an untried target.'); return }
            if (cell === target) { fire(); return }
            setTarget(cell)
            setError('')
          }} />
        <Button variant="primary" className="duel-fire" disabled={match.phase !== 'targeting' || target === null} onClick={fire}>
          Fire missile{target !== null && ` at ${coordinate(target)}`}</Button>
        <p className="duel-count">Ships sunk: {sunkShips.length} / 5</p>
        <FleetTracker label="Computer fleet" sunk={sunkShips} />
      </div>
    </div>}
    footer={<>
      <StatCard label="Against the computer" value={`${records[0].value} won, ${records[1].value} lost`} detail={`${records[2].value} on Hard`} />
      <Legend own />
      <BattleLog entries={match.log} />
      {rules}
    </>} />
}
