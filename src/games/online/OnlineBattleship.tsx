import { useRef, useState } from 'react'
import { BattleLog, FleetTracker, Legend, OceanGrid, PlacementBoard } from '../battleship-parts'
import { accuracy, coordinate, logText, sunkIn } from '../battleship-helpers'
import type { ShipPlacement } from '../rules'
import { Button } from '../../ui'
import { useKit } from '../../themes/kit'
import { Stage } from '../frame/Stage'
import { RoomCard } from './RoomCard'
import '../versus.css'
import { opponentName, useStageFocus, type BoardProps } from './board-helpers'
import type { BattleshipView } from './protocol'
import './online-boards.css'

type Props = BoardProps<BattleshipView>

export function OnlineBattleship(props: Props) {
  // A new match starts with an empty draft and no target.
  return <Match key={`${props.room.code}:${props.room.match}`} {...props} />
}

function Match({ room, view, busy, live, send, notes, tools }: Props) {
  const [draft, setDraft] = useState<ShipPlacement[]>([])
  const [target, setTarget] = useState<number | null>(null)
  const [error, setError] = useState('')
  const { Token } = useKit()
  const heading = useRef<HTMLHeadingElement>(null)
  const oceans = useRef<HTMLDivElement>(null)
  useStageFocus(heading, view.stage === 'over' ? null : `${view.stage}:${!view.yourFleet}`)

  const name = opponentName(room)
  const them = opponentName(room, 'your opponent')
  const theirs = `${name}'s fleet`
  const mine = view.yourFleet ?? []
  const lost = sunkIn(mine, view.theirShots)
  const myTurn = view.turn === room.you
  const canFire = view.stage === 'battle' && myTurn && live && !busy
  const selected = myTurn && target !== null && !view.yourShots.includes(target) ? target : null
  const theirShips = view.enemyFleet ?? view.enemySunk
  const theirHits = view.theirShots.filter(cell => mine.some(ship => ship.cells.includes(cell)))

  if (view.stage === 'placing') {
    return <Stage game="battleship" className="game-content game-battleship duel-solo vs-single bs-place" status={notes}
      board={view.yourFleet ? <div className="or-locked">
        <h3 ref={heading} tabIndex={-1}>Your fleet is ready</h3>
        <p className="game-status" role="status">Fleet locked. Waiting for {them} to place theirs.</p>
        <OceanGrid label="Your fleet" ships={view.yourFleet} shots={[]} />
        <Legend own />
      </div> : <div className="bs-placing"><fieldset className="room-fieldset" disabled={!live}>
        <PlacementBoard title="Place your fleet" fleet={draft} onFleet={setDraft} headingRef={heading} lockLabel="Lock fleet" lockDisabled={busy}
          onLock={() => send({ type: 'place', match: room.match, fleet: draft })}
          extra={<p className="game-hint">{view.locked.some(seat => seat !== room.you) ? `${name} has locked a fleet and is waiting for you.` : `${name} is placing ships too.`}</p>} />
      </fieldset></div>}
      footer={tools} />
  }

  if (view.stage === 'over') {
    const stats = [
      { label: 'Your shots', value: view.yourShots.length },
      { label: 'Your accuracy', value: `${view.yourShots.length ? Math.round(view.yourHits.length / view.yourShots.length * 100) : 0}%` },
      { label: 'Their shots', value: view.theirShots.length },
      { label: 'Their accuracy', value: accuracy(view.theirShots, mine) },
    ]
    return <div className="game-battleship bs-final">
      <h3>{view.enemyFleet ? 'Both fleets revealed' : 'Final boards'}</h3>
      <dl className="game-result-stats">{stats.map(stat => <div key={stat.label}><dt>{stat.label}</dt><dd>{stat.value}</dd></div>)}</dl>
      <div className="game-oceans">
        <div className="duel-side"><OceanGrid label="Your fleet" ships={mine} shots={view.theirShots} /></div>
        <div className="duel-side"><OceanGrid label={theirs} ships={theirShips} shots={view.yourShots} hits={view.yourHits} /></div>
      </div>
      <Legend own />
    </div>
  }

  function fire() {
    if (selected === null || !canFire) return
    // The Fire button is about to be disabled, so hand focus back to the square.
    oceans.current?.querySelector<HTMLButtonElement>(`.ocean-target [data-cell="${selected}"]`)?.focus({ preventScroll: true })
    send({ type: 'fire', match: room.match, seq: view.seq, cell: selected })
  }

  return <Stage game="battleship" className="game-content game-battleship duel-solo vs-two"
    status={<div className="vs-turn">
      {notes}
      <h3 ref={heading} tabIndex={-1} className="or-sr">{myTurn ? 'Your turn to fire' : `${name}'s turn`}</h3>
      <p className="game-status" role="status">{!myTurn ? `${name} is taking aim.` :
        selected === null ? `Select a square on ${theirs}.` : `Target ${coordinate(selected)} selected. Select it again or press Fire missile.`}</p>
      {error && <p className="game-error" role="alert">{error}</p>}
    </div>}
    left={<>
      <RoomCard room={room} mine token={<Token player={0} />} active={myTurn} />
      <RoomCard room={room} token={<Token player={1} />} active={!myTurn} />
    </>}
    board={<div className="game-oceans bs-oceans" ref={oceans}>
      <div className="duel-side duel-side-own">
        <OceanGrid label="Your fleet" ships={mine} shots={view.theirShots} hits={theirHits} />
        <p className="duel-count">Ships lost: {lost.length} / 5</p>
        <FleetTracker label="Your fleet" sunk={lost} />
      </div>
      <div className="duel-side duel-side-target">
        <OceanGrid label={theirs} ships={theirShips} shots={view.yourShots} hits={view.yourHits}
          selected={selected} target interactive locked={!canFire} onSelect={cell => {
            if (!canFire) return
            if (view.yourShots.includes(cell)) { setError('You already fired at that square. Choose an untried target.'); return }
            setError('')
            if (cell === selected) fire()
            else setTarget(cell)
          }} />
        <Button variant="primary" className="duel-fire" disabled={!canFire || selected === null} onClick={fire}>
          Fire missile{selected !== null && ` at ${coordinate(selected)}`}</Button>
        <p className="duel-count">Ships sunk: {view.enemySunk.length} / 5</p>
        <FleetTracker label={theirs} sunk={view.enemySunk} />
      </div>
    </div>}
    footer={<><Legend own /><BattleLog entries={view.log.map(entry => logText(entry.seat === room.you ? 'You' : name, entry.cell, entry))} />{tools}</>} />
}
