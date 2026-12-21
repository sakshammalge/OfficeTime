import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { PlayingCard } from './cards'
import { RANKINGS } from './rankings'
import type { Prefs } from './prefs'
import type { RecentHand } from './recent'
import type { SeatView, TableView } from './protocol'

export type PanelId = 'hands' | 'rankings' | 'settings' | 'players'
const TABS: [PanelId, string][] = [['players', 'Players'], ['hands', 'Recent hands'], ['rankings', 'Hand rankings'], ['settings', 'Settings']]
const KEYS: [string, string][] = [['F', 'Fold (only when there is a bet to call)'], ['C', 'Check or call'], ['R', 'Edit the raise amount'], ['Enter', 'Confirm the raise (press twice for all-in)'], ['T', 'Use extra time'], ['Esc', 'Close a panel or menu']]

// A modal drawer. The rest of the table is inert while it is open; focus goes in, and Escape or Close puts it back where it was.
export function SidePanel({ panel, onPanel, onClose, children }: { panel: PanelId; onPanel: (panel: PanelId) => void; onClose: () => void; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    heading.current?.focus()
    return () => { if (opener && document.contains(opener)) opener.focus() }
  }, [])
  return <div className="pk-drawer-wrap">
    <button type="button" className="pk-scrim" aria-label="Close panel" tabIndex={-1} onClick={onClose} />
    <aside className="pk-drawer" role="dialog" aria-modal="true" aria-labelledby="pk-drawer-title" onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); onClose() } }}>
      <header>
        <h2 id="pk-drawer-title" ref={heading} tabIndex={-1}>{TABS.find(([id]) => id === panel)![1]}</h2>
        <button type="button" className="pk-button" onClick={onClose}>Close</button>
      </header>
      <div className="pk-tabs" role="tablist" aria-label="Table panels">
        {TABS.map(([id, label]) => <button key={id} type="button" role="tab" id={`pk-tab-${id}`} aria-selected={panel === id} aria-controls="pk-tabpanel" className="pk-tab" onClick={() => onPanel(id)}>{label}</button>)}
      </div>
      <div className="pk-tabpanel" id="pk-tabpanel" role="tabpanel" aria-labelledby={`pk-tab-${panel}`}>{children}</div>
    </aside>
  </div>
}

export function RecentPanel({ hands, fmt }: { hands: RecentHand[]; fmt: (n: number) => string }) {
  if (hands.length === 0) return <p className="pk-muted">Finished hands appear here, newest first. Only this visit is kept, and only in this window.</p>
  return <ol className="pk-recent">{hands.map(hand => <li key={hand.handId}>
    <h3>Hand {hand.handId}<span> · pot {fmt(hand.pot)}</span></h3>
    {hand.board.length > 0 && <div className="pk-recent-cards" role="group" aria-label={`Board of hand ${hand.handId}`}>{hand.board.map(card => <PlayingCard key={card} card={card} size="mini" />)}</div>}
    <ul>{hand.winners.map(winner => <li key={winner.name}><strong>{winner.name}</strong> won {fmt(winner.amount)}{winner.hand ? ` with ${winner.hand}` : ''}</li>)}</ul>
    {hand.shown.length > 0 && <ul className="pk-muted">{hand.shown.map(shown => <li key={shown.name}>{shown.name} showed <span className="pk-recent-cards">{shown.cards.map(card => <PlayingCard key={card} card={card} size="mini" />)}</span> {shown.hand}</li>)}</ul>}
  </li>)}</ol>
}

export function RankingsPanel() {
  return <ol className="pk-rankings">{RANKINGS.map(rank => <li key={rank.name}>
    <h3>{rank.name}</h3>
    <div className="pk-recent-cards" role="group" aria-label={`Example of ${rank.name}`}>{rank.cards.map(card => <PlayingCard key={card} card={card} size="mini" />)}</div>
    <p className="pk-muted">{rank.note}</p>
  </li>)}</ol>
}

export function SettingsPanel({ prefs, onPref }: { prefs: Prefs; onPref: <K extends keyof Prefs>(key: K, value: Prefs[K]) => void }) {
  const rows: [keyof Prefs, string, string][] = [['sound', 'Sound effects', 'Short cues for your turn, cards, chips and wins. Off by default.'], ['fourColor', 'Four-colour deck', 'Each suit gets its own colour as well as its symbol.'],
    ['bigBlinds', 'Show amounts in big blinds', 'Stacks, bets and the pot as multiples of the big blind.'], ['muteReactions', 'Mute reactions', 'Hide the speech bubbles other players send.']]
  return <div className="pk-settings">
    {rows.map(([key, label, hint]) => <label key={key} className="pk-toggle"><input type="checkbox" checked={prefs[key]} onChange={event => onPref(key, event.target.checked)} /><span><strong>{label}</strong><small>{hint}</small></span></label>)}
    <h3>Keyboard</h3>
    <dl className="pk-keys">{KEYS.map(([key, what]) => <div key={key}><dt><kbd>{key}</kbd></dt><dd>{what}</dd></div>)}</dl>
    <p className="pk-muted">Shortcuts are ignored while you type in a field or have a panel open.</p>
  </div>
}

export function PlayersPanel({ table, seats, fmt, busy, onAddBot, onRemove, onStart, onSitOut, onCopy, sittingOut }: {
  table: TableView; seats: SeatView[]; fmt: (n: number) => string; busy: boolean; onAddBot: () => void; onRemove: (seat: SeatView) => void; onStart: () => void; onSitOut: () => void; onCopy: () => void; sittingOut: boolean
}) {
  const open = table.maxSeats - table.seats.filter(Boolean).length
  return <div className="pk-players-panel">
    <ul className="pk-roster" aria-label="Players at the table">{seats.map(seat => <li key={seat.seat}>
      <span><strong>{seat.name}</strong>{seat.seat === table.you ? ' (you)' : ''}{seat.isBot ? ' · Bot' : ''}{seat.isHost ? ' · Host' : ''}{seat.sittingOut ? ' · Sitting out' : ''}</span>
      <span className="pk-muted">{fmt(seat.stack)}<span className="pk-sr"> chips</span></span>
      {table.isHost && seat.seat !== table.you && <button type="button" className="pk-button" aria-label={`Remove ${seat.name}`} disabled={busy} onClick={() => onRemove(seat)}>Remove</button>}
    </li>)}</ul>
    <div className="pk-panel-actions">
      {table.isHost && table.phase === 'waiting' && <button type="button" className="pk-button pk-primary" disabled={!table.canStart || busy} onClick={onStart}>Start game</button>}
      {table.isHost && <button type="button" className="pk-button" disabled={open === 0 || busy} onClick={onAddBot}>Add bot</button>}
      <button type="button" className="pk-button" onClick={onCopy}>Copy invite link</button>
      <button type="button" className="pk-button" aria-pressed={sittingOut} disabled={busy} onClick={onSitOut}>{sittingOut ? 'I’m back' : 'Sit out'}</button>
    </div>
    <p className="pk-muted">{open} open {open === 1 ? 'seat' : 'seats'}. Blinds {table.smallBlind}/{table.bigBlind}, starting stack {table.startingStack.toLocaleString()}.</p>
  </div>
}
