import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { DOTS_SIZE_LABELS } from '../dots-rules'
import { Button } from '../../ui'
import { ResultScreen } from '../frame/ResultScreen'
import { OnlineBattleship } from './OnlineBattleship'
import { OnlineDots } from './OnlineDots'
import { OnlineFourRow } from './OnlineFourRow'
import { OnlineHangman } from './OnlineHangman'
import { OnlineWhodunit } from './OnlineWhodunit'
import { isGroupGame, ROOM_LIMITS } from './protocol'
import type { RoomPlayer, RoomResult, RoomView } from './protocol'
import { SettingsFields } from './settings'
import { settingsSections } from './settingsSections'
import { useKit } from '../../themes/kit'
import type { Action } from '../../themes/kit'
import type { ReactNode } from 'react'
import { useSiteBars } from '../../shell/gameBar'
import { CATALOG } from '../catalog'
import { ARCADE_ID } from './session'
import { whodunitCategories } from '../whodunit-catalog'
import type { RoomCommand, RoomState } from './useRoom'

const wins = (count: number) => `${count} ${count === 1 ? 'win' : 'wins'}`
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
  const { Room, Backdrop } = useKit()
  useSiteBars(room.phase === 'lobby')
  // A room, a match and its result each open at the top, however far down the page before them was.
  useLayoutEffect(() => { document.documentElement.scrollTop = 0 }, [room.phase, room.match])
  const linkField = useRef<HTMLInputElement>(null)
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

  const readied = room.ready.includes(room.you)
  const primary: Action = short ? { label: 'Copy link', icon: 'link', onClick: () => void copyLink(), disabled: false }
    : !group ? { label: readied ? `Waiting for ${friend}` : 'Play again', icon: 'restart', onClick: () => send({ type: 'ready' }), disabled: idle || readied }
    : room.isHost ? { label: 'Play again', icon: 'restart', onClick: () => send({ type: 'start' }), disabled: idle || !room.canStart }
    : { label: `Waiting for ${host}`, icon: 'restart', onClick: () => {}, disabled: true }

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

  const statusNotes = <>
    {status === 'reconnecting' && <p className="or-message">Reconnecting&hellip; your seat is held.</p>}
    {status === 'replaced' && <p className="or-message" role="alert">This seat is open in another window. <Button onClick={onRetry}>Take it back here</Button></p>}
    {status === 'failed' && <p className="or-message" role="alert">{error || 'The connection stopped.'} <Button onClick={onRetry}>Retry</Button></p>}
    {live && error && <p className="or-message" role="alert">{error}</p>}
  </>
  const manual = copy === 'manual' && <div className="or-message or-manual">Copy this link:
    <input ref={linkField} className="ui-input" readOnly aria-label="Room link" value={link} onFocus={event => event.target.select()} />
    <Button variant="ghost" size="s" onClick={() => setCopy('')}>Dismiss</Button></div>
  const announcer = <div className="or-sr" role="status" aria-live="polite" aria-atomic="true">{announcement}</div>

  // Code, copy and leave: within reach, out of the way.
  const tools = <div className="or-tools">
    <p>Room <strong className="or-code">{room.code}</strong></p>
    <Button variant="ghost" size="s" icon="link" onClick={() => void copyLink()}>Copy link</Button>
    <Button variant="ghost" size="s" icon="logout" onClick={leave}>Leave room</Button>
    {copy === 'copied' && <p className="room-copied">Link copied.</p>}
    {manual}
    {group && room.players.length > 1 && <details className="or-people" open={room.isHost && away.length > 0 || undefined}>
      <summary>{room.players.length} in this room</summary>
      <ul aria-label="In this room">{room.players.map(player => <li key={player.seat}>
        <span><strong>{player.name}</strong>{player.seat === room.you ? ' (you)' : ''}{player.isHost ? ', host' : ''}{player.connected ? '' : ', away'}</span>
        <span className="or-wins">{wins(player.wins)}</span>
        {room.isHost && player.seat !== room.you && <Button size="s" aria-label={`Remove ${player.name}`} disabled={idle} onClick={() => remove(player)}>Remove</Button>}
      </li>)}</ul>
    </details>}
  </div>

  function board(extra?: { notes: ReactNode; tools: ReactNode }) {
    if (!room.board) return null
    const shared = { room, busy, live, send, ...extra }
    if (room.board.kind === 'battleship') return <OnlineBattleship key={room.match} {...shared} view={room.board} />
    if (room.board.kind === 'hangman') return <OnlineHangman key={room.match} {...shared} view={room.board} />
    if (room.board.kind === 'fourrow') return <OnlineFourRow key={room.match} {...shared} view={room.board} />
    if (room.board.kind === 'dots') return <OnlineDots key={room.match} {...shared} view={room.board} />
    return <OnlineWhodunit key={room.match} {...shared} view={room.board} />
  }

  const game = ARCADE_ID[room.game]
  const gameName = CATALOG[game].name

  if (room.phase === 'lobby') {
    const waiting = short ? 'Waiting for a friend to join.' : !group ? 'Starting the match\u2026' : room.isHost
      ? room.game === 'dots' ? 'Friends who join later watch, and play in the next match.' : 'Friends who join later play from the next word.'
      : `Waiting for ${host} to start.`
    return <div className="screen or-room-screen">
      <Backdrop game={game} scene="room" />
      {announcer}
      <Room game={game} gameName={gameName} code={room.code} onCopy={() => void copyLink()} copied={copy === 'copied'} copyFallback={manual} onLeave={leave}
        max={ROOM_LIMITS[room.game].max} waiting={waiting} messages={statusNotes}
        seats={room.players.map(player => ({
          name: player.name, you: player.seat === room.you, host: player.isHost, away: !player.connected,
          status: wins(player.wins),
          onRemove: room.isHost && player.seat !== room.you && !idle ? () => remove(player) : undefined,
        }))}
        settings={room.isHost ? settingsSections(room.game, room.settings, idle, value => send({ type: 'settings', settings: value })) : undefined}
        settingsNote={!room.isHost && chosen ? chosen : undefined}
        start={group && !short && room.isHost ? { label: 'Start match', onClick: () => send({ type: 'start' }), disabled: idle || !room.canStart } : null} />
    </div>
  }

  if (room.phase === 'playing') return <div className="or-match">
    {announcer}
    {room.board ? board({ notes: statusNotes, tools }) : <div className="or-bare">{statusNotes}{tools}</div>}
  </div>

  const winners = room.result?.winners ?? []
  const won = winners.some(winner => winner.seat === room.you)
  const asked = room.ready.includes(room.you)
  const over = room.board?.stage === 'over' ? board() : null
  // Word lists, questions and a crowd's ranking are long, so they sit under the result.
  const long = room.game === 'hangman' || room.game === 'whodunit' || room.board?.kind === 'dots' && room.board.slots.length > 2
  return <section className="or-result" aria-label="Match result">
    {announcer}
    <div className="or-result-notes">{statusNotes}{manual}{copy === 'copied' && <p className="room-copied">Link copied.</p>}</div>
    <ResultScreen game={game} outcome={winners.length > 1 && won ? 'draw' : won ? 'win' : winners.length ? 'loss' : 'done'} title={title || 'Match over'}
      detail={short ? `Your friend is gone. Share the code ${room.code} to play again.` : `${gameName}, room ${room.code}.${!group || room.isHost ? '' : ` Waiting for ${host} to start the next match.`}`}
      stats={room.players.length > 4 ? [] : room.players.map(player => ({ label: player.seat === room.you ? 'Your wins' : `${player.name}\u2019s wins`, value: player.wins }))}
      board={!long && over ? <div className="or-final">{over}</div> : undefined}
      primary={primary}
      actions={[
        ...short ? [] : [{ label: 'Copy link', icon: 'link' as const, onClick: () => void copyLink() }],
        { label: 'Leave room', icon: 'logout' as const, onClick: leave },
      ]}>
      {!group && !short && !asked && others.some(player => room.ready.includes(player.seat)) && <p className="or-wants">{friend} wants to play again.</p>}
      {room.players.length > 4 && <ul className="or-tally" aria-label="Wins">{room.players.map(player => <li key={player.seat}><strong>{player.name}</strong> {wins(player.wins)}</li>)}</ul>}
      {!short && chosen !== '' && (room.isHost ? <SettingsFields game={room.game} settings={room.settings} disabled={idle} onChange={value => send({ type: 'settings', settings: value })} />
        : <p className="or-note">{chosen}</p>)}
    </ResultScreen>
    {long && over && <div className="or-review">{over}</div>}
  </section>
}
