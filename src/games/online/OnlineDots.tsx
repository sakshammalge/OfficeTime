import { useEffect, useMemo, useRef } from 'react'
import { DOTS_SIZES } from '../dots-rules'
import { DotsBoard, PlayersPanel, Ranking } from '../dots/Board'
import { closedBox } from '../dots/lines'
import { useRetroSound } from '../retro/sound'
import { useStageFocus, type BoardProps } from './board-helpers'
import type { DotsView } from './protocol'

export function OnlineDots({ room, view, busy, live, send }: BoardProps<DotsView>) {
  const n = DOTS_SIZES[view.size]
  const mine = view.slots.findIndex(slot => slot.seat === room.you)
  const watching = mine < 0
  const over = view.stage === 'over'
  const turn = over ? null : view.turn
  const myTurn = !watching && turn === mine
  const players = view.slots.map(slot => ({
    name: slot.seat === room.you ? `${slot.name} (you)` : slot.name,
    boxes: slot.boxes,
    left: slot.seat === null,
    away: slot.seat !== null && room.players.some(player => player.seat === slot.seat && !player.connected),
  }))
  const heading = useRef<HTMLHeadingElement>(null)
  const board = useRef<HTMLDivElement>(null)
  // A keyboard player already on the board keeps their place.
  const target = useMemo(() => ({ get current() { return board.current?.contains(document.activeElement) ? null : heading.current } }), [])
  useStageFocus(target, turn === null ? null : String(turn))
  const sound = useRetroSound()
  const { play } = sound
  const heard = useRef(view.seq)
  useEffect(() => {
    if (heard.current === view.seq) return
    heard.current = view.seq
    if (view.stage === 'over') play('win')
    else if (view.last !== null) play(closedBox(n, view.boxes, view.last) ? 'eat' : 'hit')
  }, [view, n, play])

  const current = turn === null ? null : view.slots[turn]
  const closed = closedBox(n, view.boxes, view.last) && view.edges[view.last!] === turn
  const title = over ? 'Final ranking' : myTurn ? 'Your turn' : `${current?.name}\u2019s turn`
  const status = over ? 'The match is over.'
    : turn !== null && players[turn].away ? `${current!.name} is away. The host can remove them to carry on.`
    : myTurn ? closed ? 'You closed a box. Draw again.' : 'Draw a line.'
    : closed ? `${current!.name} closed a box and draws again.` : `Waiting for ${current!.name} to draw.`

  return <div className="game-content dots-game">
    <div className="dots-play">
      <div className="dots-top">
        <h3 ref={heading} tabIndex={-1}>{title}</h3>
        {watching && !over && <p className="game-hint">You joined mid-match, so you are watching. You will play in the next one.</p>}
        <p className="game-status" role="status">{status}</p>
        {over ? <Ranking players={players} /> : <PlayersPanel players={players} turn={turn} />}
      </div>
      <div className="dots-stage">
        <DotsBoard n={n} rootRef={board} edges={view.edges} boxes={view.boxes} last={view.last} names={view.slots.map(slot => slot.name)}
          turn={myTurn ? mine : turn} disabled={over || !myTurn || busy || !live}
          onDraw={edge => send({ type: 'line', match: room.match, seq: view.seq, edge })} />
      </div>
      <div className="dots-bottom">
        <button type="button" className="game-button game-button-quiet dots-sound" aria-pressed={sound.on} onClick={sound.toggle}>Sound: {sound.on ? 'on' : 'off'}</button>
      </div>
    </div>
  </div>
}
