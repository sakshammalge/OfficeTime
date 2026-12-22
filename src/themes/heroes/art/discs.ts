// The six player pieces: each has its own colour and its own mark, so colour is never the only signal.
import { C, O, P, R, bolt, halftone, rays, star, svg } from './base'
import { bust, robot } from './people'

const kinds: { face: string; shade: string; shine: string; mark: () => string }[] = [
  { face: C.red, shade: C.red2, shine: '#ff9a8c', mark: () => star(20, 20.6, 9.4, C.paper, 1.2) },
  { face: C.yellow, shade: '#e09b17', shine: '#fff6c8', mark: () => bolt(20, 20, 10.6, C.ink, 0) },
  { face: C.cobalt, shade: C.cobalt2, shine: '#9ab8ff', mark: () => O(20, 20, 6.4, 'none', 4.4, C.paper) },
  { face: '#2bb56a', shade: '#1b7f49', shine: '#a6efc4', mark: () => P('M20 11L29 27H11Z', C.paper, 1.4) },
  { face: '#9a55e0', shade: '#6d34a8', shine: '#d6b4ff', mark: () => R(13, 13, 14, 14, C.paper, 1.4) },
  { face: C.orange, shade: '#c4551c', shine: '#ffc19a', mark: () => P('M16.5 11h7v5.5H29v7h-5.5V29h-7v-5.5H11v-7h5.5Z', C.paper, 1.4) },
]
const ring = 'M7.6 16.4A13 13 0 0 1 18.6 7.2'
export function disc(player: number, symbol?: string) {
  const kind = kinds[player % kinds.length]
  const mark = symbol ? `<text x="20" y="27" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="900" font-size="21" fill="${player % 6 === 1 ? C.ink : C.paper}">${symbol.replace(/[&<>"']/g, '')}</text>` : kind.mark()
  return svg(40, 40, O(20, 20, 18.6, kind.face, 2.4) + O(21.3, 21.3, 13.6, kind.shade) + O(20, 20, 12.8, kind.face) + mark + P(ring, 'none', 1.9, kind.shine), { fit: 'xMidYMid meet' })
}

export const portrait = (who: 'you' | 'robot' | 'rival') => svg(280, 210,
  R(-300, -200, 880, 610, who === 'you' ? C.red : who === 'robot' ? C.navy2 : C.cobalt) +
  rays(140, 130, 420, 20, who === 'you' ? '#f4625c' : who === 'robot' ? '#2f4f8a' : '#5a8bff', .7, .45) + halftone(0, 90, 280, 120, C.ink, 13, 4.5, who === 'you' ? 0 : 1, 1, .3) +
  (who === 'robot' ? robot(140, 134, 1.3) : bust(140, 132, 1.4, who === 'you' ? { suit: C.cobalt } : { suit: C.yellow, style: 2, hair: '#7a2f1d', skin: '#e8b48c' })), { fit: 'xMidYMax meet', open: true })
