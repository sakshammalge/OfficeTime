import { useEffect, useRef, useState } from 'react'
import { DOTS_SIZE_LABELS } from '../dots-rules'
import { OnlineBattleship } from './OnlineBattleship'
import { OnlineDots } from './OnlineDots'
import { OnlineFourRow } from './OnlineFourRow'
import { OnlineHangman } from './OnlineHangman'
import { OnlineWhodunit } from './OnlineWhodunit'
import { isGroupGame } from './protocol'
import type { RoomPlayer, RoomResult, RoomView } from './protocol'
import { SettingsFields } from './settings'
import { whodunitCategories } from '../whodunit-catalog'
import type { RoomCommand, RoomState } from './useRoom'

const categoryName = (id: string | undefined) => whodunitCategories.find(category => category.id === id)?.label ?? ''
const listed = (names: string[]) => names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`

function headline(result: RoomResult, you: number) {
  const mine = result.winners.some(winner => winner.seat === you)
  if (mine && result.reason === 'left') return `${result.leaver ?? 'Your friend'} left, so you win`
  if (result.winners.length > 1) return mine ? 'It\u2019s a tie!' : `${listed(result.winners.map(winner => winner.name))} tie for the win`
  if (mine) return 'You win!'
  return result.winners.length ? `${result.winners[0].name} wins this one` : 'Match over'
}

type Props = {
  room: RoomView
  status: RoomState['status']
  error: string
  busy: boolean
  send: (message: RoomCommand) => boolean
  onRetry: () => void
  onLeave: () => void
}

export function RoomScreen({ room, status, error, busy, send, onRetry, onLeave }: Props) {
  const [copy, setCopy] = useState<'' | 'copied' | 'manual'>('')
  const linkField = useRef<HTMLInputElement>(null)
  const finishPanel = useRef<HTMLElement>(null)
  // The last move is often made far down the board, so bring the result to the player.
  useEffect(() => { if (room.phase === 'finished') finishPanel.current?.scrollIntoView?.({ block: 'nearest' }) }, [room.phase])
  // The confirmation clears itself; the link to copy by hand stays until dismissed.
  useEffect(() => {
    if (copy !== 'copied') return
    const timer = window.setTimeout(() => setCopy(''), 4000)
    return () => window.clearTimeout(timer)
  }, [copy])
  const link = `${window.location.origin}${window.location.pathname}?room=${room.code}&game=${room.game}`
  const live = status === 'live'
  const idle = !live || busy
  const group = isGroupGame(room.game)
  const playing = room.phase === 'playing'
  const short = !playing && room.players.length < 2
  const others = room.players.filter(player => player.seat !== room.you)
  const friend = others[0]?.name ?? 'your friend'
  const host = room.players.find(player => player.isHost)?.name ?? 'the host'
  const away = others.filter(player => !player.connected).map(player => player.name)
  const title = room.phase === 'finished' && room.result ? headline(room.result, room.you) : ''
  const announcement = [
    status === 'reconnecting' ? 'Reconnecting. Your seat is held.' : '',
    title,
    short ? 'Waiting for a friend to join.' : playing ? 'Match in progress.' : `${listed(room.players.map(player => player.name))} are in the room.`,
    away.length ? `${listed(away)} ${away.length > 1 ? 'are' : 'is'} away.` : '',
    copy === 'copied' ? 'Link copied.' : '',
  ].filter(Boolean).join(' ')

  async function copyLink() {
    try { await navigator.clipboard.writeText(link); setCopy('copied') } catch { setCopy('manual'); setTimeout(() => linkField.current?.select(), 0) }
  }
  function leave() {
    if (!playing || window.confirm('Leave this room? A match is running and your seat will be given up.')) onLeave()
  }
  function remove(player: RoomPlayer) {
    if (window.confirm(`Remove ${player.name} from the room?`)) send({ type: 'remove', seat: player.seat })
  }
  const chosen = room.game === 'hangman' ? `Rounds: ${room.settings.rounds}`
    : room.game === 'dots' ? `Board size: ${DOTS_SIZE_LABELS[room.settings.size!]}`
    : room.game === 'whodunit' ? `Category: ${categoryName(room.settings.category)}` : ''
  const settings = !playing && chosen !== '' &&
    (room.isHost ? <SettingsFields game={room.game} settings={room.settings} disabled={idle} onChange={value => send({ type: 'settings', settings: value })} />
      : <p className="or-note">{chosen}</p>)
  const start = (label: string) => room.isHost
    ? <button type="button" className="game-button" disabled={idle || !room.canStart} onClick={() => send({ type: 'start' })}>{label}</button>
    : <p>Waiting for {host} to start{room.phase === 'finished' ? ' the next match' : ''}.</p>

  function board() {
    if (!room.board || room.phase === 'lobby') return null
    const shared = { room, busy, live, send }
    if (room.board.kind === 'battleship') return <OnlineBattleship key={room.match} {...shared} view={room.board} />
    if (room.board.kind === 'hangman') return <OnlineHangman key={room.match} {...shared} view={room.board} />
    if (room.board.kind === 'fourrow') return <OnlineFourRow key={room.match} {...shared} view={room.board} />
    if (room.board.kind === 'dots') return <OnlineDots key={room.match} {...shared} view={room.board} />
    return <OnlineWhodunit key={room.match} {...shared} view={room.board} />
  }

  return <div className="game-content or-room">
    <div className="or-sr" role="status" aria-live="polite" aria-atomic="true">{announcement}</div>
    <header className="or-header">
      <h3>Room <span className="or-code">{room.code}</span></h3>
      <div className="or-actions">
        <button type="button" className="game-button game-button-quiet" onClick={() => void copyLink()}>Copy link</button>
        <button type="button" className="game-button game-button-quiet" onClick={leave}>Leave room</button>
      </div>
    </header>
    {copy && <p className="or-message">{copy === 'copied' ? 'Link copied.' : 'Copy this link:'}
      {copy === 'manual' && <input ref={linkField} readOnly aria-label="Room link" value={link} onFocus={event => event.target.select()} />}
      <button type="button" className="game-button game-button-quiet" onClick={() => setCopy('')}>Dismiss</button></p>}
    {status === 'reconnecting' && <p className="or-message">Reconnecting&hellip; your seat is held.</p>}
    {status === 'replaced' && <p className="or-message" role="alert">This seat is open in another window. <button type="button" className="game-button" onClick={onRetry}>Take it back here</button></p>}
    {status === 'failed' && <p className="or-message" role="alert">{error || 'The connection stopped.'} <button type="button" className="game-button" onClick={onRetry}>Retry</button></p>}
    {live && error && <p className="or-message" role="alert">{error}</p>}
    <ul className="or-players" aria-label="Players">{room.players.map(player => <li key={player.seat}>
      <strong>{player.name}</strong>
      {player.seat === room.you && <span className="or-tag">You</span>}
      {player.isHost && <span className="or-tag">Host</span>}
      {!player.connected && <span className="or-tag or-away">Away</span>}
      <span className="or-wins">{player.wins} {player.wins === 1 ? 'win' : 'wins'}</span>
      {room.isHost && player.seat !== room.you && <button type="button" className="game-button game-button-quiet" aria-label={`Remove ${player.name}`} disabled={idle} onClick={() => remove(player)}>Remove</button>}
    </li>)}</ul>
    {room.phase === 'finished' && <section ref={finishPanel} className="or-panel or-finish" aria-label="Match result">
      <h3>{title || 'Match over'}</h3>
      {!group && !short && <>
        {others.some(player => room.ready.includes(player.seat)) && !room.ready.includes(room.you) && <p>{friend} wants to play again.</p>}
        <button type="button" className="game-button" disabled={idle || room.ready.includes(room.you)} onClick={() => send({ type: 'ready' })}>{room.ready.includes(room.you) ? `Waiting for ${friend}` : 'Play again'}</button>
      </>}
      {group && !short && start('Play again')}
      {settings}
    </section>}
    {short && <section className="or-panel" aria-label="Waiting for players">
      <p>Waiting for a friend to join. Share the code <strong className="or-code">{room.code}</strong> or the link.</p>
      {room.phase === 'lobby' && settings}
    </section>}
    {room.phase === 'lobby' && !short && <section className="or-panel" aria-label="Ready to start">
      {group ? <><p>{room.players.length} players are here. {room.game === 'dots' ? 'Friends who join later watch, and play in the next match.' : 'Friends who join later play from the next word.'}</p>{settings}{start('Start match')}</> : <p>Starting the match&hellip;</p>}
    </section>}
    {board()}
  </div>
}
