// Desk and wall objects. Each one's origin is at the bottom centre, where it touches its surface.
import { circ, ell, g, grect, line, path, poly, rect, shadow, times, txt } from './base'

export const mug = (colour = '#245a8c', label = true) => shadow(2, 0, 26, 5) +
  path('M18 -36 q20 0 18 14 q-2 12 -20 11', 'none', `stroke="${colour}" stroke-width="6"`) +
  path('M-22 -46 h44 v38 q0 8 -10 8 h-24 q-10 0 -10 -8 z', colour) +
  grect(-22, -46, 44, 42, [[0, '#fff', .38], [.35, '#fff', .05], [1, '#000', .28]]) +
  ell(0, -46, 22, 5, '#f4efe6') + ell(0, -45.5, 17, 3.4, '#6b4128') +
  (label ? rect(-13, -32, 26, 16, '#f8f5ee', 2) + line(-8, -27, 8, -27, colour, 2.5) + line(-6, -21, 6, -21, colour, 2) : '') +
  path('M-6 -56 q-6 -8 0 -15 q5 -7 0 -13', 'none', 'stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".75"') +
  path('M7 -56 q-4 -6 1 -11', 'none', 'stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".55"')

const leaf = (x: number, y: number, a: number, len: number, colour: string) => g(path(`M0 0 C ${len * .28} ${-len * .3} ${len * .72} ${-len * .28} ${len} 0 C ${len * .72} ${len * .24} ${len * .28} ${len * .22} 0 0z`, colour) + line(3, 0, len * .78, -1, '#fff', 1, 'opacity=".25"'), x, y, 1, a)
const leaves: [number, number, number, number, string][] = [[-6, -52, -165, 48, '#3f6a4b'], [6, -52, -20, 50, '#3f6a4b'], [-4, -58, -128, 58, '#4f7f5c'], [4, -60, -58, 62, '#5d9069'], [0, -62, -94, 66, '#4f7f5c'], [-6, -54, -148, 56, '#5d9069'], [8, -54, -38, 56, '#4f7f5c'], [-1, -52, -110, 40, '#6fa27a'], [3, -52, -70, 38, '#6fa27a']]
export const plant = () => shadow(2, 0, 36, 7) + leaves.map(a => leaf(...a)).join('') +
  path('M-27 -48 h54 l-7 46 q-1 3 -5 3 h-30 q-4 0 -5 -3 z', '#c8674a') +
  poly('4,-48 27,-48 20,-2 8,1', '#000', 'opacity=".14"') + poly('-24,-46 -16,-46 -13,-4 -19,-4', '#fff', 'opacity=".22"') + rect(-31, -55, 62, 11, '#d77a5b', 3) + rect(6, -55, 25, 11, '#000', 3, 'opacity=".12"')

export const stapler = () => shadow(0, 0, 52, 6) + path('M-48 -10 h94 q6 0 6 5 v3 q0 2 -3 2 h-96 q-3 0 -3 -3 z', '#3a434c') +
  path('M-46 -14 h86 v5 h-86z', '#9aa5ae') + path('M-50 -16 q0 -16 18 -19 q34 -7 70 2 q14 4 13 15 q0 5 -6 5 h-86 q-9 0 -9 -3z', '#c0392b') +
  path('M-42 -26 q6 -8 20 -9 q28 -5 56 1', 'none', 'stroke="#fff" stroke-width="3" opacity=".45" stroke-linecap="round"') + circ(36, -19, 5, '#8e261b') + circ(36, -20, 2, '#d9dee2')

export const deskPhone = () => shadow(0, 0, 66, 8) + path('M-58 -46 h116 l8 40 q1 6 -6 6 h-120 q-7 0 -6 -6z', '#d8cfbc') +
  path('M-58 -46 h116 l2 10 h-120z', '#ece5d5') + poly('30,-46 58,-46 66,-2 38,0', '#000', 'opacity=".1"') +
  rect(-6, -36, 46, 12, '#8fb4a4', 2) + times(3, r => times(4, c => rect(-6 + c * 12, -21 + r * 7, 8, 4.5, r === 2 && c === 3 ? '#c0392b' : '#55636f', 1))) +
  path('M-50 -40 q-6 -20 12 -20 q10 0 10 10 v28 q0 10 -10 10 q-18 0 -12 -28z', '#b9ae98') + rect(-52, -62, 30, 16, '#cbc1ab', 8) + rect(-52, -20, 30, 16, '#cbc1ab', 8) + rect(-44, -58, 9, 48, '#e4dcca', 4)

export const monitor = (screen = '') => shadow(0, 0, 78, 8) + path('M-40 0 q2 -14 18 -16 h44 q16 2 18 16z', '#cfc5ae') + rect(-18, -30, 36, 16, '#b9ae96') +
  rect(-104, -192, 208, 164, '#ded5c0', 10) + poly('80,-192 94,-192 104,-182 104,-38 94,-28 80,-28', '#000', 'opacity=".10"') + rect(-104, -192, 208, 4, '#f2ecdd', 2) +
  rect(-88, -177, 176, 126, '#4a4a42', 5) + grect(-84, -173, 168, 118, [[0, '#2e6e78'], [1, '#1d4a5c']], 3, 1, 1) + screen +
  poly('-84,-173 -20,-173 -70,-55 -84,-55', '#fff', 'opacity=".09"') + circ(72, -40, 3.5, '#5fbf7a') + rect(-88, -42, 40, 5, '#b9ae96', 2)

export const keyboard = () => shadow(0, 0, 108, 6) + poly('-96,-30 96,-30 112,-3 -112,-3', '#d8cfbc') + rect(-112, -4, 224, 6, '#b4a992', 2) +
  times(3, r => { const w = 180 + r * 11; return times(13, i => rect(-w / 2 + i * (w / 13), -27 + r * 7.5, w / 13 - 3, 5, '#f4f0e6', 1)) }) + rect(-42, -6, 84, 3, '#f4f0e6', 1)

export const cabinet = (h = 262) => shadow(0, 0, 78, 10) + rect(-62, -h, 124, h, '#8d9aa3', 4) + rect(-62, -h, 124, 7, '#b4c0c7', 3) + rect(30, -h, 32, h, '#000', 3, 'opacity=".12"') +
  times(3, i => { const hh = (h - 20) / 3, y = -h + 12 + i * hh; return rect(-54, y, 108, hh - 8, '#a3afb7', 3) + rect(-54, y, 108, 2, '#c6d0d6') + rect(-22, y + 14, 44, 18, '#f6f4ee', 2) + line(-14, y + 23, 12, y + 23, '#8d9aa3', 2) + rect(-18, y + 40, 36, 8, '#5f6c75', 4) + rect(-16, y + 40, 32, 3, '#d5dde2', 1.5) })

export const wallClock = (r = 52) => circ(6, 7, r + 4, '#2b2014', 'opacity=".14"') + circ(0, 0, r + 4, '#33414d') + circ(0, 0, r - 3, '#fbfaf6') +
  times(12, i => { const a = i * Math.PI / 6, l = i % 3 ? 5 : 9; return line(Math.sin(a) * (r - 8), -Math.cos(a) * (r - 8), Math.sin(a) * (r - 8 - l), -Math.cos(a) * (r - 8 - l), '#33414d', i % 3 ? 1.5 : 3) }) +
  line(0, 0, r * .46, r * .19, '#22303c', 4.5) + line(0, 0, -r * .68, 0, '#22303c', 3) + line(0, 0, -r * .3, -r * .62, '#c0392b', 1.5) + circ(0, 0, 4, '#c0392b') +
  path(`M ${-r * .75} ${-r * .2} A ${r * .8} ${r * .8} 0 0 1 ${-r * .15} ${-r * .76}`, 'none', 'stroke="#fff" stroke-width="5" opacity=".8" stroke-linecap="round"')

export const pin = (x: number, y: number, colour = '#c0392b') => ell(x + 4, y + 5, 6, 4, '#2b2014', 'opacity=".2"') + circ(x, y, 6, colour) + circ(x - 2, y - 2, 2, '#fff', 'opacity=".65"')
export const clip = (x: number, y: number, r = 0, s = 1) => g(path('M0 10 V-12 a7 7 0 0 1 14 0 V18 a10 10 0 0 1 -20 0 V-6', 'none', 'stroke="#7d8992" stroke-width="2.6" stroke-linecap="round"'), x, y, s, r)
export const paperNote = (x: number, y: number, w: number, h: number, colour: string, r = 0, lines = 3) => g(rect(3, 4, w, h, '#2b2014', 1, 'opacity=".16"') + rect(0, 0, w, h, colour, 1) + times(lines, i => line(w * .14, h * .3 + i * (h * .55 / lines), w * (i === lines - 1 ? .6 : .84), h * .3 + i * (h * .55 / lines), '#55636f', 2, 'opacity=".55"')) + pin(w / 2, 7), x, y, 1, r)
export const photo = (x: number, y: number, w: number, h: number, r = 0, sky = '#9fc0d6') => g(rect(3, 4, w, h, '#2b2014', 1, 'opacity=".16"') + rect(0, 0, w, h, '#fff') + rect(5, 5, w - 10, h - 18, sky) + circ(w * .36, h * .36, h * .11, '#f1c9a5') + path(`M ${w * .2} ${h - 13} q ${w * .16} ${-h * .42} ${w * .32} 0z`, '#22303c') + circ(w * .68, h * .42, h * .1, '#c98e66') + path(`M ${w * .53} ${h - 13} q ${w * .15} ${-h * .36} ${w * .3} 0z`, '#c0392b') + pin(w / 2, 5, '#245a8c'), x, y, 1, r)

export const corkboard = (w: number, h: number, inner: string) => rect(8, 10, w, h, '#2b2014', 4, 'opacity=".14"') + rect(0, 0, w, h, '#9b7048', 4) + rect(0, 0, w, 4, '#c49a70', 2) + rect(10, 10, w - 20, h - 20, '#c99c6b', 2) + rect(10, 10, w - 20, 6, '#000', 0, 'opacity=".12"') + rect(10, 10, 6, h - 20, '#000', 0, 'opacity=".12"') +
  times(Math.min(150, Math.round(w * h / 420)), i => circ(18 + ((i * 97.3) % (w - 36)), 18 + ((i * 57.7 + i * i * 3.1) % (h - 36)), i % 3 ? 1.3 : 2, i % 2 ? '#a9784a' : '#dcb68a')) + inner

// Window with horizontal blinds, origin top left.
export const blinds = (w: number, h: number) => rect(10, 12, w, h, '#2b2014', 3, 'opacity=".10"') + rect(0, 0, w, h, '#fbfaf6', 3) + grect(10, 10, w - 20, h - 20, [[0, '#bfe0f2'], [1, '#fdf0cf']], 0, 0, 1) +
  poly(`10,${h * .72} ${w * .18},${h * .6} ${w * .3},${h * .6} ${w * .3},${h * .5} ${w * .42},${h * .5} ${w * .42},${h * .68} ${w * .6},${h * .64} ${w * .6},${h * .42} ${w * .72},${h * .42} ${w * .72},${h * .66} ${w - 10},${h * .58} ${w - 10},${h - 10} 10,${h - 10}`, '#9dbfd4', 'opacity=".7"') +
  times(Math.floor((h - 34) / 19), i => rect(8, 20 + i * 19, w - 16, 10, '#f4f1e8') + rect(8, 29 + i * 19, w - 16, 2.5, '#c9c3b3')) +
  line(w * .22, 8, w * .22, h - 10, '#d8d2c2', 3) + line(w * .78, 8, w * .78, h - 10, '#d8d2c2', 3) + line(w - 24, 8, w - 24, h * .68, '#a9a291', 1.5) + circ(w - 24, h * .7, 4, '#a9a291') +
  rect(0, 0, w, 14, '#e9e5da', 3) + rect(-10, h - 4, w + 20, 14, '#fbfaf6', 2) + rect(-10, h + 8, w + 20, 4, '#c9c3b3')

export function banner(x1: number, x2: number, y: number, sag: number, word: string) {
  const letters = word.split('')
  const at = (t: number): [number, number] => [x1 + (x2 - x1) * t, y + sag * 4 * t * (1 - t) + (t > .55 ? (t - .55) * sag * 1.1 : 0)]
  let out = path(`M ${x1} ${y} ${Array.from({ length: 30 }, (_, i) => `L ${at((i + 1) / 30).join(' ')}`).join(' ')}`, 'none', 'stroke="#7b6a55" stroke-width="2"')
  letters.forEach((letter, i) => {
    if (letter === ' ') return
    const [px, py] = at((i + .5) / letters.length), colour = ['#c0392b', '#f6d860', '#245a8c', '#4f7f5c'][i % 4]
    out += g(poly('-14,0 14,0 12,30 0,24 -12,30', '#2b2014', 'opacity=".12" transform="translate(4 5)"') + poly('-14,0 14,0 12,30 0,24 -12,30', colour) + txt(0, 19, letter, 18, colour === '#f6d860' ? '#22303c' : '#fff'), px, py, 1, (i % 3 - 1) * 5 + (i > letters.length * .7 ? 9 : 0))
  })
  return out + pin(x1, y, '#55636f') + pin(x2, at(1)[1], '#55636f')
}
