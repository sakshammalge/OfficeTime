import type { GameId } from '../../../games/ids'
import { C, E, G, O, P, R, bolt, halftone, jag, rays, rng, star, svg, text } from './base'
import { building } from './scenery'

const I = C.ink

const bg = (c: string, ray: string, cx = 120, cy = 90, dot = I) =>
  R(-600, -300, 1440, 780, c) + rays(cx, cy, 760, 22, ray, .55, .45, .1) + halftone(-120, 80, 270, 180, dot, 12, 4.2, 0, 1, .3)
const card = (x: number, y: number, turn: number, body: string, w = 46, h = 64) =>
  G(`translate(${x} ${y}) rotate(${turn})`, R(-w / 2 + 5, -h / 2 + 5, w, h, I, 0, I, 4) + R(-w / 2, -h / 2, w, h, C.paper, 4, I, 4) + body)
const mazeWalls = 'M16 24H100V60H56V100H16ZM128 24H224V66H190M128 24V76H160M16 132H76V168M56 100H104V140M132 108H190V140H132ZM224 100V168H160M104 168H132'
const snakeBody = 'M-10 150C30 150 40 100 80 104S118 154 154 140S170 90 150 74S132 40 160 36'

function aliens() {
  let out = R(-600, -300, 1600, 980, '#1b1f5e') + rays(200, 70, 900, 26, '#2c3390', .9, .45, .05) + halftone(0, 200, 240, 180, '#000', 13, 4.5, 0, 1, .35)
  const g = rng(5)
  for (let i = 0; i < 40; i++) out += O(g() * 400, g() * 260, 1 + g() * 2, C.paper)
  out += O(346, 62, 38, C.orange, 5) + P('M322 34a38 38 0 0 1 46 60a46 46 0 0 1 -46 -60Z', '#b9482a') + E(346, 62, 62, 12, 'none', 5)
  const ufo = (x: number, y: number, s: number, c: string, turn = 0) => G(`translate(${x} ${y}) rotate(${turn}) scale(${s})`,
    P('M-26 -8C-24 -46 24 -46 26 -8Z', '#9ff0d0', 5) + E(0, -18, 9, 11, C.green, 3) + O(-4, -20, 3, I) + O(5, -20, 3, I) + E(0, 2, 54, 17, c, 6) +
    P('M-52 5C-30 22 30 22 52 5Q0 16 -52 5Z', I, 0, I, 'opacity=".35"') + [-34, -12, 12, 34].map(a => O(a, 3, 4.5, C.yellow, 2)).join(''))
  out += P('M170 122L96 330H304L230 122Z', '#9ff0d0', 0, I, 'opacity=".2"') + ufo(200, 108, 1.9, C.red) + ufo(72, 66, .85, C.cobalt, -10) + ufo(322, 160, .8, '#9457c9', 12) + ufo(70, 188, .6, '#9457c9', -6)
  for (let x = -150, i = 0; x < 550; i++) {
    const bw = 34 + g() * 30, bh = 30 + g() * 50
    out += building(x, 350 - bh, bw, bh + 260, { f: '#0d1233', win: '#1b2257', cw: 6, ch: 8, gx: 7, gy: 9, seed: i + 4 })
    x += bw + 3
  }
  out += P('M164 196V162M236 196V162', 'none', 9) + P('M164 196V164M236 196V164', 'none', 4, C.yellow)
  out += G('translate(200 222)', P('M-14 34L0 72L14 34Z', C.gold, 4) + P('M0 -54C16 -30 18 -10 18 6L70 36V48L18 36L14 42H-14L-18 36L-70 48V36L-18 6C-18 -10 -16 -30 0 -54Z', C.red, 6) +
    P('M0 -54C16 -30 18 -10 18 6L70 36V48L18 36L14 42H0Z', C.red2) + E(0, -14, 9, 17, '#9fd0ff', 4) + P('M-58 36L-18 16M58 36L18 16', 'none', 5, C.paper))
  return out + jag(110, 226, 28, 26, 10, C.yellow, 4, 9, .6) + jag(110, 226, 13, 12, 8, C.paper, 0, 2, .6)
}

function poker() {
  let out = R(-600, -300, 1600, 900, '#146c5a') + rays(250, 100, 800, 20, '#1d8a72', .7, .45) + halftone(230, 40, 200, 180, I, 13, 4.5, 1, 1, .3)
  const suits = {
    s: P('M0 -16C8 -6 18 -2 15 8C13 15 5 14 2 9L5 17H-5L-2 9C-5 14 -13 15 -15 8C-18 -2 -8 -6 0 -16Z', I),
    h: P('M0 15C-28 -4 -12 -22 0 -8C12 -22 28 -4 0 15Z', C.red),
  }
  const hand: [number, number, number, keyof typeof suits][] = [[110, 110, -24, 'h'], [160, 90, -6, 's'], [214, 92, 12, 'h'], [264, 116, 30, 's']]
  for (const [x, y, turn, suit] of hand) out += card(x, y, turn, suits[suit] + text(-19, -24, 20, suit === 'h' ? C.red : I, 'A'), 60, 90)
  const chip = (x: number, y: number, c: string) => E(x, y + 5, 27, 10, I) + E(x, y, 27, 10, c, 4) + P(`M${x - 22} ${y}h10M${x + 12} ${y}h10`, 'none', 4, C.paper)
  for (let i = 0; i < 4; i++) out += chip(324, 168 - i * 11, i % 2 ? C.red : C.cobalt)
  for (let i = 0; i < 2; i++) out += chip(68, 170 - i * 11, C.yellow)
  return out
}

const scenes: Record<GameId, () => string> = {
  memory: () => bg(C.cobalt, '#5a8bff') + card(56, 100, -14, R(-15, -24, 30, 48, C.red, 3) + star(0, 0, 11, C.yellow, 2), 48, 70) + card(184, 100, 14, R(-15, -24, 30, 48, C.red, 3) + star(0, 0, 11, C.yellow, 2), 48, 70) +
    card(99, 86, -6, bolt(0, 0, 24, C.yellow, 4), 56, 80) + card(144, 92, 8, bolt(0, 0, 24, C.yellow, 4), 56, 80) + star(122, 30, 13, C.yellow, 3, .4, 4) + star(34, 42, 8, C.paper, 3, .4, 4) + star(210, 144, 9, C.paper, 3, .4, 4),
  snake: () => bg(C.red, '#ff6b5c', 180, 60) + P(snakeBody, 'none', 34) + P(snakeBody, 'none', 24, C.green) + P(snakeBody, 'none', 8, '#c9f27a', 'stroke-dasharray="3 18"') +
    E(166, 42, 27, 22, C.green, 5) + O(160, 32, 8, C.paper, 3) + O(178, 34, 8, C.paper, 3) + O(162, 33, 3.5, I) + O(180, 35, 3.5, I) + P('M188 52l20 8m-8 -3l2 9', 'none', 4, C.yellow) +
    G('translate(214 92)', P('M0 -12C16 -24 30 -6 22 12C16 28 6 26 0 22C-6 26 -16 28 -22 12C-30 -6 -16 -24 0 -12Z', C.yellow, 5) + P('M0 -12Q0 -26 10 -30', 'none', 4)),
  '2048': () => bg(C.gold, '#ffc44d', 120, 100, C.red2) +
    G('translate(40 134) rotate(-12)', R(-28, -28, 60, 60, I, 0, I, 4) + R(-32, -32, 60, 60, C.paper, 5, I, 4) + text(-2, 11, 34, I, '128')) +
    G('translate(202 132) rotate(11)', R(-28, -28, 60, 60, I, 0, I, 4) + R(-32, -32, 60, 60, C.cobalt, 5, I, 4) + text(-2, 11, 34, C.paper, '256')) +
    jag(120, 84, 86, 60, 14, C.paper, 5, 5) + G('translate(120 86) rotate(-6)', R(-41, -39, 90, 90, I, 0, I, 5) + R(-46, -44, 90, 90, C.red, 6, I, 5) + text(-2, 17, 48, C.paper, '512')) +
    P('M22 56l28 10M20 84h30M218 54l-28 12M222 82h-30', 'none', 6),
  reaction: () => bg(C.navy, '#274479', 128, 90, C.cobalt) + O(120, 90, 66, C.cobalt, 0, I, 'opacity=".35"') + bolt(128, 90, 70, C.yellow, 6) +
    P('M118 60L98 90', 'none', 7, C.paper) + P('M14 62h56M28 90h52M10 118h50', 'none', 7, C.paper) + P('M186 52l24 -14M192 92h30M184 128l26 14', 'none', 6, C.red),
  typing: () => bg('#7a3fb0', '#9457c9', 120, 40) +
    G('translate(120 118) rotate(-4)', P('M-92 -30H92L108 36H-108Z', I) + P('M-92 -38H92L106 28H-106Z', C.paper, 5) +
      [0, 1, 2].map(r => Array.from({ length: 9 - r }, (_, i) => R(-80 + i * 18 + r * 9, -30 + r * 18, 14, 13, r === 1 && i === 3 ? C.red : C.navy2, 2.5, I, 2)).join('')).join('') + R(-44, 24, 88, 3, I)) +
    G('translate(80 52) rotate(-12)', R(-22, -22, 44, 44, C.yellow, 5, I, 4) + text(-1, 11, 32, I, 'A')) + G('translate(134 40) rotate(9)', R(-19, -19, 38, 38, C.cobalt, 5, I, 4) + text(-1, 10, 27, C.paper, 'Z')) +
    G('translate(182 62) rotate(18)', R(-15, -15, 30, 30, C.paper, 4, I, 3) + text(-1, 8, 21, I, 'K')) + P('M36 40h26M28 58h24M190 30h22', 'none', 5, C.paper),
  tictactoe: () => bg('#1f9d8a', '#33b8a3') + G('translate(120 90) rotate(-7)', R(-64, -60, 136, 132, I, 0, I, 4) + R(-70, -66, 136, 132, C.paper, 5, I, 4) + P('M-26 -58V56M22 -58V56M-62 -22H58M-62 20H58', 'none', 6) +
    [[-48, -43], [-2, -1], [44, 41]].map(([x, y]) => P(`M${x - 12} ${y - 12}l24 24M${x + 12} ${y - 12}l-24 24`, 'none', 9, C.red)).join('') +
    [[44, -43], [-2, -43], [-48, 41]].map(([x, y]) => O(x, y, 13, 'none', 7, C.cobalt)).join('') + P('M-66 -60L62 58', 'none', 13) + P('M-66 -60L62 58', 'none', 6, C.yellow)),
  stopwatch: () => bg(C.orange, '#ff9448', 120, 90, C.red2) + R(108, 14, 24, 18, C.navy2, 5) + P('M168 36l14 -12', 'none', 10) + O(124, 96, 68, I) + O(120, 92, 68, C.cobalt, 6) + O(120, 92, 52, C.paper, 5) +
    Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return P(`M${120 + 42 * Math.cos(a)} ${92 + 42 * Math.sin(a)}L${120 + 48 * Math.cos(a)} ${92 + 48 * Math.sin(a)}`, 'none', i % 3 ? 2.5 : 5) }).join('') +
    P('M120 92V52A40 40 0 0 1 155 112Z', C.yellow) + P('M120 92L150 109', 'none', 7, C.red) + P('M120 92V60', 'none', 7) + O(120, 92, 8, I) +
    G('translate(204 58) rotate(12)', text(0, 0, 44, C.paper, '?')) + G('translate(34 76) rotate(-12)', text(0, 0, 36, C.paper, '?')),
  bollywood: () => bg('#2b2f6e', '#3b4190', 120, 60, '#000') + P('M70 -20L40 200H200L170 -20Z', '#ffe58a', 0, I, 'opacity=".28"') +
    [[48, 104], [194, 104]].map(([x, y]) => G(`translate(${x} ${y}) scale(.82)`, P('M-40 90C-40 34 -22 20 0 20S40 34 40 90Z', I) + O(0, -4, 24, I))).join('') +
    G('translate(118 92)', P('M-50 90C-48 32 -28 22 -14 18H14C28 22 48 32 50 90Z', I) + E(0, -8, 25, 30, I) + P('M-48 -26Q0 -40 48 -26L44 -18H-44Z', I) + P('M-26 -26L-20 -58Q0 -66 20 -58L26 -26Z', I) + P('M-24 -34H24', 'none', 7, C.red) + P('M-14 -4h9M6 -4h9', 'none', 5, C.yellow)) +
    G('translate(162 100) rotate(-38)', R(-8, 28, 16, 52, C.red, 5, I, 5) + O(0, 0, 34, '#9fd0ff', 0, I, 'opacity=".42"') + O(0, 0, 34, 'none', 9) + O(0, 0, 34, 'none', 3, C.yellow) + P('M-20 -8Q-14 -22 0 -24', 'none', 5, C.paper)) +
    G('translate(46 46) rotate(-10)', text(0, 0, 48, C.yellow, '?')),
  hangman: () => bg('#d9485b', '#ee6a70', 150, 50) + P('M22 166H112M44 166V30H138M44 58L72 30', 'none', 16) + P('M22 166H112M44 166V30H138M44 58L72 30', 'none', 7, C.paper2) + P('M134 34V54', 'none', 5) +
    G('translate(134 76)', O(0, 0, 20, C.paper, 5) + P('M-20 -5Q0 -12 20 -5L18 4H-18Z', I) + O(-8, -1, 3, C.paper) + O(8, -1, 3, C.paper) + P('M-7 11q7 -5 14 0', 'none', 3) + P('M0 20V60M0 30L-22 48M0 30L22 46M0 60L-18 86M0 60L18 86', 'none', 9) + P('M0 26C16 40 28 58 46 56C38 46 40 36 32 28Z', C.yellow, 4)) +
    ['H', 'E', '_', 'O'].map((letter, i) => G(`translate(${136 + i * 26} 150)`, R(-11, -17, 22, 32, C.paper, 4, I, 2) + (letter !== '_' ? text(-1, 9, 26, I, letter) : P('M-6 8h12', 'none', 4)))).join(''),
  battleship: () => R(-600, -300, 1440, 420, '#ffb457') + rays(176, 86, 700, 18, C.yellow, .6, .4) + O(176, 80, 26, C.paper, 4) +
    P('M-600 108H-200Q-150 98 -100 108T0 108T100 108T200 108T300 108T440 108H840V600H-600Z', C.cobalt, 5) +
    G('translate(112 112)', P('M-86 -8H90L70 30H-62Z', '#5d6b94', 6) + P('M-72 14H78L70 30H-62Z', C.red) + P('M-86 -8H90L70 30H-62Z', 'none', 6) + R(-42, -34, 66, 26, '#8b98bd', 5) + R(-24, -58, 34, 24, '#8b98bd', 5) + P('M-7 -58V-84', 'none', 5) + P('M-7 -84L22 -76L-7 -68Z', C.red, 4) + R(-18, -50, 9, 9, C.yellow, 2) + R(-2, -50, 9, 9, C.yellow, 2) + R(32, -24, 24, 16, '#8b98bd', 5) + P('M54 -18L86 -34', 'none', 8) + [-52, -24, 4, 32].map(x => O(x, 4, 4.5, C.paper, 2.5)).join('')) +
    P('M-20 146Q10 134 40 146T100 146T160 146T220 146T280 146', 'none', 5, C.paper) + P('M20 168Q50 156 80 168T140 168T200 168', 'none', 5, '#8fb2ff') + jag(212, 46, 22, 20, 9, C.red, 4, 8, .6) + O(212, 46, 8, C.yellow),
  bricks: () => bg(C.cobalt, '#5a8bff', 150, 130) + [0, 1, 2].map(r => [0, 1, 2, 3, 4].map(c => {
    if ((r === 2 && (c === 2 || c === 3)) || (r === 1 && c === 3)) return ''
    const x = 12 + c * 44 + (r % 2) * 6, y = 12 + r * 29
    return R(x, y, 40, 25, [C.red, C.orange, C.yellow][r], 4) + R(x + 7, y + 7, 8, 10, I) + R(x + 24, y + 7, 8, 10, I)
  }).join('')).join('') +
    G('translate(166 72) rotate(34)', R(-18, -11, 34, 22, C.orange, 4) + R(-10, -5, 7, 9, I)) + G('translate(196 100) rotate(-28)', R(-11, -8, 20, 15, C.yellow, 4)) + P('M76 140Q110 112 144 88', 'none', 15, C.paper, 'opacity=".55"') + P('M96 125Q120 108 144 88', 'none', 8, C.yellow) + O(148, 86, 13, C.paper, 5) +
    R(40, 142, 82, 17, C.yellow, 5, I, 8) + R(52, 142, 14, 17, C.red, 3) + R(96, 142, 14, 17, C.red, 3),
  aliens,
  maze: () => R(-600, -300, 1440, 780, '#0f1c3d') + P(mazeWalls, 'none', 15, C.cobalt) + P(mazeWalls, 'none', 5, '#8fb2ff') +
    [[118, 44], [118, 66], [118, 92], [140, 92], [164, 92], [188, 92], [210, 92], [36, 116], [210, 44]].map(([x, y]) => O(x, y, 4.5, C.yellow)).join('') +
    G('translate(62 84)',
      P('M2 -10C-14 -16 -28 -2 -48 -12C-44 4 -52 12 -54 20C-36 14 -22 26 -4 12Z', C.red, 4) +
      P('M2 8L-10 22L-26 22M8 8L18 22L14 38', 'none', 13) + P('M2 8L-10 22L-26 22M8 8L18 22L14 38', 'none', 6, C.green) +
      P('M-6 -10Q10 -18 18 -6L12 14L-4 10Z', C.green, 4) + P('M10 -4L24 6L34 -4', 'none', 12) + P('M10 -4L24 6L34 -4', 'none', 5, C.green) +
      O(12, -24, 13, '#c98b62', 4) + P('M-1 -26C-2 -44 28 -42 25 -26Q14 -34 -1 -26Z', '#2a1a2e', 3) + P('M0 -28H25L24 -20H2Z', I) + O(10, -24, 2.5, C.paper) + O(19, -24, 2.5, C.paper)) +
    G('translate(184 92)',
      P('M-6 -34L-52 -46V-14Z', C.yellow, 0, I, 'opacity=".35"') + R(-5, -42, 10, 10, C.yellow, 4, I, 3) +
      R(-18, -32, 36, 26, '#aab6d6', 5, I, 8) + O(-4, -19, 8, I) + O(-5, -19, 4, C.yellow) +
      R(-24, -4, 48, 24, '#6f7da6', 5, I, 4) + P('M-14 6H14', 'none', 4) + P('M-24 0L-36 10M24 0L36 10', 'none', 7) +
      O(-14, 27, 10, I) + O(14, 27, 10, I) + O(-14, 27, 3.5, '#aab6d6') + O(14, 27, 3.5, '#aab6d6')),
  fourrow: () => bg(C.yellow, '#ffe27a', 120, 90, C.red) + G('translate(120 100) rotate(-5)', R(-78, -54, 166, 124, I, 0, I, 6) + R(-84, -60, 166, 124, C.cobalt, 6, I, 6) +
    ['.....', '..y..', '.ry r', 'yrrry'].map((row, r) => [...row].map((v, c) =>
      O(-65 + c * 32, -42 + r * 29, 11.5, v === 'r' ? C.red : v === 'y' ? C.yellow : I, 3) + (v === 'r' ? star(-65 + c * 32, -42 + r * 29, 6, C.paper) : v === 'y' ? bolt(-65 + c * 32, -42 + r * 29, 7, I, 0) : '')).join('')).join('')) +
    G('translate(150 26)', O(0, 0, 17, C.red, 5) + star(0, 0, 9, C.paper)) + P('M130 8v24M170 6v26', 'none', 4),
  dots: () => bg('#1f9d8a', '#33b8a3', 60, 40) + G('translate(120 92) rotate(6)', R(-68, -66, 142, 142, I, 0, I, 4) + R(-74, -72, 142, 142, C.paper, 5, I, 4) +
    R(-55, -53, 35, 35, C.red) + R(-20, -53, 35, 35, C.cobalt) + R(-55, -18, 35, 35, C.red) + star(-37, -35, 10, C.paper, 2.5) + bolt(-2, -35, 11, C.yellow, 2.5) + star(-37, 0, 10, C.paper, 2.5) +
    P('M-55 -53H50M-55 -53V17M-20 -53V17M15 -53V-18M-55 -18H15M-55 17H15M15 17H50M50 17V52M-20 52H15', 'none', 6) +
    [0, 1, 2, 3].map(r => [0, 1, 2, 3].map(c => O(-55 + c * 35, -53 + r * 35, 6, I)).join('')).join('')) + P('M186 146L222 118', 'none', 12) + P('M186 146L222 118', 'none', 5, C.yellow),
  poker,
}

const boxes: Partial<Record<GameId, string>> = { aliens: '0 0 400 370', poker: '0 20 374 180' }
const drawn = new Map<GameId, string>()
// Each drawing is centred in its box and its background runs on past the edges, so no size cuts it.
export function cover(game: GameId) {
  let art = drawn.get(game)
  if (!art) drawn.set(game, art = svg(240, 180, scenes[game](), { vb: boxes[game] ?? '0 6 240 168', fit: 'xMidYMid meet', open: true }))
  return art
}
export const skyline = () => svg(400, 440, aliens(), { vb: '0 -70 400 440', fit: 'xMidYMax slice' })
export const skylineWide = () => svg(400, 190, aliens(), { vb: '0 40 400 190', fit: 'xMidYMin meet', open: true })
