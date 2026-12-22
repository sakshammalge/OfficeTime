import { useEffect, useRef } from 'react'
import { Board, Disc, SoundToggle } from '../fourrow/Board'
import { FOUR_COLUMNS } from '../four-rules'
import type { FourCells, FourPlayer } from '../four-rules'
import { Stage } from '../frame/Stage'
import { useRetroSound } from '../retro/sound'
import '../versus.css'
import { opponentName, useStageFocus, type BoardProps } from './board-helpers'
import type { FourRowView } from './protocol'
import { RoomCard } from './RoomCard'

export function OnlineFourRow({ room, view, busy, live, send, notes, tools }: BoardProps<FourRowView>) {
  const sound = useRetroSound()
  const heading = useRef<HTMLHeadingElement>(null)
  useStageFocus(heading, view.stage === 'playing' ? 'playing' : null)
  const name = opponentName(room)
  const over = view.stage === 'over'
  const myTurn = !over && view.turn === room.you
  const mine: FourPlayer = view.first === room.you ? 0 : 1
  const theirs: FourPlayer = mine === 0 ? 1 : 0
  const cells: FourCells = view.cells.map(seat => seat === null ? null : seat === view.first ? 0 : 1)
  const names: [string, string] = mine === 0 ? ['You', name] : [name, 'You']
  const by = view.last === null ? null : view.cells[view.last]

  // Only the friend's discs chime, and not the one already there when the board appears.
  const heard = useRef(view.last)
  const play = sound.play
  useEffect(() => {
    if (view.last === heard.current) return
    heard.current = view.last
    if (by !== null && by !== room.you) play('eat')
  }, [view.last, by, room.you, play])

  const said = view.last === null ? '' : `${by === room.you ? 'You' : name} dropped in column ${view.last % FOUR_COLUMNS + 1}. `
  const message = over
    ? view.line.length ? `${said}Four in a row.` : view.cells.every(seat => seat !== null) ? 'The board is full. A draw.' : 'The match ended early.'
    : `${said}${myTurn ? 'Your move.' : `Waiting for ${name}.`}`

  const status = <p className="game-status" role="status">{message}</p>
  const rack = <Board cells={cells} last={view.last} line={view.line} turn={myTurn && live && !busy ? mine : null} names={names}
    onDrop={column => send({ type: 'drop', match: room.match, seq: view.seq, column })} />
  if (over) return <div className="fr-game"><div className="or-sr">{status}</div>{rack}</div>

  return <Stage game="fourrow" className="game-content fr-game or-fr" ratio={7 / 6}
    status={<div className="vs-turn">{notes}<h3 ref={heading} tabIndex={-1} className="or-sr">{myTurn ? 'Your turn' : `${name}'s turn`}</h3>{status}</div>}
    left={<RoomCard room={room} mine token={<Disc player={mine} />} active={myTurn} />}
    right={<RoomCard room={room} token={<Disc player={theirs} />} active={!myTurn} />}
    board={rack}
    footer={<><SoundToggle on={sound.on} toggle={sound.toggle} />{tools}</>} />
}
