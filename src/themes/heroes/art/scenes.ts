import { C, G, O, P, R, bolt, grad, halftone, rays, rng, star, svg } from './base'
import { boltRow, bust, friends, robot, speech } from './people'
import type { Look } from './people'
import { building } from './scenery'

const I = C.ink

export const together = () => svg(340, 130, friends(), { vb: '0 -10 340 130', fit: 'xMidYMid meet' })

export function panelRays(color: string, ray: string, seed: 'corner' | 'centre') {
  return svg(360, 320, R(-400, -300, 1200, 900, color) + rays(seed === 'corner' ? 260 : 180, 190, 700, 22, ray, .75, .45, .1) + halftone(0, 170, 170, 150, I, 13, 4.5, 0, 1, .3), { open: true })
}

export function modeArt(mode: 'cpu' | 'pass' | 'net') {
  let out = R(-300, -200, 880, 580, mode === 'cpu' ? C.cobalt : mode === 'pass' ? '#1f9d8a' : '#7a3fb0') + rays(140, 100, 500, 20, '#fff', .14, .45) + halftone(0, 70, 280, 110, I, 12, 4, 0, 1, .3)
  if (mode === 'cpu') out += bust(78, 108, 1.15) + robot(206, 112, .98) + bolt(142, 70, 40, C.yellow, 4)
  if (mode === 'pass') out += bust(62, 104, 1.05, { style: 1, hair: '#7a2f1d' }) + bust(218, 104, 1.05, { suit: C.yellow, skin: '#8a5a3c' }) +
    G('translate(140 130) rotate(-8)', R(-32, -42, 64, 88, I, 0, I, 7) + R(-36, -46, 64, 88, C.paper, 5, I, 7) + R(-28, -34, 48, 58, C.navy2) + P('M-18 -22H10M-18 -22V6M-4 -8H10', 'none', 4, C.yellow) + [[-18, -22], [10, -22], [10, -8], [-18, 6]].map(([x, y]) => O(x, y, 4, C.paper)).join('') + O(-4, 35, 4, I)) +
    P('M108 62Q140 34 172 62', 'none', 7, C.yellow) + P('M160 58L174 64L172 48', 'none', 6, C.yellow)
  if (mode === 'net') out += O(140, 100, 54, '#9fd0ff', 6) + P('M112 68C132 62 144 78 132 86C120 92 128 106 112 110C96 106 92 82 112 68ZM152 108C170 98 188 108 176 124C166 140 148 132 152 108Z', C.green, 3) +
    P('M86 100H194M140 46C112 70 112 130 140 154M140 46C168 70 168 130 140 154', 'none', 2.5, I, 'opacity=".5"') + bust(46, 128, .72, { style: 1 }) + bust(234, 128, .72, { suit: C.yellow, skin: '#8a5a3c' }) +
    speech(24, 30, 58, 38, C.paper, 'l') + star(53, 49, 11, C.red, 2.5) + speech(198, 30, 58, 38, C.yellow, 'r') + bolt(227, 49, 14, I, 0)
  return svg(280, 180, out, { fit: 'xMidYMid slice' })
}

export const levelBolts = (lit: number, on: string) => svg(48, 30, boltRow(lit, on), { fit: 'xMidYMid meet' })
export const robots = (count: number, c: string) => svg(count * 48, 58, Array.from({ length: count }, (_, i) => G(`translate(${24 + i * 48} 36) scale(.34)`, robot(0, 0, 1, c))).join(''), { fit: 'xMidYMid meet' })

export const looks: Look[] = [
  { suit: C.red, style: 1 }, { suit: C.cobalt, skin: '#8a5a3c' }, { suit: '#1f9d8a', style: 2, hair: '#7a2f1d', skin: '#e8b48c' }, { suit: '#7a3fb0', hair: '#d9a22b', skin: '#e8b48c' },
  { suit: C.orange, style: 1, hair: '#7a2f1d' }, { suit: C.cobalt2, style: 2, skin: '#8a5a3c' }, { suit: C.red2, hair: '#555f7a', skin: '#e8b48c' }, { suit: C.green, style: 2 },
]
export const seatColours = [C.red, C.cobalt, '#1f9d8a', '#7a3fb0', C.orange, C.cobalt2, C.red2, '#2f8f5b']
export const seatArt = (i: number) => svg(120, 84, R(-200, -100, 520, 300, seatColours[i % 8]) + rays(60, 50, 260, 16, '#fff', .16, .45) + bust(60, 52, .7, looks[i % 8]), { fit: 'xMidYMid meet', open: true })
export const openArt = () => svg(120, 84, R(-200, -100, 520, 300, C.navy2) + O(60, 42, 23, 'none', 3, C.muted, 'stroke-dasharray="7 6"') + P('M50 42h20M60 32v20', 'none', 5, C.muted), { fit: 'xMidYMid meet', open: true })

// The headquarters window over the city, with a lamp.
export function hqWindow(w = 860, h = 360) {
  const wx = 48, wy = 44, ww = w - 96, wh = h - 76, sky = grad([[0, '#1b2a6b'], [.55, '#8a3f82'], [1, '#ff9a3d']])
  let out = sky.def + R(0, 0, w, h, '#1b2c56')
  for (let x = 0; x < w; x += 144) out += P(`M${x} 0V${h}`, 'none', 4)
  out += R(wx - 14, wy - 14, ww + 28, wh + 28, C.navy, 5) + R(wx, wy, ww, wh, sky.fill) + O(wx + ww * .76, wy + wh * .5, 54, '#ffe27a', 4)
  const g = rng(31)
  for (let x = wx; x < wx + ww - 30;) {
    const bw = Math.min(40 + g() * 44, wx + ww - x), bh = wh * (.2 + g() * .5)
    out += building(x, wy + wh - bh, bw, bh, { f: '#3b2466', win: '#2a184c', lit: '#ffce4a', cw: 7, ch: 10, gx: 8, gy: 10, seed: x | 0 })
    x += bw + 4
  }
  out += P(`M${wx + ww / 3} ${wy}v${wh}M${wx + ww * 2 / 3} ${wy}v${wh}`, 'none', 12) + P(`M${wx + 20} ${wy + 70}L${wx + 90} ${wy + 14}M${wx + 40} ${wy + 100}L${wx + 130} ${wy + 26}`, 'none', 6, C.paper, 'opacity=".25"') + R(wx - 24, wy + wh + 8, ww + 48, 18, '#4a679f', 4)
  return svg(w, h, out + P(`M${w / 2 - 90} 0H${w / 2 + 90}L${w / 2 + 56} 30H${w / 2 - 56}Z`, C.yellow, 5), { fit: 'xMidYMid slice' })
}
// Stretches with the panel; only the straight planks and the plinth, which stay crisp.
export const hqTable = () => svg(860, 110, P('M22 2H838L858 40H2Z', '#c9894a', 5) + R(2, 40, 856, 24, '#9a5f2e', 5) + P('M40 64H820L772 106H88Z', '#6e3f22', 5) + P('M430 64H820L772 106H430Z', '#5a321a') + P('M40 64H820L772 106H88Z', 'none', 5), { fit: 'none' })
  .replace(/stroke-width="5"/g, 'stroke-width="5" vector-effect="non-scaling-stroke"')
export const badge = () => svg(64, 64, O(32, 32, 28, C.yellow, 5) + star(32, 33, 19, C.red, 3), { fit: 'xMidYMid meet' })

export const check = () => svg(48, 48, O(24, 24, 21, C.yellow, 4) + P('M14 25L21 32L35 17', 'none', 6), { fit: 'xMidYMid meet' })
export const awning = () => {
  let out = ''
  for (let i = 0; i < 2; i++) out += P(`M${i * 45} 0H${(i + 1) * 45}V17.4Q${(i + .5) * 45} 36.6 ${i * 45} 17.4Z`, i ? C.paper : C.red, 3)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="90" height="30" viewBox="0 0 90 30">${out}</svg>`
}

export const versus = () => svg(1440, 836, R(-100, -100, 1700, 1100, '#111a38') + P('M0 0H810L630 836H0Z', '#3a1830') + rays(720, 418, 1440, 28, '#fff', .035, .45) + halftone(0, 376, 432, 460, C.red, 15, 5, 0, 1, .35) + halftone(1008, 0, 432, 460, C.cobalt, 15, 5, 1, 0, .5), { fit: 'xMidYMid slice' })
export const studio = () => svg(1440, 900, R(0, 0, 1440, 900, C.ink) + rays(1180, 380, 1300, 26, '#1b2f5e', .5, .45) + halftone(0, 500, 520, 400, C.cobalt, 15, 5, 0, 1, .3), { fit: 'xMidYMid slice' })
export const night = () => svg(1440, 900, R(0, 0, 1440, 900, C.ink) + rays(720, 1020, 1500, 30, '#2a4a8a', .2, .42, .03) + halftone(0, 450, 460, 450, C.cobalt, 15, 5, 0, 1, .28) + halftone(980, 0, 460, 450, C.cobalt, 15, 5, 1, 0, .28), { fit: 'xMidYMid slice' })
