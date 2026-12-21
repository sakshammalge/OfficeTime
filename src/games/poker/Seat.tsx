import { avatarFor } from './avatar'
import { CardBack, PlayingCard } from './cards'
import type { CardMark } from './cards'
import { actionLabel, statusFlags } from './labels'
import type { SeatView } from './protocol'

export function Avatar({ name, isBot, ring }: { name: string; isBot: boolean; ring?: { fraction: number; warn: boolean; secs: number } | null }) {
  const spec = avatarFor(name, isBot)
  return <span className={`pk-avatar pk-pattern-${spec.pattern}${spec.bot ? ' pk-bot' : ''}`} style={{ '--hue': spec.hue } as React.CSSProperties} aria-hidden="true">
    {spec.bot
      ? <svg viewBox="0 0 24 24" className="pk-robot"><line x1="12" y1="2.5" x2="12" y2="6" /><circle cx="12" cy="2.5" r="1.3" /><rect x="4" y="6" width="16" height="13" rx="3.5" /><circle cx="9" cy="12" r="1.7" className="pk-eye" /><circle cx="15" cy="12" r="1.7" className="pk-eye" /><line x1="8.5" y1="16" x2="15.5" y2="16" /></svg>
      : <span className="pk-initials">{spec.initials}</span>}
    {ring && <svg viewBox="0 0 40 40" className={`pk-ring${ring.warn ? ' pk-ring-warn' : ''}`}>
      <circle cx="20" cy="20" r="18" className="pk-ring-track" pathLength="100" />
      <circle cx="20" cy="20" r="18" className="pk-ring-bar" pathLength="100" strokeDasharray={ring.warn ? `${Math.max(1, ring.fraction * 100) / 2} 3` : `${ring.fraction * 100} 100`} />
    </svg>}
    {ring?.warn && <span className="pk-ring-secs">{ring.secs}</span>}
  </span>
}

type PodProps = {
  seat: SeatView; you: boolean; acting: boolean; ring: { fraction: number; warn: boolean; secs: number } | null; winner: boolean
  fmt: (n: number) => string; style?: React.CSSProperties; bubble?: string | null; marks?: Set<string>; dim?: boolean; dealing?: boolean
}
export function Pod({ seat, you, acting, ring, winner, fmt, style, bubble, marks, dim, dealing }: PodProps) {
  const flags = statusFlags(seat)
  const last = flags.includes('Folded') ? '' : actionLabel(seat, fmt)
  const status = [winner ? 'Winner' : '', ...flags, last].filter(Boolean).join(' · ')
  const classes = ['pk-pod', you ? 'pk-you-seat' : '', acting ? 'pk-turn' : '', seat.folded ? 'pk-folded' : '', winner ? 'pk-winner' : '', seat.sittingOut || (!seat.connected && !seat.isBot) ? 'pk-away' : '', dim ? 'pk-dim-pod' : ''].filter(Boolean).join(' ')
  const live = seat.inHand && !seat.folded
  const mark = (card: string): CardMark | undefined => marks && marks.size > 0 ? (marks.has(card) ? 'best' : 'dim') : undefined
  return <li className={classes} style={style} title={seat.name}>
    <Avatar name={seat.name} isBot={seat.isBot} ring={acting ? ring : null} />
    <span className="pk-text">
      <strong className="pk-name">{seat.name}{you ? ' (you)' : ''}</strong>
      <span className="pk-stack">{fmt(seat.stack)}<span className="pk-sr"> chips</span></span>
    </span>
    <span className="pk-tags" aria-hidden={!seat.isHost && !seat.blind && !seat.isButton ? true : undefined}>
      {seat.isButton && <abbr className="pk-dealer" title="Dealer button">D</abbr>}
      {seat.blind && <abbr className="pk-blind" title={seat.blind === 'sb' ? 'Small blind' : 'Big blind'}>{seat.blind.toUpperCase()}</abbr>}
      {seat.isBot && <span className="pk-sr">Bot</span>}{seat.isHost && <span className="pk-sr">Host</span>}
    </span>
    {!you && <span className="pk-hole">{seat.cards ? seat.cards.map(card => <PlayingCard key={card} card={card} size="mini" mark={mark(card)} />) : live ? Array.from({ length: seat.cardCount || 2 }, (_, i) => <CardBack key={i} deal={dealing} />) : null}</span>}
    <span className="pk-status">{status}{acting && <span className="pk-sr">{you ? ' Your turn' : ' Thinking'}</span>}</span>
    {bubble && <span className="pk-bubble" aria-hidden="true">{bubble}</span>}
  </li>
}
