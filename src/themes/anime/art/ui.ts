// Small drawings shared by the interface: moons, discs, faces, the three ways to play and the featured painting.
import * as A from './paint'

const { rect, circ, path, line, lg, rg } = A

export const crescent = (c = '#ffd58a') => `<svg viewBox="0 0 16 16"><path d="M10.5 1.2 A7.2 7.2 0 1 0 14.8 11 A6 6 0 0 1 10.5 1.2Z" fill="${c}"/></svg>`
export const brush = (c = '#ff9dc6') => `<svg viewBox="0 0 200 14" preserveAspectRatio="none"><path d="M3 9 C30 3 74 2 120 4 C150 5 176 3 197 1 C192 5 186 6 172 8 C190 8 184 9 160 10 C120 9 62 9 30 12 C18 13 6 13 3 9Z" fill="${c}"/><path d="M24 12.5 C60 11 100 12 132 11" stroke="${c}" stroke-width="1" fill="none" opacity=".6"/></svg>`
export const cord = `<svg viewBox="0 0 30 32">${line('M15 24 C2 18 6 2 15 3 C24 2 28 18 15 24', '#f0644b', 2.4)}${circ(15, 25, 3.6, '#4a2a22')}${circ(15, 25, 2.6, '#c23f3c')}</svg>`
export const petalsField = A.petals([[60, 40, 1.4, 40], [180, 220, 1.1, -30], [900, 80, 1.3, 70], [960, 300, 1, -60], [110, 460, .9, 10], [860, 420, 1.1, 30], [300, 560, 1.4, -20], [720, 560, 1.2, 50], [500, 30, .8, 120]])

// Six players: blossom, moon, star, leaf, crystal and fan, so colour is never the only difference.
const DISCS: [light: string, mid: string, dark: string, rim: string][] = [
  ['#ffd0e4', '#ff9dc6', '#e56a9f', '#c94f86'], ['#fff3cf', '#ffd58a', '#e8a94e', '#c4852f'], ['#d7e0ff', '#9fb4ff', '#6f86dd', '#5266bd'],
  ['#d5f8ea', '#8fe0c0', '#55b896', '#35906f'], ['#ecdcff', '#c9a0ff', '#9d6fdd', '#7a4fbb'], ['#ffd6c2', '#ffa27a', '#e8704a', '#bd5030'],
]
const star = 'M50 27 56.5 41 72 43 60.500 53.500 63.500 69 50 61 36.500 69 39.500 53.500 28 43 43.500 41Z'
const marks = [
  A.flower(50, 50, 1.75, 0, '#ffe3ee'),
  path('M58 26 A26 26 0 1 0 74 62 A21 21 0 0 1 58 26Z', '#fff2cc') + circ(66, 40, 4, '#e0a04c', 'opacity=".6"'),
  path(star, '#f4f6ff', 'stroke="#f4f6ff" stroke-width="5" stroke-linejoin="round"'),
  path('M29 71 C26 42 45 27 72 28 C74 55 57 73 29 71Z', '#eefff8') + line('M29 71 C40 59 51 50 62 40', '#35906f', 3.5),
  path('M50 22 69 50 50 78 31 50Z', '#f7efff', 'stroke="#f7efff" stroke-width="4" stroke-linejoin="round"') + line('M31 50 H69 M50 22 V78', '#9d6fdd', 2.2),
  path('M50 70 L22 46 A36 36 0 0 1 78 46Z', '#fff1e8', 'stroke="#fff1e8" stroke-width="4" stroke-linejoin="round"') + line('M50 70 36 34 M50 70 V29 M50 70 64 34', '#e8704a', 2.6) + circ(50, 72, 6, '#fff1e8'),
]
export function disc(player: number, mark = true) {
  const p = player % 6, [light, mid, dark, rim] = DISCS[p]
  const [g, gd] = rg([[0, light], [.6, mid], [1, dark]], 58, 38, 70)
  return `<defs>${gd}</defs>` + circ(50, 50, 48, g) + circ(50, 50, 37, 'none', `stroke="${rim}" stroke-width="2.5" opacity=".55"`) + (mark ? marks[p] : '') + path('M22 34 Q34 14 56 13', 'none', 'stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".6"')
}

// Original portraits for the seats, 64 by 64.
const faces = [
  { bg: '#5a3f8c', hair: '#2a1636', top: '#ff9dc6', skin: '#e9b48e', cut: 'long' }, { bg: '#2f6a72', hair: '#1c2244', top: '#ffd58a', skin: '#c98d68', cut: 'glasses' },
  { bg: '#8a4a6c', hair: '#8a4530', top: '#b9a4ff', skin: '#ffd9bf', cut: 'bob' }, { bg: '#3f4c96', hair: '#14102a', top: '#8fe0c0', skin: '#a9704e', cut: 'short' },
  { bg: '#7a5a2e', hair: '#d9a35a', top: '#9fb4ff', skin: '#f4c9a8', cut: 'long' }, { bg: '#35618c', hair: '#4a2a22', top: '#ffa27a', skin: '#ffd9bf', cut: 'glasses' },
  { bg: '#6a3a86', hair: '#c9c2e8', top: '#ffd58a', skin: '#c98d68', cut: 'bob' }, { bg: '#2f7258', hair: '#2a1636', top: '#ff9dc6', skin: '#e9b48e', cut: 'short' },
]
export function face(index: number) {
  const k = faces[index % faces.length]
  let o = circ(32, 32, 32, k.bg)
  if (k.cut === 'long') o += path('M13 56 C9 30 14 9 32 9 C50 9 55 30 51 56Z', k.hair)
  if (k.cut === 'bob') o += path('M13 45 C8 8 56 8 51 45 C46 49 40 46 40 42 H24 C24 46 18 49 13 45Z', k.hair)
  o += path('M14 60 C16 46 48 46 50 60 Q41 64 32 64 Q23 64 14 60Z', k.top) + rect(28, 39, 8, 10, k.skin) + `<ellipse cx="32" cy="31" rx="13.5" ry="14" fill="${k.skin}"/>`
  if (k.cut === 'long') o += path('M18 32 C16 14 28 12 34 13 C45 14 48 22 46 32 C41 27 38 22 37 19 C33 25 25 29 18 32Z', k.hair) + A.flower(46, 19, .55, 0, '#ff9dc6')
  if (k.cut === 'glasses') o += path('M18 29 C13 10 34 7 42 13 C50 14 49 24 46 30 C44 24 41 22 38 21 L39 24 C32 20 26 22 22 21 C20 23 19 26 18 29Z', k.hair) + circ(26, 33, 5, 'none', 'stroke="#f6f1ff" stroke-width="1.5"') + circ(39, 33, 5, 'none', 'stroke="#f6f1ff" stroke-width="1.5"') + line('M31 33 h3', '#f6f1ff', 1.5)
  if (k.cut === 'bob') o += path('M18 30 C18 14 46 14 46 30 C42 25 40 23 39 21 C33 25 25 27 18 30Z', k.hair)
  if (k.cut === 'short') o += path('M18 30 C14 12 30 9 36 12 C48 12 49 22 46 30 C43 23 36 20 30 22 C26 23 21 25 18 30Z', k.hair)
  return o + line('M23.5 33 q2.5 -2.5 5 0 M36.5 33 q2.5 -2.5 5 0', '#3a2030', 1.8) + line('M29 39.5 q3 2.5 6 0', '#a0405a', 1.6) + circ(22, 37.5, 2.4, '#ff8a9c', 'opacity=".4"') + circ(42, 37.5, 2.4, '#ff8a9c', 'opacity=".4"')
}

// The three ways to play, 200 by 100.
const moonDot = (x: number, y: number, r: number) => circ(x, y, r * 1.5, '#ffd58a', 'opacity=".14"') + circ(x, y, r, '#ffd58a') + circ(x - r * .3, y - r * .2, r * .2, '#e8ac5c') + circ(x + r * .25, y + r * .3, r * .14, '#e8ac5c')
export const ways = {
  computer: () => `${moonDot(148, 40, 24)}${circ(138, 36, 3, '#3a2650')}${circ(158, 36, 3, '#3a2650')}${line('M141 49 q7 5 14 0', '#3a2650', 2.4)}${rect(36, 30, 56, 42, '#f6f1ff', 'rx="12"')}${circ(52, 50, 5, '#3a2650')}${circ(76, 50, 5, '#3a2650')}${line('M56 62 h16', '#3a2650', 2.6)}${line('M64 30 V19', '#f6f1ff', 3)}${circ(64, 17, 4.5, '#ff9dc6')}${rect(46, 76, 36, 8, '#b9a4ff', 'rx="4"')}${line('M100 52 h20', '#8d7ab8', 2.5, 'stroke-dasharray="1 7"')}`,
  pass: () => `${([[56, '#ff9dc6', '#3a2650'], [144, '#8fe0c0', '#2a1a44']] as const).map(([x, c, h]) => path(`M${x - 28} 92 C${x - 26} 62 ${x + 26} 62 ${x + 28} 92Z`, c) + circ(x, 44, 21, '#ffd9bf') + path(`M${x - 22} 46 C${x - 26} 14 ${x + 26} 14 ${x + 22} 46 C${x + 14} 36 ${x + 4} 32 ${x - 2} 28 C${x - 6} 36 ${x - 14} 40 ${x - 22} 46Z`, h) + line(`M${x - 10} 47 q3 -3 6 0 M${x + 4} 47 q3 -3 6 0`, '#3a2650', 2) + line(`M${x - 4} 56 q4 3 8 0`, '#b8506c', 2)).join('')}${line('M86 40 q14 -16 28 0', '#ffd58a', 3)}${path('M111 33 L116 44 L105 43Z', '#ffd58a')}`,
  online: () => `${line('M34 36 Q100 -6 166 36', '#ffd58a', 2.5, 'stroke-dasharray="2 8"')}${A.lantern(40, 36, 1.05, '#f0644b', true, 10)}${A.lantern(160, 36, 1.05, '#f0644b', true, 10)}${path('M76 46 L124 30 L106 70 L98 56Z', '#f6f1ff')}${path('M98 56 L124 30 L96 68Z', '#cbbcf0')}${A.petal(72, 66, 1, 40)}${A.petal(132, 60, .8, -40)}`,
}
// Moon phases for the levels, 36 by 36.
export function phase(level: number) {
  const lit = level === 0 ? 'M22 5 A15 15 0 1 1 8 28 A14 14 0 0 0 22 5Z' : level === 1 ? 'M18 3 A15 15 0 0 1 18 33Z' : 'M18 3 A15 15 0 1 1 17.9 3Z'
  return circ(18, 18, 15, '#3b3270') + path(lit, '#ffd58a') + (level >= 2 ? circ(12, 14, 3, '#e8ac5c') + circ(23, 23, 2.4, '#e8ac5c') : '')
}
// A grid of dots for a board size, n boxes a side.
export function dotGrid(n: number) {
  let s = ''
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) s += circ(8 + i * 64 / n, 8 + j * 64 / n, n > 5 ? 2 : 2.8, '#cbbcf0')
  return s
}

// The featured painting: spirits drifting down over the rooftops.
export function waves(narrow: boolean) {
  const W = narrow ? 356 : 1310, H = narrow ? 134 : 266
  let s = A.sky(W, H, [[0, '#14113a'], [.55, '#33245f'], [1, '#8a4a7c']]) + A.stars(W, H * .7, narrow ? 30 : 110, 91)
  const spirit = (x: number, y: number, c: string, k: number) => `<g transform="translate(${x} ${y}) scale(${k})">${circ(0, -1, 23, c, 'opacity=".1"')}${path('M-16 2 C-16 -18 16 -18 16 2 L12 13 L7 7 L2 14 L-3 7 L-8 14 L-12 7Z', c)}${circ(-6, -4, 3.6, '#2a1a44')}${circ(6, -4, 3.6, '#2a1a44')}${circ(-5, -5, 1.2, '#fff')}${circ(7, -5, 1.2, '#fff')}${line('M-10 -10 q4 -5 10 -4', '#fff', 2, 'opacity=".6"')}</g>`
  if (narrow) return s + A.moon(W - 40, 34, 18) + spirit(196, 36, '#ff9dc6', .9) + spirit(246, 60, '#8fe0c0', .9) + spirit(298, 40, '#b9a4ff', .9) + spirit(338, 82, '#ffd58a', .7) + A.firework(250, 96, 22, '#ffd58a', '#fff', 4)
    + A.town(-8, W + 8, H, { s: .55, seed: 6, walls: ['#251e50', '#2d255c'], roofs: ['#151132'], lit: .5 })
  s += A.cloud(560, 236, 380, 130, 61, { top: '#7a5a98', bot: '#45316a', rim: '#d99bbd' }) + A.moon(1210, 66, 40)
  ;([['#ff9dc6', 44], ['#8fe0c0', 98]] as const).forEach(([c, y], r) => { for (let i = 0; i < 6; i++) if (!(r === 1 && i === 4)) s += spirit(560 + i * 84 + r * 42, y + (i % 2) * 8, c, 1.25 - r * .1) })
  for (let i = 0; i < 4; i++) s += spirit(644 + i * 104 + (i > 1 ? 36 : 0), 148 + (i % 2) * 6, i % 2 ? '#ffd58a' : '#b9a4ff', .95)
  s += A.firework(1090, 108, 54, '#ffd58a', '#fff', 8) + A.firework(496, 66, 26, '#8fe0c0', '#fff', 12)
  s += line('M1108 212 Q1102 164 1092 116', '#ffd58a', 3, 'stroke-dasharray="2 9"')
  s += A.town(400, W + 10, H - 4, { s: .8, seed: 66, walls: ['#251e50', '#2d255c'], roofs: ['#151132'], lit: .5 })
  s += path('M1096 226 L1104 202 H1122 L1132 226Z', '#f0644b') + rect(1101, 197, 24, 8, '#ffd58a', 'rx="3"')
  const [g, gd] = lg([[0, '#1d1844', 0], [1, '#1d1844', .7]], 0, H - 40, 0, H)
  return s + `<defs>${gd}</defs>` + rect(0, H - 40, W, 40, g)
}
