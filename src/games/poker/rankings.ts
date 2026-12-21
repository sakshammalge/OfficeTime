export const RANKINGS: { name: string; cards: string[]; note: string }[] = [
  { name: 'Straight flush', cards: ['9h', '8h', '7h', '6h', '5h'], note: 'Five in a row, all one suit. Ace-high is a royal flush.' },
  { name: 'Four of a kind', cards: ['Ks', 'Kh', 'Kd', 'Kc', '3s'], note: 'Four cards of the same rank.' },
  { name: 'Full house', cards: ['Qs', 'Qh', 'Qd', '4c', '4s'], note: 'Three of a kind plus a pair.' },
  { name: 'Flush', cards: ['Ad', 'Jd', '9d', '6d', '2d'], note: 'Any five cards of one suit.' },
  { name: 'Straight', cards: ['Ts', '9h', '8d', '7c', '6s'], note: 'Five in a row. The ace can be high or low.' },
  { name: 'Three of a kind', cards: ['8s', '8h', '8d', 'Kc', '3s'], note: 'Three cards of the same rank.' },
  { name: 'Two pair', cards: ['Js', 'Jh', '5d', '5c', 'As'], note: 'Two different pairs.' },
  { name: 'Pair', cards: ['As', 'Ah', '9d', '6c', '3s'], note: 'Two cards of the same rank.' },
  { name: 'High card', cards: ['Ah', 'Jd', '8c', '5s', '2h'], note: 'Nothing else: the highest card plays.' },
]
