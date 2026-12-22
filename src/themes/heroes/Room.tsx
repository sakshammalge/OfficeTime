import type { CSSProperties } from 'react'
import { CompanionSlot } from '../../shell/CompanionSlot'
import { Button } from '../../ui'
import { Art } from '../Art'
import type { RoomLobbyProps } from '../kit'
import { badge, hqTable, hqWindow, openArt, seatArt } from './art/scenes'
import { Section } from './Sections'

export function Room({ gameName, code, onCopy, copied, copyFallback, seats, max, settings, settingsNote, start, waiting, messages, onLeave }: RoomLobbyProps) {
  const columns = max <= 6 ? max : 4
  const phone = max === 2 || max === 4 ? 2 : max <= 6 ? 3 : 4
  return <div className="h-room">
    {messages && <div className="h-room-messages">{messages}</div>}
    <div className="h-room-side">
      <section className="h-code">
        <h2>
          <span className="h-code-title">{gameName} room </span>
          <span className="h-tiles" aria-hidden="true">{code.split('').map((letter, i) => <span key={i}>{letter}</span>)}</span>
          <span className="sr-only room-code">{code}</span>
        </h2>
        <p>Read it out loud, or send the link.</p>
        <Button icon="link" full onClick={onCopy}>Copy link</Button>
        {copied && <p className="room-copied h-copied">Link copied.</p>}
        {copyFallback}
      </section>
      {(!!settings?.length || settingsNote) && <section className="h-settings" aria-label="Room settings">
        {settings?.map(section => <Section key={section.id} section={section} />)}
        {settingsNote && <p className="h-note">{settingsNote}</p>}
      </section>}
      <section className="h-go" aria-label="Start">
        {waiting && <p className="h-waiting">{waiting}</p>}
        {start && <Button variant="primary" size="l" icon="play" full disabled={start.disabled} onClick={start.onClick}>{start.label}</Button>}
        {start?.reason && <p>{start.reason}</p>}
        <Button variant="ghost" icon="logout" onClick={onLeave}>Leave room</Button>
      </section>
    </div>
    <section className="h-hq" aria-label="Team headquarters">
      <Art className="h-window" svg={hqWindow()} />
      <header><h3 className="h-plate">Team headquarters</h3><span>{seats.length} of {max} seats filled</span></header>
      <ul className="h-seats" aria-label="Players" style={{ '--seats': columns, '--phone': phone } as CSSProperties}>
        {seats.map((seat, i) => <li key={i} className={`h-seat${seat.you ? ' is-you' : ''}${seat.away ? ' is-away' : ''}`}>
          <Art className="h-seat-art" svg={seatArt(i)} />
          <div className="h-nameplate">
            <strong>{seat.name}</strong>
            {(seat.you || seat.host || seat.away) && <span className="h-roles">{seat.you && <span>You</span>}{seat.host && <span>Host</span>}{seat.away && <span>Away</span>}</span>}
            <span className="h-status">{seat.status}</span>
            {seat.onRemove && <Button size="s" aria-label={`Remove ${seat.name}`} onClick={seat.onRemove}>Remove</Button>}
          </div>
        </li>)}
        {Array.from({ length: Math.max(0, max - seats.length) }, (_, i) => <li key={`open-${i}`} className="h-seat is-open">
          <Art className="h-seat-art" svg={openArt()} />
          <div className="h-nameplate"><strong>Open seat</strong><span className="h-status">Waiting</span></div>
        </li>)}
      </ul>
      <div className="h-table" aria-hidden="true"><Art svg={hqTable()} /><Art className="h-badge" svg={badge()} /></div>
      <CompanionSlot size="s" />
    </section>
  </div>
}
