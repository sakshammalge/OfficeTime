import { useState } from 'react'
import type { FormEvent } from 'react'
import { Button, TextInput } from '../../ui'
import { CATALOG } from '../catalog'
import { NAME_MAX, normalizeCode, normalizeName } from '../poker/protocol'
import { LobbyScreen } from './LobbyScreen'
import type { RoomGame, RoomSettings } from './protocol'
import { ARCADE_ID, readName, readSession, roomLink, writeName } from './session'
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
  // Arriving with a code, only a nickname is needed. A refused code brings the whole lobby back to correct it.
  const [invited, setInvited] = useState(() => roomLink()?.game === game && !error)
  const joining = invited && !error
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
  function create() {
    const value = nickname()
    if (value) onCreate(value, settings)
  }
  const typed = normalizeCode(code) !== null
  return <LobbyScreen game={ARCADE_ID[game]} title={`${CATALOG[ARCADE_ID[game]].name} with friends`} intro={joining ? 'You have been invited. Pick a nickname and join.' : 'Everyone plays on their own device, with a room code.'}>
    {(notice || error || problem) && <p className="or-message" role={error || problem ? 'alert' : 'status'}>{problem || error || notice}</p>}
    {saved && <div className="or-return"><p>You still have a seat in room <strong className="or-code">{saved}</strong>.</p>
      <Button icon="restart" onClick={onReturn}>Return to room {saved}</Button></div>}
    <form onSubmit={join} className="or-form" noValidate>
      <label className="or-field">Your nickname<TextInput value={name} maxLength={NAME_MAX} autoComplete="nickname" onChange={event => setName(event.target.value)} /></label>
      {joining ? <div className="or-invite">
        <p>Room <strong className="or-code">{code}</strong></p>
        <Button type="submit" variant="primary" size="l" full icon="play">Join room</Button>
        <Button variant="ghost" onClick={() => { setInvited(false); onCode('') }}>Use another code or start your own room</Button>
      </div> : <div className="or-choices">
        <section aria-label="Join a room"><h3>Join a friend</h3>
          <label className="or-field">Room code<TextInput className="or-code-input" value={code} maxLength={6} autoCapitalize="characters" autoComplete="off" spellCheck={false} onChange={event => onCode(event.target.value.toUpperCase())} /></label>
          <Button type="submit" variant={typed ? 'primary' : 'secondary'} full icon="play">Join room</Button></section>
        <section aria-label="Create a room"><h3>Start a room</h3><p>You get a code to share.</p>
          <SettingsFields game={game} settings={settings} onChange={onSettings} />
          <Button variant={typed ? 'secondary' : 'primary'} full icon="users" onClick={create}>Create a room</Button></section>
      </div>}
    </form>
    <p className="or-note">While you play, your nickname and moves are sent to this site. Rooms are not kept, and end if the site restarts.</p>
    {onBack && <Button variant="ghost" size="s" icon="arrow-left" className="or-back" onClick={onBack}>Choose another way to play</Button>}
  </LobbyScreen>
}
