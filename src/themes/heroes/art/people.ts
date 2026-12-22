import { C, E, G, O, P, R, bolt, star } from './base'

const I = C.ink

export type Look = { suit?: string; hair?: string; skin?: string; mask?: boolean; style?: 0 | 1 | 2 }
// Original masked bust, centred on 0,0 and fitting a radius of 60.
export function bust(x: number, y: number, s: number, { suit = C.red, hair = '#2a1a2e', skin = '#c98b62', mask = true, style = 0 }: Look = {}) {
  return G(`translate(${x} ${y}) scale(${s})`,
    P('M-56 62C-54 24 -32 18 -16 14H16C32 18 54 24 56 62Z', suit, 5) + P('M22 18C40 24 54 34 56 62H30Z', I, 0, I, 'opacity=".28"') + P('M-18 16L0 36L18 16', 'none', 5, C.paper) +
    (style === 1 ? P('M-38 -14C-48 -66 48 -66 38 -14L46 26L22 16V-20H-22V16L-46 26Z', hair, 5) : '') +
    R(-10, 0, 20, 18, skin, 4) + P('M-27 -30C-28 8 -14 14 0 14C14 14 28 8 27 -30C26 -54 -26 -54 -27 -30Z', skin, 5) +
    (style === 0 ? P('M-30 -22C-38 -58 -6 -62 8 -56C30 -60 40 -40 30 -20C24 -36 12 -36 2 -40C-8 -30 -22 -34 -30 -22Z', hair, 5)
      : style === 1 ? P('M-27 -28C-24 -52 24 -52 27 -28C10 -30 0 -40 -4 -44C-10 -34 -18 -30 -27 -28Z', hair, 4)
        : P('M-28 -30C-32 -56 32 -56 28 -30L20 -38H-20Z', hair, 5) + O(0, -56, 13, hair, 5)) +
    (mask ? P('M-27 -24Q-14 -32 0 -22Q14 -32 27 -24L22 -10Q12 -6 4 -13H-4Q-12 -6 -22 -10Z', I) + E(-13, -18, 6, 3.5, C.paper) + E(13, -18, 6, 3.5, C.paper) : O(-10, -17, 3.5, I) + O(10, -17, 3.5, I)) +
    P('M-9 1Q1 8 11 -1', 'none', 4))
}

export const robot = (x: number, y: number, s: number, c = C.yellow, shade = C.gold) => G(`translate(${x} ${y}) scale(${s})`,
  P('M0 -62V-82', 'none', 5) + O(0, -86, 8, C.red, 4) + R(-72, -20, 16, 40, shade, 5, I, 3) + R(56, -20, 16, 40, shade, 5, I, 3) +
  P('M-58 -62H58L62 30L36 56H-36L-62 30Z', c, 6) + P('M30 -59H55L59 29L35 53H18Z', shade) +
  R(-46, -36, 92, 36, I, 0, I, 4) + P('M-34 -24L-8 -18L-10 -8L-34 -12ZM34 -24L8 -18L10 -8L34 -12Z', '#ff5a4f') +
  P('M-26 18H26M-26 30H26', 'none', 5) + P('M-13 12V36M0 12V36M13 12V36', 'none', 3) + P('M-48 -52H-20', 'none', 5, C.paper))

export const speech = (x: number, y: number, w: number, h: number, f: string, tail: 'l' | 'r' = 'l') =>
  P(`M${x + 12} ${y}H${x + w - 12}Q${x + w} ${y} ${x + w} ${y + 12}V${y + h - 12}Q${x + w} ${y + h} ${x + w - 12} ${y + h}${tail === 'l' ? `H${x + 36}L${x + 10} ${y + h + 20}L${x + 18} ${y + h}` : `H${x + w - 18}L${x + w - 10} ${y + h + 20}L${x + w - 36} ${y + h}`}H${x + 12}Q${x} ${y + h} ${x} ${y + h - 12}V${y + 12}Q${x} ${y} ${x + 12} ${y}Z`, f, 4)

export const friends = () => speech(10, 26, 70, 46, C.paper, 'r') + P('M28 49h4M43 49h4M58 49h4', 'none', 7) +
  bust(126, 66, .82, { style: 1, hair: '#7a2f1d' }) + bust(214, 66, .82, { suit: C.yellow, skin: '#8a5a3c' }) + bust(170, 62, .95, { suit: '#1f9d8a', style: 2, skin: '#e8b48c' }) +
  speech(262, 14, 68, 46, C.yellow) + star(296, 37, 14, C.red, 3)

export const boltRow = (lit: number, on: string) => [0, 1, 2].map(i => bolt(8 + i * 16, 15, 13, i < lit ? on : '#d8cba6', 0)).join('')
