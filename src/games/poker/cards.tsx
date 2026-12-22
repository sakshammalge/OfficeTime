import { cardName } from './display'

const PIPS: Record<string, string> = {
  s: 'M12 2C9 6.5 3 9.5 3 14a4.6 4.6 0 0 0 8 3.100L9.500 22h5L13 17.100A4.600 4.600 0 0 0 21 14c0-4.500-6-7.500-9-12Z',
  h: 'M12 21.500C6 16.500 2 13 2 8.500A5.200 5.200 0 0 1 12 6a5.200 5.200 0 0 1 10 2.500c0 4.500-4 8-10 13Z',
  d: 'M12 1.500 20.500 12 12 22.500 3.500 12Z',
  c: 'M12 2a4.700 4.700 0 0 0-3.800 7.500A4.700 4.700 0 1 0 11 17.200L9.500 22h5L13 17.200a4.700 4.700 0 1 0 2.800-7.700A4.700 4.700 0 0 0 12 2Z',
}

export type CardSize = 'board' | 'hand' | 'mini'
export type CardMark = 'best' | 'dim'
export function PlayingCard({ card, size = 'board', mark, deal = false }: { card: string; size?: CardSize; mark?: CardMark; deal?: boolean }) {
  const classes = ['pk-card', `pk-card-${size}`, `pk-suit-${card[1]}`, mark ? `pk-${mark}` : '', deal ? 'pk-deal' : ''].filter(Boolean).join(' ')
  return <span className={classes} role="img" aria-label={cardName(card)}>
    <span className="pk-rank" aria-hidden="true">{card[0] === 'T' ? '10' : card[0]}</span><svg className="pk-pip" viewBox="0 0 24 24" aria-hidden="true"><path d={PIPS[card[1]]} /></svg>
  </span>
}
export const CardBack = ({ size = 'mini', deal = false }: { size?: CardSize; deal?: boolean }) => <span className={`pk-card pk-card-${size} pk-back${deal ? ' pk-deal' : ''}`} aria-hidden="true" />
export const SlotCard = () => <span className="pk-card pk-card-board pk-slot" aria-hidden="true" />
