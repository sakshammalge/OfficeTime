import { randomInt as nodeRandomInt } from 'node:crypto'

// A card is a 2-character string: rank (2-9, T, J, Q, K, A) then suit (c, d, h, s), e.g. 'Ah', 'Td'.
export type RandomInt = (maxExclusive: number) => number
export type HandRank = { score: number; category: number; best: string[]; description: string }

export const RANKS = '23456789TJQKA'
export const SUITS = 'cdhs'
export const defaultRandomInt: RandomInt = maxExclusive => nodeRandomInt(maxExclusive)

export const isCard = (value: unknown): value is string =>
  typeof value === 'string' && value.length === 2 && RANKS.includes(value[0]) && SUITS.includes(value[1])

export function createDeck(): string[] {
  const deck: string[] = []
  for (const suit of SUITS) for (const rank of RANKS) deck.push(rank + suit)
  return deck
}

// Fisher-Yates over a copy; randomInt(n) must return an integer in [0, n).
export function shuffle<T>(items: readonly T[], randomInt: RandomInt = defaultRandomInt): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export const categories = ['High card', 'Pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush'] as const
const names = ['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'jack', 'queen', 'king', 'ace']
const plural = (value: number) => (value === 6 ? 'sixes' : names[value] + 's')
const value = (card: string) => RANKS.indexOf(card[0]) + 2

function describe(category: number, tie: number[]) {
  switch (category) {
    case 8: return tie[0] === 14 ? 'Royal flush' : `Straight flush, ${names[tie[0]]} high`
    case 7: return `Four of a kind, ${plural(tie[0])}`
    case 6: return `Full house, ${plural(tie[0])} over ${plural(tie[1])}`
    case 5: return `Flush, ${names[tie[0]]} high`
    case 4: return `Straight, ${names[tie[0]]} high`
    case 3: return `Three of a kind, ${plural(tie[0])}`
    case 2: return `Two pair, ${plural(tie[0])} and ${plural(tie[1])}`
    case 1: return `Pair of ${plural(tie[0])}`
    default: return `High card, ${names[tie[0]]}`
  }
}

function rankFive(cards: string[]): HandRank {
  const values = cards.map(value).sort((a, b) => b - a)
  const counts = new Map<number, number>()
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1)
  const groups = [...counts].sort((a, b) => b[1] - a[1] || b[0] - a[0])
  const flush = cards.every(card => card[1] === cards[0][1])
  let straight = 0
  if (groups.length === 5) {
    if (values[0] - values[4] === 4) straight = values[0]
    else if (values[0] === 14 && values[1] === 5) straight = 5
  }
  const grouped = groups.map(group => group[0])
  let category = 0
  let tie = values
  if (straight && flush) { category = 8; tie = [straight] }
  else if (groups[0][1] === 4) { category = 7; tie = grouped }
  else if (groups[0][1] === 3 && groups[1][1] === 2) { category = 6; tie = grouped }
  else if (flush) category = 5
  else if (straight) { category = 4; tie = [straight] }
  else if (groups[0][1] === 3) { category = 3; tie = grouped }
  else if (groups[0][1] === 2 && groups[1][1] === 2) { category = 2; tie = grouped }
  else if (groups[0][1] === 2) { category = 1; tie = grouped }
  let score = category
  for (let i = 0; i < 5; i++) score = score * 15 + (tie[i] ?? 0)
  // Display order: biggest group first, then high to low; the wheel's ace plays low.
  const weight = (card: string) => (counts.get(value(card)) ?? 0) * 20 + (straight === 5 && value(card) === 14 ? 1 : value(card))
  const best = [...cards].sort((a, b) => weight(b) - weight(a))
  return { score, category, best, description: describe(category, tie) }
}

// Best five of five to seven distinct cards. Higher score wins; equal scores tie exactly.
export function evaluateHand(cards: readonly string[]): HandRank {
  if (cards.length < 5 || cards.length > 7 || !cards.every(isCard) || new Set(cards).size !== cards.length) {
    throw new RangeError('Expected 5 to 7 distinct valid cards.')
  }
  let best: HandRank | null = null
  const pick: string[] = []
  const walk = (start: number) => {
    if (pick.length === 5) {
      const ranked = rankFive(pick)
      if (!best || ranked.score > best.score) best = ranked
      return
    }
    for (let i = start; i <= cards.length - (5 - pick.length); i++) {
      pick.push(cards[i])
      walk(i + 1)
      pick.pop()
    }
  }
  walk(0)
  return best as unknown as HandRank
}

export const compareHands = (a: HandRank, b: HandRank) => a.score - b.score

const VALUE: Record<number, number> = {}
for (let i = 0; i < RANKS.length; i++) VALUE[RANKS.charCodeAt(i)] = i + 2
const SUIT_INDEX: Record<number, number> = {}
for (let i = 0; i < SUITS.length; i++) SUIT_INDEX[SUITS.charCodeAt(i)] = i
const pack = (category: number, tie: number[]) => {
  let score = category
  for (let i = 0; i < 5; i++) score = score * 15 + (tie[i] ?? 0)
  return score
}
const straightHigh = (mask: number) => {
  const bits = mask & (1 << 14) ? mask | 2 : mask
  for (let high = 14; high >= 5; high--) if ((bits & (31 << (high - 4))) === 31 << (high - 4)) return high
  return 0
}

// A fast allocation-light version of evaluateHand(cards).score for 5-7 valid distinct cards (used for simulations).
export function quickScore(cards: readonly string[]): number {
  const counts = new Array<number>(15).fill(0)
  const suitMask = [0, 0, 0, 0]
  const suitCount = [0, 0, 0, 0]
  let all = 0
  for (const card of cards) {
    const v = VALUE[card.charCodeAt(0)]
    const s = SUIT_INDEX[card.charCodeAt(1)]
    counts[v]++
    suitMask[s] |= 1 << v
    suitCount[s]++
    all |= 1 << v
  }
  const flush = suitCount.findIndex(count => count >= 5)
  if (flush >= 0) {
    const high = straightHigh(suitMask[flush])
    if (high) return pack(8, [high])
  }
  let quad = 0
  const trips: number[] = []
  const pairs: number[] = []
  for (let v = 14; v >= 2; v--) {
    if (counts[v] === 4) quad ||= v
    else if (counts[v] === 3) trips.push(v)
    else if (counts[v] === 2) pairs.push(v)
  }
  const others = (limit: number, ...skip: number[]) => {
    const result: number[] = []
    for (let v = 14; v >= 2 && result.length < limit; v--) if (counts[v] > 0 && !skip.includes(v)) result.push(v)
    return result
  }
  if (quad) return pack(7, [quad, ...others(1, quad)])
  if (trips.length && (trips.length > 1 || pairs.length)) return pack(6, [trips[0], trips.length > 1 ? Math.max(trips[1], pairs[0] ?? 0) : pairs[0]])
  if (flush >= 0) {
    const top: number[] = []
    for (let v = 14; v >= 2 && top.length < 5; v--) if (suitMask[flush] & (1 << v)) top.push(v)
    return pack(5, top)
  }
  const straight = straightHigh(all)
  if (straight) return pack(4, [straight])
  if (trips.length) return pack(3, [trips[0], ...others(2, trips[0])])
  if (pairs.length >= 2) return pack(2, [pairs[0], pairs[1], ...others(1, pairs[0], pairs[1])])
  if (pairs.length === 1) return pack(1, [pairs[0], ...others(3, pairs[0])])
  return pack(0, others(5))
}

// Words for a two-card starting hand, before any board is out.
export function describeStartingHand(cards: readonly string[]): string {
  const [a, b] = cards.map(value).sort((x, y) => y - x)
  return a === b ? `Pair of ${plural(a)}` : `High card, ${names[a]}`
}
