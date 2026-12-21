import type { HandResult, TableView } from './protocol'

export type RecentHand = { handId: number; board: string[]; pot: number; winners: { name: string; amount: number; hand: string | null }[]; shown: { name: string; cards: string[]; hand: string }[] }
export const RECENT_MAX = 20

export function summarize(table: TableView): RecentHand | null {
  const result: HandResult | null = table.result
  if (!result) return null
  const winners = new Map<string, { name: string; amount: number; hand: string | null }>()
  for (const pot of result.pots) for (const winner of pot.winners) {
    const known = winners.get(`${winner.seat}`)
    winners.set(`${winner.seat}`, known ? { ...known, amount: known.amount + winner.amount, hand: known.hand ?? winner.hand } : { name: winner.name, amount: winner.amount, hand: winner.hand })
  }
  return { handId: result.handId, board: result.board, pot: result.pots.reduce((sum, pot) => sum + pot.amount, 0), winners: [...winners.values()], shown: result.revealed.map(hand => ({ name: hand.name, cards: hand.cards, hand: hand.hand })) }
}
export function remember(list: RecentHand[], hand: RecentHand): RecentHand[] {
  return [hand, ...list.filter(item => item.handId !== hand.handId)].slice(0, RECENT_MAX)
}
