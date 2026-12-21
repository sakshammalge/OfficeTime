import type { Phase, TableView } from './protocol'

export type PreKind = 'checkFold' | 'check' | 'call'
// Armed while others act. 'call' remembers the amount it was armed for; every kind remembers the hand and street.
export type PreAction = { kind: PreKind; handId: number; phase: Phase; amount: number }
export type Decision = { action: 'check' | 'call' | 'fold' } | null

const betting: Phase[] = ['preflop', 'flop', 'turn', 'river']
export const highestBet = (table: TableView) => Math.max(0, ...table.seats.map(seat => seat?.bet ?? 0))
// What it costs to stay in right now, from the public bets. Capped at the stack, as the server caps the call.
export function toCall(table: TableView): number {
  const mine = table.you === null ? null : table.seats[table.you]
  return mine ? Math.max(0, Math.min(mine.stack, highestBet(table) - mine.bet)) : 0
}
export function canArm(table: TableView): boolean {
  const mine = table.you === null ? null : table.seats[table.you]
  return !!mine && mine.inHand && !mine.folded && !mine.allIn && !mine.sittingOut && betting.includes(table.phase) && table.turn !== table.you && table.yourCards.length === 2
}
export function arm(kind: PreKind, table: TableView): PreAction | null {
  if (!canArm(table)) return null
  const amount = toCall(table)
  if (kind === 'call' && amount === 0) return null
  return { kind, handId: table.handId, phase: table.phase, amount }
}
// Still valid for what is on the table? Anything that could change its meaning cancels it.
export function stillValid(pre: PreAction, table: TableView): boolean {
  if (pre.handId !== table.handId || pre.phase !== table.phase || !canArm({ ...table, turn: null })) return false
  const amount = toCall(table)
  if (pre.kind === 'call') return amount === pre.amount && amount > 0
  if (pre.kind === 'check') return amount === 0
  return true
}
// Called only on your turn with the server's own legal moves. Returns what to send, or null to do nothing.
export function decide(pre: PreAction, table: TableView): Decision {
  const legal = table.legal
  if (!legal || table.you === null || table.turn !== table.you) return null
  if (pre.handId !== table.handId || pre.phase !== table.phase) return null
  if (pre.kind === 'check') return legal.canCheck ? { action: 'check' } : null
  if (pre.kind === 'checkFold') return legal.canCheck ? { action: 'check' } : { action: 'fold' }
  return !legal.canCheck && legal.callAmount === pre.amount && pre.amount > 0 ? { action: 'call' } : null
}
