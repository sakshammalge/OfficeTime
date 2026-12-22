import { useState } from 'react'
import type { FormEvent } from 'react'
import { NAME_MAX, normalizeCode, normalizeName } from '../poker/protocol'
import type { RoomGame, RoomSettings } from './protocol'
import { readName, readSession, roomLink, writeName } from './session'
import { SettingsFields } from './settings'

export function Lobby({ game, code, onCode, settings, onSettings, onCreate, onJoin, onReturn, onBack, error, notice }: {
  game: RoomGame
  code: string // kept by the parent, so a refused code is still there to correct
  onCode: (code: string) => void
  settings: RoomSettings // kept by the parent too, as the lobby goes away while connecting
  onSettings: (settings: RoomSettings) => void
  onCreate: (name: string, settings: RoomSettings) => void
  onJoin: (code: string, name: string) => void
  onReturn: () => void
  onBack?: () => void
  error: string
  notice: string
}) {
  const saved = readSession(game)?.code
  const [name, setName] = useState(() => readName().slice(0, NAME_MAX))
  const [problem, setProblem] = useState('')
  const [fromLink] = useState(() => roomLink()?.game === game)
  const nickname = () => {
    const value = normalizeName(name)
    if (!value) { setProblem(`Choose a nickname of 1 to ${NAME_MAX} characters.`); return null }
    writeName(value)
    setProblem('')
    return value
  }
  function join(event: FormEvent) {
    event.preventDefault()
    const value = nickname()
    if (!value) return
    const clean = normalizeCode(code)
    if (!clean) { setProblem('Enter the 6-character room code.'); return }
    onJoin(clean, value)
  }
  return <div className="game-content or-lobby">
    {(notice || error || problem) && <p className="or-message" role={error || problem ? 'alert' : 'status'}>{problem || error || notice}</p>}
    {saved && <p className="or-return">You still have a seat in room <strong>{saved}</strong>. <button type="button" className="game-button" onClick={onReturn}>Return to room {saved}</button></p>}
    <form onSubmit={join} className="or-form" noValidate>
      <label className="or-field">Your nickname<input value={name} maxLength={NAME_MAX} autoComplete="nickname" onChange={event => setName(event.target.value)} /></label>
      <div className="or-choices">
        <section aria-label="Create a room"><h3>Host a room</h3><p>Get a code to share with your friends.</p>
          <SettingsFields game={game} settings={settings} onChange={onSettings} />
          <button type="button" className="game-button" onClick={() => { const value = nickname(); if (value) onCreate(value, settings) }}>Create a room</button></section>
        <section aria-label="Join a room"><h3>Join with a code</h3>{fromLink && <p>You opened a shared link. Pick a nickname to join.</p>}
          <label className="or-field">Room code<input value={code} maxLength={6} autoCapitalize="characters" autoComplete="off" spellCheck={false} onChange={event => onCode(event.target.value.toUpperCase())} /></label>
          <button type="submit" className="game-button">Join room</button></section>
      </div>
    </form>
    <p className="or-note">Your nickname and moves go to this site&rsquo;s server. Rooms are not saved and end if it restarts.</p>
    {onBack && <button type="button" className="game-button game-button-quiet or-back" onClick={onBack}>← Choose another way to play</button>}
  </div>
}
