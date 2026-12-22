import { useEffect, useState } from 'react'
import { Button } from '../../ui'
import type { GameProps } from '../shared'
import { CATALOG } from '../catalog'
import { ARCADE_ID } from './session'
import { Lobby } from './Lobby'
import { LobbyScreen } from './LobbyScreen'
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
  const back = onBackToChoice && <Button variant="ghost" size="s" icon="arrow-left" className="or-back" onClick={onBackToChoice}>Choose another way to play</Button>

  if (room) return <RoomScreen room={room} status={status} error={error} busy={online.busy} send={online.send} onRetry={online.retry} onLeave={leave} />
  const frame = { game: ARCADE_ID[game], title: `${CATALOG[ARCADE_ID[game]].name} with friends` }
  if (status === 'connecting' || status === 'waking' || status === 'reconnecting' || status === 'live') return <LobbyScreen {...frame} intro="One moment.">
    <p className="or-message" role="status">{status === 'waking' ? 'Waking things up. After a quiet spell this can take up to a minute.' : 'Connecting to the room\u2026'}</p>
    <Button onClick={online.cancel}>Cancel</Button>
  </LobbyScreen>
  if (status === 'failed' || status === 'replaced') return <LobbyScreen {...frame} intro="Your seat is still here.">
    <p className="or-message" role="alert">{status === 'replaced' ? 'This seat is open in another window.' : error || 'The room could not be reached.'}</p>
    <div className="or-actions">
      <Button variant="primary" onClick={online.retry}>{status === 'replaced' ? 'Take it back here' : 'Retry'}</Button>
      {status === 'failed' && <Button onClick={leave}>Forget this seat</Button>}
    </div>
    {back}
  </LobbyScreen>
  return <Lobby game={game} code={code} onCode={setCode} settings={settings} onSettings={setSettings} onCreate={online.create} onJoin={online.join} onReturn={online.retry} onBack={onBackToChoice} error={error} notice={online.notice} />
}
