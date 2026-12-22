import type { CSSProperties } from 'react'
import { CompanionSlot } from '../../shell/CompanionSlot'
import { Button, Icon } from '../../ui'
import { Art } from '../Art'
import type { RoomLobbyProps } from '../kit'
import { redUnderline } from './art/places'
import { avatar } from './art/avatar'
import { Choices } from './Setup'

export function Room({ gameName, code, onCopy, copied, copyFallback, seats, max, settings, settingsNote, start, waiting, messages, onLeave }: RoomLobbyProps) {
  return <div className={`of-room${max > 6 ? ' is-crowded' : ''}`}>
    {messages && <div className="of-room-messages">{messages}</div>}
    <section className="of-whiteboard" aria-label="Room code and players">
      <h2>{gameName} room <span className="of-code">{code}</span></h2>
      <Art svg={redUnderline} className="of-underline" />
      <p className="of-hint">Read the code out loud, or send the link.</p>
      <div className="of-copy">
        <Button icon="copy" onClick={onCopy}>Copy link</Button>
        {copied && <p className="room-copied">Link copied.</p>}
        {copyFallback}
      </div>
      <div className="of-seats-head"><h3>Players</h3><span>{seats.length} of {max} seats filled</span></div>
      <ul className="of-seats" aria-label="Players" style={{ '--seats': max > 6 ? 4 : max, '--seats-phone': max > 6 || max === 2 || seats.some(seat => seat.name.length > 10) ? 2 : 3 } as CSSProperties}>
        {seats.map((seat, i) => <li key={i} className={`of-note${seat.you ? ' is-you' : ''}${seat.away ? ' is-away' : ''}`}>
          <span className={`of-magnet of-magnet-${i % 3}`} aria-hidden="true" />
          <Art svg={avatar(i)} className="of-avatar" />
          <strong>{seat.name}</strong>
          <span className="of-note-tags">
            {seat.host && <span>Host</span>}{seat.you && <span>You</span>}{seat.away && <span className="is-away">Away</span>}
          </span>
          <span className="of-note-status">{seat.status}</span>
          {seat.onRemove && <Button size="s" variant="ghost" icon="close" aria-label={`Remove ${seat.name}`} onClick={seat.onRemove}>Remove</Button>}
        </li>)}
        {Array.from({ length: max - seats.length }, (_, i) => <li key={`open-${i}`} className="is-open"><Icon name="user" size={22} />Open seat</li>)}
      </ul>
      <div className="of-tray" aria-hidden="true"><i /><i /><i /><b /></div>
    </section>
    <section className="of-agenda" aria-label="Before we start">
      <h3>Before we start</h3>
      {settings?.map(section => <Choices key={section.id} section={section} />)}
      {settingsNote && <p className="of-agenda-note">{settingsNote}</p>}
      {waiting && <p className="of-waiting">{waiting}</p>}
      {start && <Button variant="primary" size="l" icon="play" full disabled={start.disabled} onClick={start.onClick}>{start.label}</Button>}
      {start?.reason && <p className="of-agenda-note">{start.reason}</p>}
      <Button variant="ghost" icon="logout" full onClick={onLeave}>Leave room</Button>
    </section>
    <CompanionSlot size="m" />
  </div>
}
