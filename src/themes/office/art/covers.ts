// Sixteen game vignettes, 240 x 150. The wall and desk run far past the frame, so any box shape shows the whole picture.
import type { GameId } from '../../../games/ids'
import { C, circ, ell, g, grad, line, path, poly, rect, shadow, svg, times, txt } from './base'
import { mug, pin, plant, stapler } from './props'

function scene(wall: string, inner: string, desk: [string, string] | null = ['#c79a6c', '#a87950']) {
  const fade = grad([[0, '#ffffff'], [.45, wall], [1, wall]], 1, 1)
  const wood = desk && grad([[0, desk[0]], [1, desk[1]]], 0, 1)
  return svg('0 0 240 150', fade.def + rect(-600, -300, 1440, 750, wall) + rect(0, 0, 240, 150, fade.url) +
    times(3, i => poly(`0,${8 + i * 24} 170,${86 + i * 24} 170,${96 + i * 24} 0,${18 + i * 24}`, '#fff', 'opacity=".28"')) +
    (wood ? wood.def + rect(-600, 116, 1440, 34, wood.url) + rect(-600, 150, 1440, 400, desk![1]) + rect(-600, 116, 1440, 3, '#e0bd92') + line(20, 130, 90, 130, '#8f6540', 1, 'opacity=".35"') + line(150, 140, 214, 140, '#8f6540', 1, 'opacity=".35"') : '') + inner)
}
const sh = (x: number, y: number, rx: number, ry = 5) => shadow(x, y, rx, ry, .22)
const card = (x: number, y: number, w: number, h: number, r: number, inner: string) => g(rect(-w / 2 + 3, -h / 2 + 4, w, h, '#2b2014', 4, 'opacity=".18"') + rect(-w / 2, -h / 2, w, h, '#fff', 4) + inner, x, y, 1, r)
const back = rect(-18, -25, 36, 50, '#245a8c', 3) + rect(-14, -21, 28, 42, 'none', 2, 'stroke="#9fc0e0" stroke-width="1.5"') + path('M0 -10 L9 0 L0 10 L-9 0z', '#f6d860')
const miniMug = (colour: string) => path('M7 -5 q9 0 8 6 q-1 6 -9 6', 'none', `stroke="${colour}" stroke-width="3"`) + path('M-10 -9 h19 v14 q0 5 -5 5 h-9 q-5 0 -5 -5z', colour) + rect(-10, -9, 5, 14, '#fff', 0, 'opacity=".25"') + path('M-3 -14 q-3 -4 1 -8', 'none', 'stroke="#8b9aa6" stroke-width="2" stroke-linecap="round"')
const chip = (x: number, y: number, colour: string) => ell(x, y + 3, 15, 6, '#1d2b22', 'opacity=".3"') + ell(x, y, 15, 6, colour) + ell(x, y, 15, 6, 'none', 'stroke="#fff" stroke-width="2.5" stroke-dasharray="5 6"') + ell(x, y, 8, 3, '#fff', 'opacity=".28"')
export const alien = (s: number, colour: string) => g(path('M-16 -2 q0 -16 16 -16 q16 0 16 16 v6 l-6 -3 l-4 9 l-6 -7 l-6 7 l-4 -9 l-6 3z', colour) + path('M-10 -15 l-5 -8 M10 -15 l5 -8', 'none', `stroke="${colour}" stroke-width="3" stroke-linecap="round"`) + circ(-6, -5, 4.5, '#fff') + circ(6, -5, 4.5, '#fff') + circ(-5, -4, 2, '#22303c') + circ(7, -4, 2, '#22303c'), 0, 0, s)
const suits = {
  heart: 'M0 14 C-18 2 -14 -12 -6 -10 C-2 -9 0 -5 0 -4 C0 -5 2 -9 6 -10 C14 -12 18 2 0 14z',
  spade: 'M0 -12 C18 0 14 13 6 11 C3 10 1 8 0 7 L4 16 H-4 L0 7 C-1 8 -3 10 -6 11 C-14 13 -18 0 0 -12z',
  diamond: 'M0 -13 L11 2 L0 17 L-11 2z',
  club: 'M0 -12 a7 7 0 0 1 5 12 a7 7 0 1 1 -4 9 L4 17 H-4 L-1 9 a7 7 0 1 1 -4 -9 a7 7 0 0 1 5 -12z',
}
const tile = (x: number, y: number, w: number, fill: string, value: string, ink = '#22303c', size = 18) => sh(x + w / 2, y + w, w * .55, 4) + rect(x, y, w, w, fill, 5) + rect(x, y, w, 4, '#fff', 3, 'opacity=".45"') + rect(x, y + w - 5, w, 5, '#000', 3, 'opacity=".14"') + txt(x + w / 2, y + w / 2 + size * .34, value, size, ink)

const art: Record<GameId, () => string> = {
  memory: () => scene('#d9e6e2', card(52, 62, 42, 58, -8, back) + card(102, 58, 42, 58, 3, miniMug('#c0392b')) + card(152, 63, 42, 58, -2, back) + card(198, 58, 42, 58, 7, miniMug('#c0392b')) +
    card(70, 118, 42, 54, 5, back) + card(122, 120, 42, 54, -3, back) + card(174, 117, 42, 54, 4, back)),
  snake: () => scene('#e3e6da', sh(122, 134, 74, 8) + rect(92, 120, 56, 13, '#b9ae96', 3) + rect(102, 108, 36, 16, '#cbc1ab') +
    rect(50, 14, 140, 100, '#ded5c0', 9) + rect(172, 14, 18, 100, '#000', 8, 'opacity=".08"') + rect(50, 14, 140, 4, '#f3eee0', 2) + rect(62, 24, 116, 78, '#163c36', 4) +
    [[74, 78], [84, 78], [94, 78], [104, 78], [104, 68], [104, 58], [114, 58], [124, 58], [134, 58], [134, 68], [134, 78]].map(([x, y], i) => rect(x, y, 9, 9, i === 10 ? '#c9f08a' : '#7fd36b', 1.5)).join('') + rect(137, 80, 2.5, 2.5, '#163c36') +
    rect(154, 44, 9, 9, '#e85c4a', 4) + line(158, 44, 161, 40, '#7fd36b', 2) + poly('62,24 108,24 70,102 62,102', '#fff', 'opacity=".07"') + circ(170, 108, 2.5, '#5fbf7a') + g(mug('#4f7f5c', false), 210, 134, .62)),
  '2048': () => scene('#efe3cf', tile(24, 86, 42, '#f4ecd8', '2') + tile(72, 86, 42, '#ecd9a6', '4') + tile(75, 42, 36, '#f4ecd8', '2') + tile(120, 70, 58, '#c0392b', '16', '#fff', 24) + tile(184, 62, 48, '#245a8c', '512', '#fff', 19) +
    g(path('M0 0 q14 -16 30 -6', 'none', 'stroke="#8f6540" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="3 5"') + path('M30 -6 l-9 0 M30 -6 l-3 -9', 'none', 'stroke="#8f6540" stroke-width="2.5" stroke-linecap="round"'), 136, 42)),
  reaction: () => scene('#f4e3c4', [[-1, 44, 50], [-1, 30, 74], [1, 196, 50], [1, 210, 74]].map(([d, x, y]) => line(x, y, x + d * 16, y - 7, '#d99a1c', 4)).join('') +
    sh(122, 128, 62, 9) + path('M58 104 h124 v18 q0 8 -10 8 h-104 q-10 0 -10 -8z', '#4a5560') + ell(120, 104, 62, 13, '#66727e') + ell(120, 100, 46, 10, '#2f3942') +
    path('M80 98 v-18 q0 -30 40 -30 q40 0 40 30 v18 q-10 9 -40 9 t-40 -9z', '#c0392b') + path('M148 58 q12 8 12 22 v18 q-4 4 -12 6z', '#000', 'opacity=".18"') + ell(104, 66, 15, 8, '#fff', 'opacity=".45" transform="rotate(-22 104 66)"') +
    poly('126,62 108,86 119,86 112,102 135,76 123,76 132,62', '#f6d860')),
  typing: () => scene('#dbe4ec', rect(78, 8, 84, 70, '#2b2014', 2, 'opacity=".12" transform="translate(4 4)"') + rect(78, 8, 84, 70, '#fff', 2) + [20, 29, 38, 47, 56].map((y, i) => line(88, y, [150, 142, 152, 136, 118][i], y, '#55636f', 2.5, 'opacity=".6"')).join('') + rect(122, 51, 3, 10, '#c0392b') +
    sh(122, 134, 90, 9) + rect(62, 70, 116, 16, '#22303c', 7) + circ(58, 78, 8, '#8d9aa3') + circ(182, 78, 8, '#8d9aa3') + path('M58 84 h124 l20 46 q2 6 -6 6 h-152 q-8 0 -6 -6z', '#2f6da3') + path('M58 84 h124 l3 8 h-130z', '#4b88bd') + poly('160,84 182,84 202,130 174,136', '#000', 'opacity=".13"') +
    times(3, r => times(9 - r % 2, i => circ(70 + i * 12.6 + r % 2 * 6 - r * 2, 100 + r * 11, 4.4, '#f6f4ee') + circ(70 + i * 12.6 + r % 2 * 6 - r * 2, 98.6 + r * 11, 2.6, '#fff'))) +
    line(24, 44, 44, 44, '#245a8c', 3) + line(16, 56, 40, 56, '#245a8c', 3, 'opacity=".6"') + line(28, 68, 46, 68, '#245a8c', 3, 'opacity=".35"')),
  tictactoe: () => scene('#e6e1d6', g(rect(5, 7, 108, 122, '#2b2014', 3, 'opacity=".17"') + rect(0, 0, 108, 122, '#fbf0b4', 3) + rect(0, 0, 108, 15, '#8f6540', 3) + times(7, i => circ(12 + i * 14, 7, 2.5, '#f6f4ee')) +
    line(40, 30, 40, 108, '#22303c', 3) + line(70, 30, 70, 108, '#22303c', 3) + line(14, 56, 96, 56, '#22303c', 3) + line(14, 82, 96, 82, '#22303c', 3) +
    [[25, 43], [55, 69], [85, 95]].map(([x, y]) => line(x - 8, y - 8, x + 8, y + 8, '#c0392b', 4) + line(x + 8, y - 8, x - 8, y + 8, '#c0392b', 4)).join('') + [[85, 43], [25, 95], [55, 43]].map(([x, y]) => circ(x, y, 9, 'none', 'stroke="#245a8c" stroke-width="4"')).join(''), 54, 14, 1, -4) +
    g(sh(0, 8, 48, 4) + rect(-44, -6, 80, 12, '#f2b632', 1) + rect(-44, -2, 80, 4, '#d99a1c') + poly('36,-6 56,0 36,6', '#f1c9a5') + poly('49,-2 56,0 49,2', '#22303c') + rect(-54, -6, 10, 12, '#e98b8b', 2) + rect(-46, -6, 5, 12, '#8d9aa3'), 188, 112, 1, -52)),
  stopwatch: () => scene('#e5dfea', sh(120, 132, 44, 7) + rect(78, 18, 84, 11, '#8f6540', 4) + rect(78, 120, 84, 11, '#8f6540', 4) + rect(78, 18, 84, 4, '#b98a5e', 2) + rect(84, 29, 7, 91, '#a87950') + rect(149, 29, 7, 91, '#7d5838') +
    path('M96 29 h48 q0 30 -20 45 q20 15 20 46 h-48 q0 -31 20 -46 q-20 -15 -20 -45z', '#d8ecf6', 'opacity=".92"') + path('M103 48 h34 q-5 16 -17 24 q-12 -8 -17 -24z', '#e0a93a') + path('M100 120 q4 -26 20 -28 q16 2 20 28z', '#e0a93a') + line(120, 72, 120, 94, '#e0a93a', 2.5) + path('M102 34 q0 18 12 32', 'none', 'stroke="#fff" stroke-width="3.5" stroke-linecap="round" opacity=".85"') +
    g(circ(0, 0, 21, '#33414d') + circ(0, 0, 17, '#fff') + txt(0, 8, '?', 24, '#245a8c'), 197, 54) + g(circ(0, 0, 12, '#c0392b') + rect(-3, -18, 6, 7, '#c0392b', 1) + circ(0, 0, 8.5, '#fff') + line(0, 0, 4, -4, '#22303c', 2), 44, 96)),
  bollywood: () => scene('#e2d6c4', rect(22, 10, 196, 82, '#9b7048', 3) + rect(27, 15, 186, 72, '#c99c6b', 2) +
    ([[36, 22, -4, '#9fc0d6', '#22303c', '#f1c9a5', '#6b4128'], [92, 19, 2, '#e8cf8f', '#4f7f5c', '#c98e66', '#22303c'], [149, 23, 5, '#c8d8c0', '#c0392b', '#f1c9a5', '#d96f2b']] as const).map(([x, y, r, b, shirt, skin, hair]) => g(rect(2, 3, 48, 58, '#2b2014', 1, 'opacity=".2"') + rect(0, 0, 48, 58, '#fff') + rect(4, 4, 40, 42, b) + path('M10 46 q0 -17 14 -17 q14 0 14 17z', shirt) + circ(24, 22, 10, skin) + path('M14 21 q0 -13 11 -12 q11 0 9 12 q-6 -7 -20 0z', hair) + txt(24, 55, '?', 11, '#55636f') + pin(24, 3), x, y, 1, r)).join('') +
    path('M60 44 L116 80 L172 46', 'none', 'stroke="#c0392b" stroke-width="2"') + sh(150, 132, 40, 6) + line(160, 118, 194, 140, '#5c3b25', 11) + circ(142, 103, 28, '#bfe0f2', 'opacity=".55"') + circ(142, 103, 28, 'none', 'stroke="#33414d" stroke-width="7"') + path('M126 95 q5 -12 18 -13', 'none', 'stroke="#fff" stroke-width="4" stroke-linecap="round"') + g(mug('#245a8c', false), 44, 136, .7)),
  hangman: () => scene('#dfe5e2', rect(34, 10, 172, 100, '#aab4ba', 5) + rect(39, 15, 162, 90, '#fdfdfb', 2) + path('M58 94 h40 M68 94 V28 H106 V40', 'none', 'stroke="#22303c" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"') + circ(106, 49, 9, 'none', 'stroke="#22303c" stroke-width="3.5"') + path('M106 58 v18 M106 63 l-9 8 M106 63 l9 8', 'none', 'stroke="#22303c" stroke-width="3.5" stroke-linecap="round"') +
    ['D', '', 'S', 'K'].map((c, i) => line(126 + i * 18, 70, 138 + i * 18, 70, '#245a8c', 3) + (c && txt(132 + i * 18, 65, c, 19, '#245a8c'))).join('') + txt(160, 93, 'A E T', 13, '#c0392b') + line(126, 89, 192, 89, '#c0392b', 2) + rect(56, 108, 128, 6, '#8d9aa3', 2) + rect(80, 103, 26, 6, '#c0392b', 3) + rect(112, 103, 26, 6, '#245a8c', 3) + g(plant(), 216, 136, .55)),
  battleship: () => scene('#d5e3ea', g(rect(5, 7, 164, 112, '#2b2014', 4, 'opacity=".17"') + rect(0, 0, 164, 112, '#8f6540', 4) + rect(7, 10, 150, 96, '#cfe4f2', 2) + times(9, i => line(22 + i * 15, 10, 22 + i * 15, 106, '#8db4d2', 1)) + times(5, i => line(7, 26 + i * 16, 157, 26 + i * 16, '#8db4d2', 1)) + rect(60, -6, 44, 14, '#8d9aa3', 3) +
    [[38, 52, 1], [104, 86, .8]].map(([x, y, s]) => g(poly('-30,0 30,0 18,14 -20,14', '#fff') + poly('-30,0 30,0 27,4 -26,4', '#d5dde2') + poly('-2,-24 -2,0 -20,0', '#fff') + poly('2,-20 16,0 2,0', '#e3e9ed') + poly('-2,-24 9,-21 -2,-17', '#c0392b') + path('M-34 17 q8 -5 17 0 t17 0 t17 0 t17 0', 'none', 'stroke="#245a8c" stroke-width="2"'), x, y, s)).join('') +
    [[122, 34], [137, 34], [52, 89]].map(([x, y], i) => circ(x, y, 6, i < 2 ? '#c0392b' : '#fff', 'stroke="#55636f" stroke-width="1.5"')).join(''), 40, 16, 1, -2) + g(mug('#c0392b', false), 214, 138, .6)),
  bricks: () => scene('#e4e0ec', ['#c0392b', '#245a8c', '#4f7f5c'].map((c, r) => times(6, i => {
    const x = 30 + i * 31, y = 16 + r * 19
    return r === 2 && (i === 2 || i === 3) ? '' : rect(x + 2, y + 3, 27, 14, '#2b2014', 2, 'opacity=".16"') + rect(x, y + 3, 27, 12, '#ecd9a6', 2) + rect(x + 2, y, 11, 5, '#ecd9a6', 1) + rect(x, y + 7, 27, 4, c)
  })).join('') +
    [[135, 77, 3], [129, 86, 4], [122, 94, 5]].map(([x, y, r], i) => circ(x, y, r, '#c0392b', `opacity="${.2 + i * .15}"`)).join('') + circ(114, 101, 8, '#c0392b') + circ(111, 98, 2.5, '#fff', 'opacity=".7"') + sh(104, 132, 48, 5) + g(rect(-48, -7, 96, 14, '#f2d28a', 2) + times(15, i => line(-42 + i * 6, -7, -42 + i * 6, i % 5 ? -3 : 0, '#8f6540', 1.2)) + rect(-48, 3, 96, 4, '#d9b264'), 104, 120)),
  aliens: () => scene('#cfdbe8', ([[50, 30, '#4f7f5c', 1], [104, 26, '#7a5fa8', 1.1], [160, 30, '#4f7f5c', 1], [78, 66, '#c0392b', .85], [134, 64, '#c0392b', .85]] as const).map(([x, y, c, s]) => g(alien(s, c), x, y)).join('') + rect(118, 84, 4, 14, '#d99a1c', 2) + rect(118, 72, 4, 7, '#d99a1c', 2, 'opacity=".5"') + g(stapler(), 120, 132) + g(mug('#245a8c', false), 208, 138, .55) + g(plant(), 28, 138, .45)),
  maze: () => scene('#e9e2d2', rect(12, 10, 216, 130, '#d7cdb8', 6) + rect(18, 16, 204, 118, '#a9bccb', 3) +
    [[36, 32, 48, 10], [36, 32, 10, 40], [104, 16, 10, 40], [134, 32, 66, 10], [190, 32, 10, 42], [68, 62, 68, 10], [100, 62, 10, 34], [158, 62, 10, 46], [18, 92, 56, 10], [134, 94, 46, 10], [68, 112, 10, 22], [100, 118, 48, 10], [190, 100, 10, 34]].map(([x, y, w, h]) => rect(x + 3, y + 4, w, h, '#2b2014', 2, 'opacity=".18"') + rect(x, y, w, h, '#5f7486', 2) + rect(x, y, w, 3, '#8ba0b1', 1)).join('') +
    [[58, 86], [74, 86], [90, 86], [56, 52], [72, 52], [88, 52]].map(([x, y]) => circ(x, y, 2.5, '#fff')).join('') + g(circ(0, 0, 12, '#f1b77a') + circ(0, 0, 12, 'none', 'stroke="#c9844a" stroke-width="2"') + path('M-9 -2 q3 -10 12 -8 q9 3 7 10 q-4 5 -8 1 q-5 3 -11 -3z', '#e8719a') + circ(0, 0, 4, '#a9bccb') + rect(-5, -6, 3, 1.5, '#fff') + rect(3, 2, 3, 1.5, '#f6d860'), 38, 86) + g(alien(.8, '#c0392b'), 148, 82) + g(alien(.8, '#4f7f5c'), 124, 50), null),
  fourrow: () => scene('#dfe7ee', sh(120, 134, 88, 9) + rect(40, 128, 28, 9, '#1b466e', 3) + rect(172, 128, 28, 9, '#1b466e', 3) + rect(48, 22, 144, 108, '#2f6da3', 8) + rect(48, 22, 144, 5, '#5c95c4', 3) + rect(172, 22, 20, 108, '#000', 6, 'opacity=".12"') +
    ['.......', '..R....', '.YRY...', 'RYYRY.R'].map((row, r) => [...row].map((v, c) => circ(62 + c * 19.3, 40 + r * 24, 8.4, v === 'R' ? '#d0453a' : v === 'Y' ? '#f6d860' : '#dfe7ee') + (v !== '.' ? circ(62 + c * 19.3, 40 + r * 24, 4.8, 'none', 'stroke="#fff" stroke-width="1.5" opacity=".35"') : '')).join('')).join('') +
    g(circ(0, 0, 10, '#d0453a') + circ(0, 0, 6, 'none', 'stroke="#fff" stroke-width="1.5" opacity=".4"'), 158, 12) + chip(216, 132, '#d99a1c') + chip(24, 134, '#c0392b')),
  dots: () => scene('#eadfce', g(rect(5, 7, 150, 118, '#2b2014', 3, 'opacity=".17"') + rect(0, 0, 150, 118, '#fdfcf6', 3) +
    ([[0, 0, '#a8c8e4'], [1, 0, '#a8c8e4'], [1, 1, '#f0b7af'], [2, 2, '#f0b7af']] as const).map(([c, r, fill]) => rect(24 + c * 34, 14 + r * 30, 34, 30, fill)).join('') +
    ([['h', 0, 0], ['h', 1, 0], ['h', 0, 1], ['h', 1, 1], ['v', 0, 0], ['v', 1, 0], ['v', 2, 0], ['h', 1, 2], ['v', 1, 1], ['v', 2, 1], ['h', 2, 2], ['h', 2, 3], ['v', 2, 2], ['v', 3, 2], ['h', 0, 3]] as const).map(([d, c, r]) => line(24 + c * 34, 14 + r * 30, 24 + c * 34 + (d === 'h' ? 34 : 0), 14 + r * 30 + (d === 'v' ? 30 : 0), '#22303c', 3.5)).join('') +
    times(4, c => times(4, r => circ(24 + c * 34, 14 + r * 30, 4.5, '#22303c'))) + pin(75, 5), 38, 12, 1, 2) + g(rect(-4, -40, 8, 62, '#245a8c', 3) + poly('-4,22 4,22 0,32', '#f1c9a5') + rect(-4, -48, 8, 9, '#1b466e', 2), 212, 100, 1, 34)),
  poker: () => scene('#d8e2d6', ([['A', C.red, -24, 'heart', 70, 70], ['K', C.text, -8, 'spade', 100, 62], ['Q', C.red, 8, 'diamond', 132, 62], ['J', C.text, 24, 'club', 162, 70]] as const).map(([v, c, r, suit, x, y]) => card(x, y, 46, 68, r, txt(-12, -15, v, 19, c) + g(path(suits[suit], c), 4, 6))).join('') + chip(44, 130, '#c0392b') + chip(44, 123, '#c0392b') + chip(44, 116, '#245a8c') + chip(196, 132, '#22303c') + chip(196, 125, '#22303c') + chip(122, 134, '#d99a1c'), ['#4f7f5c', '#3b6347']),
}
export const cover = (game: GameId) => art[game]()

// The featured picture: cubicles at dusk under paper invaders. The sky and the desk run past the frame.
export function invaders() {
  const W = 640
  const invader = (x: number, y: number, s: number, c: string, r: number) => g(shadow(0, 42, 16, 4, .14) + path('M-22 -2 q0 -24 22 -24 q22 0 22 24 v10 l-8 -4 l-5 12 l-9 -9 l-9 9 l-5 -12 l-8 4z', c) + path('M-13 -22 l-7 -11 M13 -22 l7 -11', 'none', `stroke="${c}" stroke-width="4" stroke-linecap="round"`) + circ(-20, -33, 3.5, c) + circ(20, -33, 3.5, c) + path('M8 -25 q14 6 14 23 v10 l-8 -4z', '#000', 'opacity=".14"') + circ(-8, -7, 6.5, '#fff') + circ(8, -7, 6.5, '#fff') + circ(-7, -6, 3, '#22303c') + circ(9, -6, 3, '#22303c'), x, y, s, r)
  const sky = grad([[0, '#24466b'], [.7, '#4f7ea6'], [1, '#f0c48a']], 0, 1)
  return svg(`0 0 ${W} 212`, sky.def + rect(-700, -300, 2040, 300, '#24466b') + rect(-700, 0, 2040, 212, sky.url) +
    times(50, i => circ((i * 131) % W, (i * 67) % 100 + 6, i % 7 ? 1 : 1.8, '#fff', 'opacity=".7"')) +
    circ(560, 42, 20, '#fdf3d0') + circ(551, 37, 18, '#2d527a') +
    [[-260, 60, 100], [-196, 46, 70], [-140, 70, 120], [-62, 44, 84], [0, 54, 90], [52, 44, 130], [94, 70, 74], [162, 40, 108], [436, 60, 96], [494, 46, 140], [538, 56, 80], [592, 50, 118], [646, 64, 86], [716, 46, 124], [770, 70, 92], [846, 50, 70]].map(([x, w, h]) => rect(x, 164 - h, w, h, '#1f3b59') + times(Math.floor(h / 22) * 2, i => rect(x + 9 + (i % 2) * (w - 28), 172 - h + Math.floor(i / 2) * 20, 10, 9, (i * 7 + x) % 3 ? '#f6d860' : '#3c5d7e', 1))).join('') +
    times(5, i => invader(150 + i * 84, 34 + (i % 2) * 6, .8, '#8fcf8a', i % 2 ? 4 : -4)) + times(4, i => invader(192 + i * 84, 80 - (i % 2) * 4, .76, i % 2 ? '#e8796c' : '#b59be0', i % 2 ? -4 : 4)) +
    rect(318, 128, 6, 20, '#f6d860', 3, 'opacity=".95"') + rect(318, 152, 6, 20, '#f6d860', 3, 'opacity=".4"') + g(path('M0 -14 L4 -4 L14 -6 L7 2 L12 12 L1 7 L-8 13 L-6 2 L-14 -3 L-4 -4z', '#f6d860') + circ(0, 0, 4, '#fff'), 237, 116, .9) +
    rect(-700, 158, 2040, 54, '#8f6540') + rect(-700, 212, 2040, 300, '#8f6540') + rect(-700, 158, 2040, 5, '#d4ab7d') + [[-150, 120], [24, 150], [466, 150], [680, 130]].map(([x, w]) => rect(x, 142, w, 54, '#5f7486', 4) + rect(x, 142, w, 6, '#a9bccb', 3) + g(rect(3, 4, 34, 36, '#2b2014', 1, 'opacity=".16"') + rect(0, 0, 34, 36, '#fff', 1) + line(5, 16, 28, 16, '#55636f', 2) + line(5, 24, 22, 24, '#55636f', 2) + pin(17, 7), x + 20, 156, 1, -4) + g(rect(0, 0, 36, 30, '#f6d860', 1) + pin(18, 7), x + 70, 160, 1, 3)).join('') +
    g(stapler(), 320, 190, 1.2) + g(mug('#c0392b'), 214, 194, .7) + g(plant(), 438, 196, .55))
}
export const featuredArt = invaders()
