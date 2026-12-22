import { useEffect, useRef } from 'react'
import { Board, Disc, SoundToggle } from '../fourrow/Board'
import { FOUR_COLUMNS } from '../four-rules'
import type { FourCells, FourPlayer } from '../four-rules'
import { useRetroSound } from '../retro/sound'
import { opponentName, useStageFocus, type BoardProps } from './board-helpers'
import type { FourRowView } from './protocol'

export function OnlineFourRow({ room, view, busy, live, send }: BoardProps<FourRowView>) {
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

  return <div className="game-content fr-game">
    <div className="fr-layout">
      <div className="fr-top">
        <h3 ref={heading} tabIndex={-1}>{over ? 'Final board' : myTurn ? 'Your turn' : `${name}'s turn`}</h3>
        <div className="fr-players">
          <span className={myTurn ? 'is-turn' : ''}><Disc player={mine} />You</span>
          <span className={!over && !myTurn ? 'is-turn' : ''}><Disc player={theirs} />{name}</span>
        </div>
        <p className="game-status" role="status">{message}</p>
      </div>
      <Board cells={cells} last={view.last} line={view.line} turn={myTurn && live && !busy ? mine : null} names={names}
        onDrop={column => send({ type: 'drop', match: room.match, seq: view.seq, column })} />
      <div className="fr-bottom">
        <div className="fr-actions"><SoundToggle on={sound.on} toggle={sound.toggle} /></div>
      </div>
    </div>
  </div>
}
