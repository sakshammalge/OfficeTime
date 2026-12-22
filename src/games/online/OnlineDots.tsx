import { useEffect, useMemo, useRef } from 'react'
import { DOTS_SIZES } from '../dots-rules'
import { DotsArt, DotsBoard, PlayersPanel, Ranking } from '../dots/Board'
import { closedBox } from '../dots/lines'
import { Stage } from '../frame/Stage'
import { StatCard } from '../frame/StatCard'
import { useRetroSound } from '../retro/sound'
import { SoundButton } from '../versus'
import { useStageFocus, type BoardProps } from './board-helpers'
import type { DotsView } from './protocol'

export function OnlineDots({ room, view, busy, live, send, notes, tools }: BoardProps<DotsView>) {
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
  const title = myTurn ? 'Your turn' : `${current?.name}\u2019s turn`
  const status = over ? 'The match is over.'
    : turn !== null && players[turn].away ? `${current!.name} is away. The host can remove them to carry on.`
    : myTurn ? closed ? 'You closed a box. Draw again.' : 'Draw a line.'
    : closed ? `${current!.name} closed a box and draws again.` : `Waiting for ${current!.name} to draw.`

  const line = <p className="game-status" role="status">{status}</p>
  if (over) return <div className="or-dots-final"><div className="or-sr">{line}</div>
    <DotsArt n={n} edges={view.edges} boxes={view.boxes} label="The final board" />
    {view.slots.length > 2 && <Ranking players={players} />}
  </div>

  const taken = view.boxes.filter(box => box !== null).length
  return <Stage game="dots" className={`game-content dots-game dots-stage-${view.slots.length}`}
    status={<div className="vs-turn">{notes}<h3 ref={heading} tabIndex={-1} className="or-sr">{title}</h3>
      {watching && <p className="game-hint">You joined mid-match, so you are watching. You will play in the next one.</p>}{line}</div>}
    left={<PlayersPanel players={players} turn={turn} />}
    right={<StatCard label="Boxes left" value={n * n - taken} detail={`of ${n * n}`} />}
    board={<DotsBoard n={n} rootRef={board} edges={view.edges} boxes={view.boxes} last={view.last} names={view.slots.map(slot => slot.name)}
      turn={myTurn ? mine : turn} disabled={!myTurn || busy || !live}
      onDraw={edge => send({ type: 'line', match: room.match, seq: view.seq, edge })} />}
    footer={<><SoundButton on={sound.on} toggle={sound.toggle} />{tools}</>} />
}
