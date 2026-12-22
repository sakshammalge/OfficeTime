import { useEffect, useState } from 'react'
import type { GameProps } from '../shared'
import { Lobby } from './Lobby'
import type { RoomGame, RoomSettings, RoomView } from './protocol'
import { RoomScreen } from './RoomScreen'
import { clearRoomParams, roomLink } from './session'
import { useRoom } from './useRoom'
import './online.css'

const DEFAULT_SETTINGS: Record<RoomGame, RoomSettings> = { battleship: {}, hangman: { rounds: 3 }, whodunit: { category: 'bollywood' }, fourrow: {}, dots: { size: 'medium' } }

// Whether the match is waiting on this player, for the tab title.
function yourMove({ phase, board, you }: RoomView) {
  if (phase !== 'playing' || !board) return false
  if (board.kind === 'battleship') return board.stage === 'placing' ? !board.locked.includes(you) : board.stage === 'battle' && board.turn === you
  if (board.kind === 'hangman') {
    if (board.stage === 'setting') return board.setter === you
    return board.stage === 'guessing' && board.progress.some(entry => entry.seat === you && entry.status === 'playing')
  }
  if (board.kind === 'fourrow') return board.turn === you
  if (board.kind === 'dots') return board.turn !== null && board.slots[board.turn].seat === you
  if (board.stage === 'picking') return !board.picked.includes(you)
  return board.stage === 'asking' ? board.turn === you : board.stage === 'answering' && board.turn !== you
}

export function OnlineGame({ game, onTurn, onBackToChoice }: GameProps & { game: RoomGame }) {
  const online = useRoom(game)
  const { room, status, error } = online
  const [code, setCode] = useState(() => { const link = roomLink(); return link?.game === game ? link.code : '' })
  const [settings, setSettings] = useState(DEFAULT_SETTINGS[game])
  const myTurn = !!room && yourMove(room)
  useEffect(() => { onTurn?.(myTurn); return () => onTurn?.(false) }, [myTurn, onTurn])
  const seated = room !== null
  useEffect(() => { if (seated) clearRoomParams() }, [seated])

  function leave() {
    online.leave()
    clearRoomParams()
    setCode('')
  }
  const back = onBackToChoice && <button type="button" className="game-button game-button-quiet or-back" onClick={onBackToChoice}>← Choose another way to play</button>

  if (room) return <RoomScreen room={room} status={status} error={error} busy={online.busy} send={online.send} onRetry={online.retry} onLeave={leave} />
  if (status === 'connecting' || status === 'waking' || status === 'reconnecting' || status === 'live') return <div className="game-content or-lobby">
    <p className="or-message" role="status">{status === 'waking' ? 'Waking the server. The free plan sleeps when idle, so this can take up to a minute.' : 'Connecting to the room server…'}</p>
    <button type="button" className="game-button game-button-quiet or-back" onClick={online.cancel}>Cancel</button>
  </div>
  if (status === 'failed' || status === 'replaced') return <div className="game-content or-lobby">
    <p className="or-message" role="alert">{status === 'replaced' ? 'This seat is open in another window.' : error || 'The room server could not be reached.'}</p>
    <div className="or-actions">
      <button type="button" className="game-button" onClick={online.retry}>{status === 'replaced' ? 'Take it back here' : 'Retry'}</button>
      {status === 'failed' && <button type="button" className="game-button game-button-quiet" onClick={leave}>Forget this seat</button>}
    </div>
    {back}
  </div>
  return <Lobby game={game} code={code} onCode={setCode} settings={settings} onSettings={setSettings} onCreate={online.create} onJoin={online.join} onReturn={online.retry} onBack={onBackToChoice} error={error} notice={online.notice} />
}
