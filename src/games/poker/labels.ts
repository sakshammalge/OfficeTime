import type { ReactionId, SeatView } from './protocol'

export const REACTION_TEXT: Record<ReactionId, string> = { niceHand: 'Nice hand', goodGame: 'Good game', wow: 'Wow!', unlucky: 'Unlucky', thinking: 'Hmm…', hurry: 'Hurry up', laugh: 'Ha ha', thanks: 'Thanks' }
export const actionLabel = (seat: SeatView, fmt: (n: number) => string) => {
  const last = seat.lastAction
  if (!last) return ''
  return last.kind === 'fold' ? 'Fold' : last.kind === 'check' ? 'Check' : last.kind === 'call' ? `Call ${fmt(last.amount)}` : last.kind === 'bet' ? `Bet ${fmt(last.amount)}` :
    last.kind === 'raise' ? `Raise ${fmt(last.amount)}` : last.kind === 'smallBlind' ? `SB ${fmt(last.amount)}` : `BB ${fmt(last.amount)}`
}
export const statusFlags = (seat: SeatView) => [seat.folded ? 'Folded' : '', seat.allIn && !seat.folded ? 'All-in' : '', seat.sittingOut ? 'Sitting out' : '', !seat.connected && !seat.isBot ? 'Away' : ''].filter(Boolean)

