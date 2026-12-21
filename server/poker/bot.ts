import { RANKS, createDeck, quickScore } from './cards.ts'
import type { RandomInt } from './cards.ts'
import type { TableView } from '../../src/games/poker/protocol.ts'

// Bots see exactly what a player at the table sees: a TableView for their own seat, never the table state.
export type BotStyle = { aggression: number; looseness: number }
export type BotAction = { type: 'fold' } | { type: 'check' } | { type: 'call' } | { type: 'raise'; to: number }

const value = (card: string) => RANKS.indexOf(card[0]) + 2
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n))
const unit = (randomInt: RandomInt) => randomInt(10_000) / 10_000

export const newStyle = (randomInt: RandomInt): BotStyle => ({ aggression: 0.25 + randomInt(61) / 100, looseness: randomInt(41) / 100 })

// Chen-style hole card score scaled to 0..1 (pocket aces = 1).
export function preflopStrength(cards: readonly string[]): number {
  const [a, b] = cards.map(value).sort((x, y) => y - x)
  const points = (v: number) => (v === 14 ? 10 : v === 13 ? 8 : v === 12 ? 7 : v === 11 ? 6 : v / 2)
  let score = points(a)
  if (a === b) score = Math.max(5, score * 2)
  else {
    if (cards[0][1] === cards[1][1]) score += 2
    const gap = a - b - 1
    score -= gap === 0 ? 0 : gap === 1 ? 1 : gap === 2 ? 2 : gap === 3 ? 4 : 5
    if (gap <= 1 && a < 12) score += 1
  }
  return clamp((score + 1) / 21, 0, 1)
}

// Monte Carlo equity against random opponent hands using only cards this player cannot see. Bounded in trials and time.
export function equity(hole: readonly string[], board: readonly string[], opponents: number, randomInt: RandomInt, trials = 200, budgetMs = 12): number {
  const seen = new Set([...hole, ...board])
  const unseen = createDeck().filter(card => !seen.has(card))
  const missing = 5 - board.length
  const need = opponents * 2 + missing
  if (opponents < 1 || need > unseen.length) return 0.5
  const started = performance.now()
  let wins = 0
  let done = 0
  for (; done < trials; done++) {
    if (done >= 20 && performance.now() - started > budgetMs) break
    for (let i = 0; i < need; i++) {
      const j = i + randomInt(unseen.length - i)
      ;[unseen[i], unseen[j]] = [unseen[j], unseen[i]]
    }
    const full = missing ? [...board, ...unseen.slice(opponents * 2, need)] : board
    const mine = quickScore([...hole, ...full])
    let best = -1
    let tied = 0
    for (let o = 0; o < opponents; o++) {
      const theirs = quickScore([unseen[o * 2], unseen[o * 2 + 1], ...full])
      if (theirs > best) { best = theirs; tied = 1 } else if (theirs === best) tied++
    }
    if (mine > best) wins++
    else if (mine === best) wins += 1 / (tied + 1)
  }
  return done ? wins / done : 0.5
}

// Always returns a legal action for the view, or null when it is not this player's turn.
export function decide(view: TableView, randomInt: RandomInt, style: BotStyle): BotAction | null {
  const legal = view.legal
  const me = view.you === null ? null : view.seats[view.you]
  if (!legal || !me || view.yourCards.length !== 2) return null
  const opponents = view.seats.filter(seat => seat && seat.seat !== view.you && seat.inHand && !seat.folded).length
  const maxBet = Math.max(0, ...view.seats.map(seat => seat?.bet ?? 0))
  const pot = view.potTotal
  const call = legal.callAmount
  const preflop = view.board.length === 0
  const base = preflop ? preflopStrength(view.yourCards) - 0.03 * Math.max(0, opponents - 1) : equity(view.yourCards, view.board, opponents, randomInt)
  const strength = base + (unit(randomInt) - 0.5) * 0.14
  const potOdds = call / (pot + call || 1)
  const aggressive = (chance: number) => unit(randomInt) < chance

  const raiseTo = () => {
    let to: number
    if (preflop) to = maxBet <= view.bigBlind ? Math.round(view.bigBlind * (2.5 + randomInt(11) / 10)) : Math.round(maxBet * (2.5 + randomInt(6) / 10))
    else to = maxBet + Math.round((pot + call) * [0.5, 0.66, 1][randomInt(3)] * (strength > 0.85 ? 1.3 : 1))
    to = clamp(to, legal.minRaiseTo, legal.maxRaiseTo)
    return legal.maxRaiseTo - to <= Math.max(view.bigBlind, 0.3 * (to - me.bet)) ? legal.maxRaiseTo : to
  }
  const raise = (): BotAction => (legal.canRaise ? { type: 'raise', to: raiseTo() } : legal.canCheck ? { type: 'check' } : { type: 'call' })

  if (legal.canCheck) {
    if (legal.canRaise && ((strength > 0.62 - 0.1 * style.aggression && aggressive(0.5 + 0.4 * style.aggression)) ||
      (!preflop && strength < 0.45 && aggressive(0.04 + 0.1 * style.aggression)))) return raise()
    return { type: 'check' }
  }
  const price = potOdds + 0.06 - style.looseness * 0.08
  const cheap = call <= Math.max(view.bigBlind, me.stack * 0.04) && strength > 0.28
  if (strength < price && !cheap && !aggressive(preflop ? 0.02 : 0.03)) return { type: 'fold' }
  if (legal.canRaise && ((strength > 0.76 - 0.12 * style.aggression && aggressive(0.3 + 0.4 * style.aggression)) || aggressive(0.015 * style.aggression))) return raise()
  return { type: 'call' }
}
