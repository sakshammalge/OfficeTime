import type { ReactNode } from 'react'
import { PlayerCard } from '../frame/PlayerCard'
import type { RoomView } from './protocol'
import { opponentName } from './board-helpers'

// One of the two people in a match, as the card beside the board.
export function RoomCard({ room, mine, token, active, detail }: { room: RoomView; mine?: boolean; token?: ReactNode; active?: boolean; detail?: string }) {
  const player = room.players.find(item => (item.seat === room.you) === !!mine)
  const state = !player ? 'Left the room' : !player.connected ? 'Away' : active ? mine ? 'Your turn' : 'Their turn' : detail ?? (player.isHost ? 'Host' : 'Guest')
  return <PlayerCard name={mine ? 'You' : opponentName(room)} token={token} active={active} detail={state} wins={player?.wins} />
}
