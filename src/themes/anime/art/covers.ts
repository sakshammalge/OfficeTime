// Sixteen painted game pictures, 220 x 140, subjects kept inside y 16..124.
import type { GameId } from '../../../games/ids'
import * as A from './paint'
const { rect, circ, path, line, lg, rg } = A
const bg = (top: string, bot: string, extra = '') => { const [u, d] = lg([[0, top], [1, bot]], 0, 0, 0, 140); return `<defs>${d}</defs>${rect(-10, -10, 240, 160, u)}${extra}` }
const moonlit = (x = 184, y = 30, r = 15) => A.moon(x, y, r, 3)
const stars = (seed: number) => A.stars(220, 80, 22, seed)
const vg = (c1: string, c2: string, y0: number, y1: number) => lg([[0, c1], [1, c2]], 0, y0, 0, y1)
const g = (c1: string, c2: string, y0: number, y1: number, shape: (u: string) => string) => { const [u, d] = vg(c1, c2, y0, y1); return `<defs>${d}</defs>${shape(u)}` }
const txt = (x: number, y: number, t: string, size: number, fill: string, extra = '') => `<text x="${x}" y="${y}" font-family="Zen Maru Gothic" font-weight="900" font-size="${size}" text-anchor="middle" fill="${fill}" ${extra}>${t}</text>`
const rot = (a: number, x: number, y: number, body: string) => `<g transform="rotate(${a} ${x} ${y})">${body}</g>`
const shadow = (x: number, y: number, rx: number, ry = 6, o = .35) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#0c0920" opacity="${o}"/>`
const floor = (y: number, c: string, rim: string) => rect(-10, y, 240, 160, c) + line(`M-10 ${y} H230`, rim, 1.2, 'opacity=".6"')

const card = (x: number, y: number, a: number, up: boolean, face?: (x: number, y: number) => string) => rot(a, x + 24, y + 34, rect(x + 3, y + 5, 48, 68, '#0c0920', 'rx="7" opacity=".35"') + (up
  ? rect(x, y, 48, 68, '#fff3e2', 'rx="7"') + rect(x + 4, y + 4, 40, 60, 'none', 'rx="4" stroke="#e8a8b8" stroke-width="1.2"') + face!(x + 24, y + 34)
  : g('#6d4aa0', '#3b2a6c', y, y + 68, u => rect(x, y, 48, 68, u, 'rx="7" stroke="#c6a6ee" stroke-width="1"')) + circ(x + 24, y + 34, 12, '#ffd58a') + circ(x + 29, y + 30, 11, '#573c8c') + circ(x + 16, y + 14, 1.4, '#ffd58a') + circ(x + 33, y + 55, 1.4, '#ffd58a')))

export const art: Record<GameId, () => string> = {
  memory: () => bg('#2a2260', '#4b3272') + floor(92, '#5b3a63', '#e8a0b8') + [110, 126].map(y => line(`M-10 ${y} H230`, '#3f2850', 1.4)).join('') + shadow(110, 112, 90)
    + card(34, 36, -12, false) + card(84, 30, -2, true, (x: number, y: number) => A.flower(x, y, 1.15, 10, '#f586b4')) + card(138, 34, 9, true, (x, y) => A.flower(x, y, 1.15, 40, '#f586b4')) + A.petals([[30, 26, .8, 40], [196, 100, .9, -40], [178, 20, .6, 100]]),
  snake: () => { let s = bg('#172a48', '#22545a') + stars(3) + moonlit()
    for (let x = 0; x < 220; x += 20) for (let y = 62; y < 140; y += 20) s += rect(x + 1, y + 1, 18, 18, ((x + y) / 20) % 2 < 1 ? '#1f4752' : '#23505a', 'rx="3"')
    const seg = [[40, 104], [56, 104], [72, 104], [88, 104], [88, 88], [88, 72], [104, 72], [120, 72], [136, 72], [136, 56]]
    seg.forEach(([x, y]) => { s += rect(x - 1, y + 4, 16, 16, '#0c1a2c', 'rx="4" opacity=".4"') + g('#b8f3da', '#56bd9c', y, y + 16, u => rect(x, y, 16, 16, u, 'rx="4"')) + rect(x + 3, y + 3, 5, 3, '#e8fff5', 'rx="1.500" opacity=".7"') })
    s += rect(134, 54, 20, 20, '#b8f3da', 'rx="6"') + circ(140, 61, 2.4, '#123') + circ(149, 61, 2.4, '#123') + line('M144 54 v-7 l-3 -4 m3 4 l3 -4', '#ff7a8a', 1.6)
    s += circ(176, 82, 11, '#ff9a4a') + circ(173, 78, 3, '#ffc88a') + path('M170 71 L176 74 L182 71 L178 76 L174 76Z', '#3f7a4a')
    return s },
  '2048': () => { let s = bg('#2b2157', '#59376a') + stars(8) + floor(108, '#3a2a58', '#e7a3b6') + shadow(110, 112, 92)
    const t = (x: number, y: number, w: number, c1: string, c2: string, n: string, fc: string, a = 0) => rot(a, x + w / 2, y + w / 2, rect(x, y + 5, w, w, c2, 'rx="10"') + g(c1, c2, y - w * .3, y + w * 1.4, u => rect(x, y, w, w, u, 'rx="10"')) + rect(x + 5, y + 5, w - 10, w - 10, 'none', 'rx="6" stroke="#fff" stroke-opacity=".35"') + txt(x + w / 2, y + w / 2 + w * .13, n, w * (n.length > 2 ? .34 : .42), fc))
    return s + t(24, 68, 40, '#fff1dc', '#e2bfa4', '2', '#4a2a3a', -8) + t(66, 58, 48, '#ffd9b0', '#e89a78', '8', '#4a1f28', 4) + t(116, 30, 72, '#ffe4a0', '#f0a94e', '512', '#4a2408', -3) + A.petals([[34, 36, .8, 30], [200, 88, .8, -60]]) + circ(112, 30, 2, '#fff') + circ(196, 36, 2.6, '#ffe4a0') },
  reaction: () => bg('#161338', '#4a3170') + stars(12) + A.cloud(58, 62, 130, 56, 3, { top: '#8a6fb4', bot: '#453374', rim: '#d9c4ff' }) + A.cloud(172, 56, 120, 48, 7, { top: '#7a62a6', bot: '#3c2c68', rim: '#cbb2f5' })
    + (() => { const [h, hd] = rg([[0, '#fff0b0', .7], [1, '#ffd58a', 0]], 112, 78, 66); return `<defs>${hd}</defs>` + circ(112, 78, 66, h) })()
    + path('M118 40 L90 84 H108 L96 124 L142 68 H120 L136 40Z', '#ffd58a') + path('M118 40 L90 84 H108 L104 96 L126 72 H110 L130 40Z', '#fff4cc')
    + A.town(-6, 90, 132, { s: .6, seed: 4, walls: ['#231c4a'], roofs: ['#141030'], lit: .5 }) + A.town(136, 230, 134, { s: .6, seed: 14, walls: ['#231c4a'], roofs: ['#141030'], lit: .5 })
    + [30, 54, 168, 196, 182].map((x, i) => line(`M${x} ${68 + (i % 3) * 9} l-5 14`, '#b9c8ff', 1.4, 'opacity=".6"')).join(''),
  typing: () => { let s = bg('#261f55', '#583a70') + floor(100, '#43295a', '#e7a3b6') + shadow(112, 118, 88)
    s += rot(-4, 110, 52, rect(46, 20, 128, 66, '#fff3e2', 'rx="3"') + rect(40, 16, 7, 74, '#9a4a58', 'rx="3"') + rect(173, 16, 7, 74, '#9a4a58', 'rx="3"') + [34, 46, 58].map((y, i) => line(`M60 ${y} h${[94, 76, 52][i]}`, '#4a3050', 3.2, i === 2 ? '' : 'opacity=".45"')).join('') + line('M118 53 v11', '#e0507a', 2.6))
    ;([['q', 40], ['u', 76], ['e', 112], ['s', 148]] as const).forEach(([k, x], i) => { const y = 94 + (i === 2 ? 5 : 0); s += rect(x, y + 6, 30, 26, '#1a1236', 'rx="8"') + g(i === 2 ? '#ffc0da' : '#f4ecff', i === 2 ? '#f27bb0' : '#b7a6da', y, y + 26, u => rect(x, y, 30, 26, u, 'rx="8"')) + txt(x + 15, y + 18, k.toUpperCase(), 14, '#2a1a44') })
    return s + [[14, 36, 26], [8, 50, 34], [18, 64, 20]].map(([x, y, w]) => line(`M${x} ${y} h${w}`, '#ffd58a', 2, 'opacity=".8"')).join('') },
  tictactoe: () => { let s = bg('#1d2352', '#3f3170') + stars(5) + shadow(110, 124, 62)
    s += rot(-3, 110, 72, g('#fff6e8', '#f0d4cc', 16, 126, u => rect(56, 18, 108, 108, u, 'rx="10"')) + ['M92 30 C91 60 93 90 91 114', 'M128 28 C129 62 127 92 129 116', 'M68 56 C96 54 124 57 154 55', 'M66 89 C94 91 126 87 152 89'].map(d => line(d, '#3a2650', 3.6)).join(''))
    const moonX = (x: number, y: number) => circ(x, y, 10.5, '#e8a43c') + circ(x + 5, y - 4, 9, '#fbe9da')
    return s + A.flower(75, 39, .9) + moonX(110, 40) + A.flower(110, 72, .9, 20) + moonX(145, 72) + A.flower(145, 107, .9, 45) + moonX(74, 106) + line('M68 32 L154 114', '#e0507a', 4, 'opacity=".9"') + A.petals([[34, 90, 1, 30], [190, 56, .9, -50]]) },
  stopwatch: () => { let s = bg('#171a46', '#3d2f6c') + stars(17) + A.moon(110, 68, 52, 2) + floor(116, '#2a2050', '#e7a3b6') + shadow(110, 120, 44)
    s += g('#c9707a', '#7a3552', 24, 34, u => rect(76, 22, 68, 10, u, 'rx="4"')) + g('#c9707a', '#7a3552', 108, 118, u => rect(76, 108, 68, 10, u, 'rx="4"'))
    s += path('M84 32 H136 C136 54 115 62 114 70 C115 78 136 86 136 108 H84 C84 86 105 78 106 70 C105 62 84 54 84 32Z', '#cfe4ff', 'opacity=".28" stroke="#eaf2ff" stroke-width="2"')
    s += path('M91 48 H129 C125 58 113 63 110 68 C107 63 95 58 91 48Z', '#ffd58a') + line('M110 68 V100', '#ffd58a', 1.8) + path('M88 108 C92 98 102 95 110 90 C118 95 128 98 132 108Z', '#ffd58a')
    return s + line('M80 32 V108 M140 32 V108', '#5a2a48', 3.5) + line('M92 40 q-3 7 4 13', '#fff', 2, 'opacity=".7"') },
  bollywood: () => { let s = bg('#1f1a48', '#35275e') + floor(116, '#2c1f48', '#c98ab0')
    s += g('#ffe3b4', '#f0a67e', 14, 116, u => rect(46, 14, 128, 102, u)) + [46, 89, 132, 174].map(x => line(`M${x} 14 V116`, '#4a2a3e', 4)).join('') + [14, 48, 82, 116].map(y => line(`M46 ${y} H174`, '#4a2a3e', y % 102 === 14 ? 4 : 2)).join('')
    s += path('M84 116 C84 92 92 82 102 78 C94 72 93 58 98 50 L96 42 L106 46 C112 43 120 46 122 54 C126 64 122 74 116 78 C128 82 136 94 136 116Z', '#4a2a4a', 'opacity=".92"')
    s += circ(150, 80, 25, '#bfe0ff', 'opacity=".3"') + circ(150, 80, 25, 'none', 'stroke="#ffd58a" stroke-width="6"') + line('M168 98 L190 120', '#b8663c', 10) + line('M138 72 q5 -9 15 -8', '#fff', 3, 'opacity=".85"')
    return s + txt(150, 90, '?', 30, '#3a1f3c') + A.lantern(22, 30, .7) + A.lantern(198, 24, .6) },
  hangman: () => { let s = bg('#211c52', '#54346c') + stars(23) + line('M-10 22 Q110 44 230 20', '#120e28', 1.6)
    ;[36, 74, 112, 150, 188].forEach((x, i) => { const y = [34, 40, 42, 39, 32][i]; s += i < 3 ? A.lantern(x, y, .9) : A.lantern(x, y, .9, '#6a4a78', false) })
    ;([['M', 30], ['O', 68], ['', 106], ['N', 144], ['', 182]] as const).forEach(([c, x]) => { s += rect(x - 6, 98, 30, 30, '#120e28', 'rx="6" opacity=".35"') + (c ? rect(x - 6, 94, 30, 30, '#fff1dc', 'rx="6"') + txt(x + 9, 115, c, 18, '#3a1f3c') : rect(x - 6, 94, 30, 30, '#2a2058', 'rx="6" stroke="#cbb6f0" stroke-width="1.5" stroke-dasharray="4 3"')) })
    return s },
  battleship: () => { let s = bg('#171a48', '#7a4a7c') + stars(29) + moonlit(36, 34, 16)
    s += g('#3b4c8c', '#161a44', 82, 140, u => rect(-10, 84, 240, 70, u))
    s += shadow(112, 104, 66, 7) + line('M108 90 V26 M142 90 V44', '#3a2038', 3)
    s += path('M106 30 C76 40 66 62 70 78 L106 76Z', '#fff1dc') + path('M110 34 C132 42 140 60 136 74 L110 72Z', '#f4cdc0') + path('M145 48 C160 54 166 66 162 76 L145 74Z', '#fff1dc') + path('M108 26 l20 5 -20 6Z', '#f0644b') + A.flower(90, 62, .62)
    s += g('#b4605a', '#5e2c48', 84, 108, u => path('M52 84 L174 82 C168 98 158 106 146 108 H80 C68 104 58 96 52 84Z', u)) + line('M56 87 L171 85', '#ffd58a', 2) + [82, 100, 118, 136].map(x => circ(x, 96, 3, '#ffd58a')).join('')
    for (let y = 108; y < 136; y += 9) for (let x = (y % 2) * 14 - 6; x < 220; x += 40) s += line(`M${x} ${y} q9 -5 18 0`, '#9fb4f0', 1.5, 'opacity=".55"')
    return s + circ(188, 68, 13, 'none', 'stroke="#ff9dc6" stroke-width="2"') + circ(188, 68, 4, '#ff9dc6') + line('M188 50 v10 m0 16 v10 M170 68 h10 m16 0 h10', '#ff9dc6', 2) },
  bricks: () => { let s = bg('#1b1644', '#43306c') + stars(31)
    const cols = ['#ff9dc6', '#ffd58a', '#8fe0c0']
    for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) { if ((r === 2 && (i === 3 || i === 4)) || (r === 1 && i === 4)) continue; const x = 26 + i * 25, y = 14 + r * 19
      s += rect(x, y, 21, 15, cols[r], 'rx="2.500"') + rect(x + 7, y + 3, 7, 9, '#fff6e8', 'rx="1" opacity=".85"') + circ(x + 10.500, y + 7.500, 1.8, '#c4487a') }
    s += line('M84 112 L118 82 L134 62', '#fff1c8', 6, 'opacity=".18"') + line('M100 98 L134 62', '#fff1c8', 3, 'opacity=".5"') + circ(136, 60, 12, '#ffd58a', 'opacity=".25"') + circ(136, 60, 6, '#fff4cc')
    return s + rect(56, 114, 66, 10, '#f0644b', 'rx="5"') + rect(56, 114, 12, 10, '#ffd58a', 'rx="5"') + rect(110, 114, 12, 10, '#ffd58a', 'rx="5"') + line('M66 117 H112', '#ffb3a0', 2) + A.petals([[112, 90, .6, 40], [96, 104, .5, -30]]) },
  aliens: () => { let s = bg('#14113a', '#4b3272') + stars(37) + moonlit(190, 26, 13)
    const u = (x: number, y: number, c: string, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-16 2 C-16 -18 16 -18 16 2 L12 13 L7 7 L2 14 L-3 7 L-8 14 L-12 7Z" fill="${c}"/><circle cx="-6" cy="-4" r="3.600" fill="#2a1a44"/><circle cx="6" cy="-4" r="3.600" fill="#2a1a44"/><circle cx="-5" cy="-5" r="1.200" fill="#fff"/><circle cx="7" cy="-5" r="1.200" fill="#fff"/><path d="M-9 -12 q4 -4 9 -3" stroke="#fff" stroke-opacity=".6" stroke-width="2" fill="none" stroke-linecap="round"/></g>`
    s += u(44, 40, '#ff9dc6') + u(92, 30, '#8fe0c0') + u(140, 42, '#b9a4ff') + u(68, 68, '#ffd58a', .8) + u(174, 70, '#ff9dc6', .7)
    s += line('M110 110 V66', '#ffd58a', 2.5, 'stroke-dasharray="2 7"') + A.firework(114, 58, 17, '#ffd58a', '#fff', 4)
    return s + A.town(-8, 230, 140, { s: .55, seed: 6, walls: ['#251e50'], roofs: ['#151132'], lit: .5 }) + path('M96 130 L104 108 H118 L126 130Z', '#f0644b') + rect(102, 104, 18, 7, '#ffd58a', 'rx="3"') },
  maze: () => { let s = bg('#17304a', '#1e4a52')
    s += rect(30, 14, 160, 112, '#2a5a5a', 'rx="10"')
    const wall = (d: string) => line(d, '#10283a', 11) + line(d, '#4f9c86', 8) + line(d, '#8fe0c0', 1.6, 'opacity=".7" transform="translate(0 -2.500)"')
    s += wall('M36 20 H184 V120 H36 Z') + wall('M60 44 H96 V68') + wall('M124 20 V44 H160') + wall('M60 68 V96 H84') + wall('M112 68 H160 V96') + wall('M112 96 V120')
    for (const [x, y] of [[48, 32], [66, 32], [84, 32], [102, 32], [110, 48], [110, 58], [98, 84], [98, 98], [98, 108], [126, 82], [144, 82]]) s += circ(x, y, 2.6, '#ffd58a')
    s += `<g transform="translate(48 106)">${path('M-10 4 L-10 -11 L-3 -6 H3 L10 -11 V4 Q0 12 -10 4Z', '#ff9a4a')}${path('M-6 4 Q0 -2 6 4 Q0 10 -6 4Z', '#fff1dc')}${circ(-4, -1, 1.6, '#2a1a2c')}${circ(4, -1, 1.6, '#2a1a2c')}</g>`
    const wisp = (x: number, y: number, c: string) => circ(x, y, 15, c, 'opacity=".22"') + path(`M${x - 9} ${y + 3} C${x - 11} ${y - 12} ${x + 11} ${y - 12} ${x + 9} ${y + 3} C${x + 8} ${y + 11} ${x - 1} ${y + 6} ${x - 4} ${y + 12} C${x - 4} ${y + 7} ${x - 8} ${y + 9} ${x - 9} ${y + 3}Z`, c) + circ(x - 3, y - 2, 2, '#1a2038') + circ(x + 4, y - 2, 2, '#1a2038')
    return s + wisp(142, 58, '#ff9dc6') + wisp(170, 104, '#b9a4ff') },
  fourrow: () => { let s = bg('#1f1a4c', '#4e3470') + stars(41) + floor(120, '#2e2150', '#e7a3b6') + shadow(110, 122, 66)
    s += rect(62, 112, 10, 14, '#2a1c48') + rect(148, 112, 10, 14, '#2a1c48') + g('#5a48a4', '#2a2064', 26, 118, u => rect(52, 30, 116, 88, u, 'rx="10" stroke="#ffd58a" stroke-width="1.500"'))
    const grid = ['.......', '...s...', '..smm..', '.msmsm.']
    grid.forEach((row, r) => [...row].forEach((c, i) => { const x = 65 + i * 15, y = 43 + r * 20; s += circ(x, y, 6.4, c === 's' ? '#ff9dc6' : c === 'm' ? '#ffd58a' : '#161238') + (c !== '.' ? circ(x - 1.8, y - 2, 2, '#fff', 'opacity=".6"') : '') }))
    return s + circ(125, 17, 7, '#ff9dc6') + circ(123, 15, 2.2, '#fff', 'opacity=".6"') + line('M113 10 v9 M137 10 v9', '#ff9dc6', 1.6, 'opacity=".5"') },
  dots: () => { let s = bg('#232055', '#4a3470') + shadow(110, 124, 76)
    s += rot(-4, 110, 70, g('#fff6e8', '#eed6d0', 12, 128, u => rect(46, 14, 128, 112, u, 'rx="6"'))
      + rect(62, 30, 32, 28, '#ff9dc6', 'opacity=".75"') + rect(94, 30, 32, 28, '#ff9dc6', 'opacity=".75"') + rect(94, 58, 32, 28, '#ffd58a') + A.flower(78, 44, .55) + A.flower(110, 44, .55) + circ(110, 72, 8, '#e09a30') + circ(114, 69, 7, '#ffd58a')
      + line('M62 30 H158 M62 30 V58 H126 M94 30 V86 H126 V30 M62 86 V114 H94 M126 86 H158 V58', '#3a2650', 3.4) + [0, 1, 2, 3].map(i => [0, 1, 2, 3].map(j => circ(62 + i * 32, 30 + j * 28, 4, '#3a2650')).join('')).join(''))
    return s + rot(38, 176, 96, rect(170, 60, 12, 54, '#f0644b') + rect(170, 60, 12, 8, '#ffb8c8', 'rx="3"') + path('M170 114 L176 130 L182 114Z', '#f4cfa0') + path('M174 125 L176 130 L178 125Z', '#2a1a2c')) },
  poker: () => { let s = bg('#1c2456', '#3c2c6a') + stars(43) + `<ellipse cx="110" cy="150" rx="140" ry="70" fill="#2c4a6a"/><ellipse cx="110" cy="152" rx="130" ry="62" fill="none" stroke="#ffd58a" stroke-width="1.500" opacity=".7"/>`
    const suit = { s: 'M0 -9 C4 -3 10 -1 9 4 C8 8 3 7 1 5 L3 10 H-3 L-1 5 C-3 7 -8 8 -9 4 C-10 -1 -4 -3 0 -9Z', h: 'M0 8 C-12 0 -10 -9 -4.500 -9 C-2 -9 -0.500 -7 0 -5 C0.500 -7 2 -9 4.500 -9 C10 -9 12 0 0 8Z' }
    const pc = (x: number, a: number, r: string, k: 's' | 'h') => rot(a, x + 24, 130, rect(x + 2, 40, 48, 70, '#0c0920', 'rx="6" opacity=".3"') + rect(x, 36, 48, 70, '#fff6ea', 'rx="6"') + txt(x + 10, 52, r, 14, k === 'h' ? '#c42a52' : '#2a1a44') + `<g transform="translate(${x + 26} 76) scale(1.200)"><path d="${suit[k]}" fill="${k === 'h' ? '#c42a52' : '#2a1a44'}"/></g>`)
    s += pc(58, -16, 'A', 's') + pc(86, 0, 'K', 'h') + pc(114, 16, 'Q', 's')
    const chip = (x: number, y: number, c: string) => [6, 0, -6].map(d => `<ellipse cx="${x}" cy="${y + d}" rx="16" ry="7" fill="${c}" stroke="#fff6ea" stroke-width="1.500" stroke-dasharray="5 5"/>`).join('')
    return s + chip(34, 110, '#d94f7a') + chip(186, 112, '#e0a23c') + chip(168, 124, '#3f9c86') },
}
