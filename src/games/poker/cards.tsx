import { cardName, suits } from './display'

export type CardSize = 'board' | 'hand' | 'mini'
export type CardMark = 'best' | 'dim'
export function PlayingCard({ card, size = 'board', mark, deal = false }: { card: string; size?: CardSize; mark?: CardMark; deal?: boolean }) {
  const classes = ['pk-card', `pk-card-${size}`, `pk-suit-${card[1]}`, mark ? `pk-${mark}` : '', deal ? 'pk-deal' : ''].filter(Boolean).join(' ')
  return <span className={classes} role="img" aria-label={cardName(card)}>
    <span className="pk-rank" aria-hidden="true">{card[0] === 'T' ? '10' : card[0]}</span><span className="pk-pip" aria-hidden="true">{suits[card[1]].symbol}</span>
  </span>
}
export const CardBack = ({ size = 'mini', deal = false }: { size?: CardSize; deal?: boolean }) => <span className={`pk-card pk-card-${size} pk-back${deal ? ' pk-deal' : ''}`} aria-hidden="true" />
export const SlotCard = () => <span className="pk-card pk-card-board pk-slot" aria-hidden="true" />
