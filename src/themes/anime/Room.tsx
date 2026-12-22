import { Button } from '../../ui'
import { CompanionSlot } from '../../shell/CompanionSlot'
import type { RoomLobbyProps, Seat } from '../kit'
import { face } from './art/ui'
import { Options } from './Options'
import { Crescent, Pic } from './Pic'

const faces = Array.from({ length: 8 }, (_, i) => face(i))
const Face = ({ index }: { index: number }) => <Pic box="0 0 64 64" draw={faces[index % 8]} className="an-face" />
const words: Record<string, string> = Object.fromEntries('Alfa Bravo Charlie Delta Echo Foxtrot Golf Hotel India Juliett Kilo Lima Mike November Oscar Papa Quebec Romeo Sierra Tango Uniform Victor Whiskey X-ray Yankee Zulu'.split(' ').map(word => [word[0], word]))
// The code as you would read it over a desk.
const spelled = (code: string) => [...code].map(letter => words[letter] ? `${letter} as in ${words[letter]}` : letter).join(', ')

function SeatCard({ seat, index }: { seat: Seat; index: number }) {
  return <li className={`an-seat${seat.you ? ' is-you' : ''}${seat.away ? ' is-away' : ''}`}>
    <Face index={index} />
    <span className="an-seat-text">
      <strong>{seat.name}</strong>
      <span className="an-seat-tags">
        {seat.host && <span className="room-tag">Host</span>}
        {seat.you && <span className="room-tag">You</span>}
        {seat.away && <span className="room-tag is-away">Away</span>}
        <span className="room-status">{seat.status}</span>
      </span>
      {seat.onRemove && <Button size="s" variant="ghost" aria-label={`Remove ${seat.name}`} onClick={seat.onRemove}>Remove</Button>}
    </span>
  </li>
}

export function Room({ gameName, code, onCopy, copied, copyFallback, seats, max, settings, settingsNote, start, waiting, messages, onLeave }: RoomLobbyProps) {
  return <div className="an-room">
    {messages && <div className="an-room-messages">{messages}</div>}
    <section className="an-ticket an-room-invite">
      <h2>{gameName} room <span className="an-code-big">{code}</span></h2>
      <p className="an-say">Read it out loud, or send the link.</p>
      <p className="an-spelled">{spelled(code)}</p>
      <Button icon="link" onClick={onCopy}>Copy link</Button>
      {copied && <p className="room-copied">Link copied.</p>}
      {copyFallback}
      {(settings?.length || settingsNote) && <div className="an-tear">
        {settings?.map(section => <Options key={section.id} section={section} plain />)}
        {settingsNote && <p className="an-settings-note">{settingsNote}</p>}
      </div>}
    </section>
    <section className="an-panel an-players" aria-labelledby="players-title">
      <header><h2 id="players-title">Players</h2><span>{seats.length} of {max} seats filled</span></header>
      <ul aria-label="Players">
        {seats.map((seat, i) => <SeatCard key={i} seat={seat} index={i} />)}
        {Array.from({ length: max - seats.length }, (_, i) => <li key={`open-${i}`} className="an-seat is-open"><span className="an-open"><Crescent colour="#8479b8" /></span>Open seat</li>)}
      </ul>
    </section>
    <div className="an-room-start">
      <div className="an-room-wait">
        {start && <strong>Start when everyone is ready</strong>}
        {waiting && <p>{waiting}</p>}
        {start?.reason && <p>{start.reason}</p>}
      </div>
      <div className="an-room-faces" aria-hidden="true">{seats.map((_, i) => <Face key={i} index={i} />)}</div>
      <div className="an-room-actions">
        {start && <Button variant="primary" size="l" icon="play" disabled={start.disabled} onClick={start.onClick}>{start.label}</Button>}
        <Button variant="ghost" icon="logout" onClick={onLeave}>Leave room</Button>
      </div>
    </div>
    <CompanionSlot size="s" />
  </div>
}
