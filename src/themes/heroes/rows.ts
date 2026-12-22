import { FEATURED } from '../../games/catalog'
import { GAME_IDS } from '../../games/ids'
import type { GameId } from '../../games/ids'

// The featured cover is No. 1; the rest follow arcade order.
export const issue = (id: GameId) => id === FEATURED ? 1 : GAME_IDS.filter(item => item !== FEATURED).indexOf(id) + 2

// Widens the cards of a short last row so every grid ends flush. `lead` is the cells a featured cover takes first.
export function spans(count: number, columns: number, lead = 0): number[] {
  const out = Array<number>(count).fill(1)
  const left = (lead + count) % columns
  if (!left || !count) return out
  const last = Math.min(left, count), room = columns - left + last
  for (let i = 0; i < last; i++) out[count - last + i] = Math.floor(room / last) + Number(i >= last - room % last)
  return out
}
