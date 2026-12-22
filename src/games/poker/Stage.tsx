import { useEffect, useMemo, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { ActionBar } from './ActionBar'
import { REACTION_TEXT } from './labels'
import type { ComponentProps } from 'react'
import { PlayingCard, SlotCard } from './cards'
import type { CardMark } from './cards'
import { reducedMotion } from './display'
import { useSize } from './hooks'
import { chooseLayout, SEAT_COUNT } from './layout'
import type { Box, TableLayout } from './layout'
import type { ReactionId, SeatView, TableView } from './protocol'
import { Pod } from './Seat'
import { TableDecor } from './Decor'

export type Bubble = { key: number; seat: number; id: ReactionId }
type Flight = { id: string; from: Box; to: Box; kind: 'chips' | 'win' }
const order: Record<string, number> = { waiting: 0, preflop: 1, flop: 2, turn: 3, river: 4, complete: 5 }
const place = (box: Box): CSSProperties => ({ left: box.x, top: box.y, width: box.w, height: box.h })
const shrink = (box: Box, w: number, h: number): Box => ({ x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h })
const centreOf = (box: Box): Box => ({ x: box.x + box.w / 2 - 6, y: box.y + box.h / 2 - 6, w: 12, h: 12 })
const phaseLabel = (phase: string) => phase[0].toUpperCase() + phase.slice(1)

// Chips travel to the pot when a street ends, and the pot travels to the winners when the hand is over (never during a run-out).
function useFlights(table: TableView, staging: boolean, layout: TableLayout, slotOf: (seat: number) => number) {
  const [seen, setSeen] = useState(table)
  const [wonHand, setWonHand] = useState<number | null>(table.result?.handId ?? null)
  const [flights, setFlights] = useState<Flight[]>([])
  const winKey = !staging && table.result ? table.result.handId : null
  if (table !== seen || winKey !== wonHand) {
    const next: Flight[] = []
    if (!reducedMotion()) {
      if (table !== seen && table.handId === seen.handId && order[table.phase] > order[seen.phase] && !staging) {
        seen.seats.forEach(seat => { if (seat && seat.bet > 0) next.push({ id: `chip-${table.seq}-${seat.seat}`, from: layout.slots[slotOf(seat.seat)].bet, to: layout.pot, kind: 'chips' }) })
      }
      if (winKey !== null && winKey !== wonHand) table.result!.pots.forEach(pot => pot.winners.forEach(winner => next.push({ id: `win-${winKey}-${winner.seat}-${next.length}`, from: layout.pot, to: layout.slots[slotOf(winner.seat)].pod, kind: 'win' })))
    }
    setSeen(table)
    setWonHand(winKey)
    if (next.length > 0) setFlights(next)
  }
  useEffect(() => {
    if (flights.length === 0) return
    const id = setTimeout(() => setFlights([]), 700)
    return () => clearTimeout(id)
  }, [flights])
  return flights
}

type Props = {
  table: TableView; view: TableView; staging: boolean; busy: boolean; fmt: (n: number) => string
  ringLeftMs: number | null; bubbles: Bubble[]; nextSecs: number | null
  bar: Omit<ComponentProps<typeof ActionBar>, 'table'>
  onStart: () => void; onAddBot: () => void; onRebuy: () => void; onSitOut: (value: boolean) => void; onCopy: () => void
}
export function Stage({ table, view, staging, busy, fmt, ringLeftMs, bubbles, nextSecs, bar, onStart, onAddBot, onRebuy, onSitOut, onCopy }: Props) {
  const [stageRef, stage] = useSize<HTMLDivElement>()
  const [barRef, barSize] = useSize<HTMLDivElement>()
  const you = table.you ?? 0
  const docked = barSize.w > 0 && stage.w > 0 && barSize.w < stage.w * 0.7
  const width = Math.max(200, (stage.w || 1000) - (docked ? barSize.w : 0))
  const height = Math.max(120, (stage.h || 700) - (docked ? 0 : barSize.h))
  const layout = useMemo(() => chooseLayout(width, height), [width, height])
  const { metrics } = layout
  const slotOf = (seat: number) => (seat - you + SEAT_COUNT) % SEAT_COUNT
  const seatAt = (slot: number): SeatView | null => view.seats[(you + slot) % SEAT_COUNT] ?? null
  const flights = useFlights(table, staging, layout, slotOf)
  const mine = seatAt(0)
  const winnerSeats = new Set(!staging && table.result ? table.result.pots.flatMap(pot => pot.winners.map(winner => winner.seat)) : [])
  const best = new Set(!staging && table.result?.showdown ? table.result.revealed.filter(hand => winnerSeats.has(hand.seat)).flatMap(hand => hand.best) : [])
  const mark = (card: string): CardMark | undefined => best.size > 0 ? (best.has(card) ? 'best' : 'dim') : undefined
  const pot = view.phase === 'complete' && table.result ? table.result.pots.reduce((sum, item) => sum + item.amount, 0) : view.potTotal
  const ringFor = (seat: SeatView) => {
    if (view.turn !== seat.seat) return null
    const total = view.turnMs ?? 30_000
    const left = ringLeftMs ?? view.turnMsLeft
    return left === null ? null : { fraction: Math.min(1, Math.max(0, left / total)), warn: left <= 5000, secs: Math.ceil(left / 1000) }
  }
  const bubbleFor = (seat: number) => { const found = bubbles.find(item => item.seat === seat); return found ? REACTION_TEXT[found.id] : null }
  const open = table.maxSeats - table.seats.filter(Boolean).length
  const others = Array.from({ length: SEAT_COUNT - 1 }, (_, i) => i + 1).flatMap(slot => { const seat = seatAt(slot); return seat ? [{ slot, seat }] : [] })
  const empties = Array.from({ length: SEAT_COUNT - 1 }, (_, i) => i + 1).filter(slot => !seatAt(slot))
  const myCards = view.yourCards
  const sitting = !!mine?.sittingOut
  const joinedLate = !!mine && !sitting && !mine.inHand && ['preflop', 'flop', 'turn', 'river'].includes(table.phase)

  const result = !staging && table.phase === 'complete' && table.result ? table.result : null
  let centre: ReactNode
  if (staging) centre = <p className="pk-phase">Dealing the rest of the board…</p>
  else if (sitting) centre = <><p className="pk-phase">You are sitting out.</p><button type="button" className="pk-button pk-primary" disabled={busy} onClick={() => onSitOut(false)}>I’m back</button></>
  else if (table.canRebuy && !result) centre = <><p className="pk-phase">You are out of chips.</p><button type="button" className="pk-button pk-primary" disabled={busy} onClick={onRebuy}>Rebuy chips</button></>
  else if (table.phase === 'waiting') centre = table.isHost
    ? <><p className="pk-phase">{table.canStart ? 'Ready when you are.' : 'Waiting for players.'}</p><span className="pk-centre-buttons">{table.canStart && <button type="button" className="pk-button pk-primary" disabled={busy} onClick={onStart}>Start game</button>}<button type="button" className="pk-button" onClick={onCopy}>Copy invite</button></span></>
    : <p className="pk-phase">Waiting for the host to start.</p>
  else if (result) centre = <section className="pk-result" aria-label="Hand result">
    <p className="pk-winline">{result.pots.flatMap(item => item.winners).map(winner => `${winner.name} wins ${fmt(winner.amount)}${winner.hand ? ` with ${winner.hand}` : ''}`).join('; ')}</p>
    <p className="pk-next">{nextSecs !== null ? `Next hand in ${nextSecs}s` : table.canRebuy ? 'Rebuy to keep playing' : 'Waiting for players with chips'}</p>
    {table.canRebuy && <button type="button" className="pk-button pk-primary" disabled={busy} onClick={onRebuy}>Rebuy chips</button>}
    <span className="pk-sr">{result.pots.map((item, index) => `${result.pots.length > 1 ? (index === 0 ? 'Main pot' : `Side pot ${index}`) : 'Pot'} ${fmt(item.amount)}: ${item.winners.map(winner => `${winner.name} wins ${fmt(winner.amount)}${winner.hand ? ` with ${winner.hand}` : ''}`).join(', ')}. `).join('')}{result.uncalled ? `Uncalled bet of ${fmt(result.uncalled.amount)} returned to ${table.seats[result.uncalled.seat]?.name ?? 'someone'}. ` : ''}{result.showdown ? result.revealed.map(hand => `${hand.name}: ${hand.hand}. `).join('') : ''}</span>
  </section>
  else if (joinedLate) centre = <p className="pk-phase">You will be dealt in next hand.</p>
  else if (table.phase === 'complete') centre = <p className="pk-phase">Hand over</p>
  else centre = <p className="pk-phase">{phaseLabel(view.phase)}</p>

  return <div ref={stageRef} className={`pk-stage pk-d-${metrics.density}`} style={{
    '--pod-w': `${metrics.podW}px`, '--pod-h': `${metrics.podH}px`, '--avatar': `${metrics.avatar}px`, '--bw': `${metrics.boardW}px`, '--hw': `${metrics.handW}px`, '--mw': `${{ lg: 22, md: 19, sm: 10, xs: 9 }[metrics.density]}px`, '--gap': `${metrics.gap}px`, '--felt-h': `${height}px`,
  } as CSSProperties}>
    <TableDecor />
    <div className="pk-oval" aria-hidden="true" style={{ height, width }}><div className="pk-rail" /><div className="pk-felt" /></div>

    <section className="pk-board" aria-label="Board" style={place(layout.board)}>
      {[0, 1, 2, 3, 4].map(index => view.board[index] ? <PlayingCard key={view.board[index]} card={view.board[index]} size="board" mark={mark(view.board[index])} deal /> : <SlotCard key={index} />)}
    </section>
    <p className="pk-pot" style={place(layout.pot)}><span>Pot <strong>{fmt(pot)}</strong></span>{view.pots.length > 1 && <small>{view.pots.map((item, index) => `${index === 0 ? 'main' : `side ${index}`} ${fmt(item.amount)}`).join(' · ')}</small>}</p>
    <div className="pk-centre" style={place(layout.status)}>{centre}</div>

    {mine && <section className="pk-me" aria-label="Your seat">
      <ul className="pk-seats pk-mine" aria-label="You">
        <Pod seat={mine} you acting={view.turn === mine.seat} ring={ringFor(mine)} winner={winnerSeats.has(mine.seat)} fmt={fmt} style={place(layout.slots[0].pod)} bubble={bubbleFor(mine.seat)} dim={mine.folded} />
      </ul>
      <div className="pk-hand" style={place(layout.hand)}>
        {view.yourHand && !staging && myCards.length > 0 && <p className="pk-handlabel" title={view.yourHand}>{view.yourHand}</p>}
        <div className="pk-your-cards" role="group" aria-label="Your cards">
          {myCards.length > 0 ? myCards.map(card => <PlayingCard key={card} card={card} size="hand" mark={mark(card)} deal />) : <p className="pk-nocards">{table.phase === 'waiting' ? 'No cards yet' : 'Not in this hand'}</p>}
        </div>
      </div>
    </section>}

    <div className="pk-barwrap" ref={barRef}><ActionBar table={table} {...bar} /></div>

    <ul className="pk-seats pk-others" aria-label="Other players">
      {others.map(({ slot, seat }) => <Pod key={seat.seat} seat={seat} you={false} acting={view.turn === seat.seat} ring={ringFor(seat)} winner={winnerSeats.has(seat.seat)} fmt={fmt} style={place(layout.slots[slot].pod)} bubble={bubbleFor(seat.seat)}
        marks={best.size > 0 ? best : undefined} dim={seat.folded} dealing />)}
    </ul>
    {empties.map(slot => <div key={slot} className="pk-empty-seat" style={place(shrink(layout.slots[slot].pod, Math.min(88, layout.slots[slot].pod.w), 44))}>
      {table.isHost && open > 0 ? <button type="button" className="pk-button" aria-label="Add bot" disabled={busy} onClick={onAddBot}>+ Bot</button> : <span aria-hidden="true">Open</span>}
    </div>)}

    <div className="pk-bets" aria-hidden="true">
      {others.concat(mine ? [{ slot: 0, seat: mine }] : []).map(({ slot, seat }) => seat.bet > 0 && <span key={seat.seat} className="pk-bet" style={place(layout.slots[slot].bet)}><span className="pk-chips" /><span>{fmt(seat.bet)}</span></span>)}
    </div>
    <div className="pk-flights" aria-hidden="true">
      {flights.map(flight => { const from = centreOf(flight.from); const to = centreOf(flight.to)
        return <span key={flight.id} className={`pk-flyer pk-fly-${flight.kind}`} style={{ left: from.x, top: from.y, '--dx': `${to.x - from.x}px`, '--dy': `${to.y - from.y}px` } as CSSProperties} /> })}
    </div>
  </div>
}
