import { describe, expect, it } from 'vitest'
import { compareHands, createDeck, defaultRandomInt, evaluateHand, isCard, quickScore, shuffle } from './cards.ts'

const ev = (text: string) => evaluateHand(text.split(' '))
const cmp = (a: string, b: string) => Math.sign(compareHands(ev(a), ev(b)))

describe('deck and shuffle', () => {
  it('has 52 distinct valid cards', () => {
    const deck = createDeck()
    expect(deck).toHaveLength(52)
    expect(new Set(deck).size).toBe(52)
    expect(deck.every(isCard)).toBe(true)
    expect(isCard('1h')).toBe(false)
    expect(isCard('Ahh')).toBe(false)
    expect(isCard(5)).toBe(false)
  })

  it('is a Fisher-Yates shuffle driven by randomInt(i + 1) without mutating the input', () => {
    const deck = createDeck()
    const calls: number[] = []
    const result = shuffle(deck, max => { calls.push(max); return 0 })
    expect(calls).toEqual(Array.from({ length: 51 }, (_, i) => 52 - i))
    expect(deck).toEqual(createDeck())
    expect([...result].sort()).toEqual([...deck].sort())
    expect(shuffle(deck, max => max - 1)).toEqual(deck)
  })

  it('uses crypto randomness by default and keeps every card', () => {
    const result = shuffle(createDeck())
    expect(new Set(result).size).toBe(52)
    expect(result).not.toEqual(createDeck())
    const seen = new Set(Array.from({ length: 200 }, () => defaultRandomInt(5)))
    expect([...seen].sort()).toEqual([0, 1, 2, 3, 4])
  })
})

describe('hand evaluation', () => {
  it.each([
    ['Ah Kh Qh Jh Th 2c 3d', 8, 'Royal flush'],
    ['9s 8s 7s 6s 5s Ac Ad', 8, 'Straight flush, nine high'],
    ['Ah 2h 3h 4h 5h Kc Kd', 8, 'Straight flush, five high'],
    ['6c 6d 6h 6s Kc 2d 3d', 7, 'Four of a kind, sixes'],
    ['9c 9d 9h 9s Ac Kd 2d', 7, 'Four of a kind, nines'],
    ['Kh Kd Ks 4c 4d 2h 9c', 6, 'Full house, kings over fours'],
    ['Kh Kd Ks 4c 4d 4h 9c', 6, 'Full house, kings over fours'],
    ['Kh Kd Ks 4c 4d 7h 7c', 6, 'Full house, kings over sevens'],
    ['Ah 9h 7h 4h 2h Kc Kd', 5, 'Flush, ace high'],
    ['Td 9d 7d 4d 2d 3c 3h', 5, 'Flush, ten high'],
    ['Ac Kd Qh Js Tc 2d 2h', 4, 'Straight, ace high'],
    ['As 2d 3c 4h 5s Kd 9c', 4, 'Straight, five high'],
    ['9c 8d 7h 6s 5c 2d 2h', 4, 'Straight, nine high'],
    ['7c 7d 7h Ks 4c 2d 9h', 3, 'Three of a kind, sevens'],
    ['Kc Kd 4h 4s 9c 2d 3h', 2, 'Two pair, kings and fours'],
    ['Kc Kd 4h 4s 9c 9d 3h', 2, 'Two pair, kings and nines'],
    ['Qc Qd 4h 8s 9c 2d 3h', 1, 'Pair of queens'],
    ['Ac Qd 4h 8s 9c 2d 3h', 0, 'High card, ace'],
  ])('%s -> category %i, %s', (cards, category, description) => {
    const result = ev(cards)
    expect(result.category).toBe(category)
    expect(result.description).toBe(description)
    expect(result.best).toHaveLength(5)
    expect(cards.split(' ')).toEqual(expect.arrayContaining(result.best))
  })

  it('orders the best five with the biggest group first and the wheel ace low', () => {
    expect(ev('Kh Kd Ks 4c 4d 2h 9c').best.map(c => c[0]).join('')).toBe('KKK44')
    expect(ev('As 2d 3c 4h 5s Kd 9c').best.map(c => c[0]).join('')).toBe('5432A')
    expect(ev('2c Kh 7d Kd 9s 4c 4d').best.map(c => c[0]).join('')).toBe('KK449')
  })

  it('ranks the categories in the right order', () => {
    const ladder = [
      'Ah Kh Qh Jh Th 2c 3d', '9s 8s 7s 6s 5s Ac Ad', '6c 6d 6h 6s Kc 2d 3d', 'Kh Kd Ks 4c 4d 2h 9c', 'Ah 9h 7h 4h 2h Kc Kd',
      'Ac Kd Qh Js Tc 2d 2h', '7c 7d 7h Ks 4c 2d 9h', 'Kc Kd 4h 4s 9c 2d 3h', 'Qc Qd 4h 8s 9c 2d 3h', 'Ac Qd 4h 8s 9c 2d 3h',
    ]
    for (let i = 0; i + 1 < ladder.length; i++) expect(cmp(ladder[i], ladder[i + 1])).toBe(1)
  })

  it('compares within categories, including kickers', () => {
    expect(cmp('Ah Ad Kc 7d 3s 2c 9h', 'Ac As Qc 7h 3d 2h 9d')).toBe(1) // pair of aces, king vs queen kicker
    expect(cmp('Ah Ad Kc Qd 3s 2c 9h', 'Ac As Kd Jh 3d 2h 9d')).toBe(1) // second kicker
    expect(cmp('Ah Ad Kc Qd Js 2c 9h', 'Ac As Kd Qh Jd 2h 8d')).toBe(0) // all five cards play equally
    expect(cmp('6c 5d 4h 3s 2c Kd Kh', 'As 2d 3c 4h 5s Kd 9c')).toBe(1) // six-high straight beats the wheel
    expect(cmp('As 2d 3c 4h 5s 9d 9c', 'Ks Qd Jc Th 9s 2d 2c')).toBe(-1) // wheel loses to a king-high straight
    expect(cmp('Ah 9h 7h 4h 3h Kc Kd', 'Ac 9c 7c 4c 2c Kh Kd')).toBe(1) // flush fifth card
    expect(cmp('Kh Kd Ks 4c 4d 2h 9c', 'Qh Qd Qs Ac Ad 2d 9d')).toBe(1) // trips decide full houses
    expect(cmp('Kh Kd Ks 5c 5d 2h 9c', 'Kc Kd Kh 4c 4d 2d 9d')).toBe(1) // then the pair
    expect(cmp('9c 9d 9h 9s 2c 3d 4d', '9c 9d 9h 9s Ac 3d 4d')).toBe(-1) // quads kicker
    expect(cmp('Kc Kd 4h 4s Ac 2d 3h', 'Kh Kd 4c 4d Qc 2h 3d')).toBe(1) // two pair kicker
    expect(cmp('Kc Kd 5h 5s 4c 4d 3h', 'Kh Kd 5c 5d 4h 3c 2d')).toBe(0) // a third pair only matters as the kicker
    expect(cmp('Kc Kd 5h 5s 4c 4d 3h', 'Kh Kd 5c 5d 3c 3h 2d')).toBe(1)
  })

  it('treats suits as equal and uses the best of seven', () => {
    expect(cmp('Ah Kd 7c 8s 2d 3c 4h', 'As Kc 7d 8h 2c 3d 4s')).toBe(0)
    expect(cmp('2c 3c 4c 5c 9d Kd Kh', '2d 3d 4d 5d 9h Kc Ks')).toBe(0)
    expect(ev('Ah Kd 2c 2d 2s 9h 9c').description).toBe('Full house, twos over nines')
    expect(ev('Ah Ad 2c 2d 3s 3h 9c').description).toBe('Two pair, aces and threes')
    expect(ev('Ah Kd 7c 7d 7s 7h 9c').best.slice(0, 4).every(c => c[0] === '7')).toBe(true)
  })

  it('accepts exactly five to seven distinct valid cards', () => {
    expect(() => evaluateHand(['Ah', 'Kh', 'Qh', 'Jh'])).toThrow(RangeError)
    expect(() => evaluateHand(createDeck().slice(0, 8))).toThrow(RangeError)
    expect(() => evaluateHand(['Ah', 'Ah', 'Qh', 'Jh', 'Th'])).toThrow(RangeError)
    expect(() => evaluateHand(['Ah', 'Xh', 'Qh', 'Jh', 'Th'])).toThrow(RangeError)
    expect(evaluateHand(['Ah', 'Kh', 'Qh', 'Jh', 'Th']).category).toBe(8)
  })
})

describe('quickScore', () => {
  it('matches evaluateHand exactly on random hands of five to seven cards', () => {
    let seed = 7
    const random = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296 }
    const roll = (n: number) => Math.floor(random() * n)
    for (let i = 0; i < 4000; i++) {
      const pool = i % 2 ? createDeck() : createDeck().filter(card => 'AKQJT9'.includes(card[0]) || i % 4 === 0 && card[0] === '2')
      const hand = shuffle(pool, roll).slice(0, 5 + roll(3))
      if (hand.length < 5) continue
      expect(quickScore(hand), hand.join(' ')).toBe(evaluateHand(hand).score)
    }
    for (const text of ['Ah Kh Qh Jh Th 2c 3d', 'As 2d 3c 4h 5s Kd 9c', 'Kh Kd Ks 4c 4d 4h 9c', 'Kc Kd 5h 5s 4c 4d 3h', '9c 9d 9h 9s 2c 3d 4d']) {
      expect(quickScore(text.split(' '))).toBe(evaluateHand(text.split(' ')).score)
    }
  })
})
