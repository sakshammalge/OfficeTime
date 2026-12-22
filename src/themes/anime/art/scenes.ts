// Each place is a stack of painted layers, lit by the moon. Wide scenes run past the 1440 they were drawn at, so big screens see more town rather than a stretched one.
import * as A from './paint'
const { lg, rg, rect, circ, path, line } = A
const BG = '#15122b'

export function homeLand() {
  const H = 780
  let s = A.streak(-200, 414, 210, 7, '#a96a98', .5) + A.streak(1450, 446, 200, 7, '#b4709a', .45)
  s += A.cloud(-150, 572, 300, 150, 33, { top: '#7a5a98', bot: '#4a356f', rim: '#e8a9bd' }) + A.cloud(1630, 576, 340, 190, 34, { top: '#9a6fa8', bot: '#5a3f7c', rim: '#ffdcc2' })
  s += A.streak(90, 392, 330, 9, '#a96a98', .55) + A.streak(980, 372, 300, 7, '#b4709a', .5) + A.streak(560, 505, 280, 6, '#ffd2b0', .55)
  s += A.cloud(1215, 566, 560, 290, 4, { top: '#9a6fa8', bot: '#5a3f7c', rim: '#ffdcc2' })
  s += A.cloud(1400, 578, 300, 170, 9, { top: '#b0789f', bot: '#76507f', rim: '#ffe3c8' })
  s += A.cloud(150, 566, 440, 200, 21, { top: '#7a5a98', bot: '#4a356f', rim: '#e8a9bd' })
  s += A.cloud(520, 572, 340, 92, 8, { top: '#c98098', bot: '#8d5684', rim: '#ffd2b4', op: .9 })
  s += A.ridge(1920, 560, 60, 2, '#8a5686', H, 200, -240, '#ffc6b0')
  s += A.ridge(1920, 592, 50, 7, '#5c3f77', H, 170, -240, '#e59ab0')
  // shrine hill
  s += path('M1000 700 C1080 640 1110 582 1200 576 C1300 570 1340 628 1500 640 V780 H1000 Z', '#2c2759')
  s += A.trees(1094, 612, 120, 92, 3, '#282a55') + A.trees(1308, 620, 150, 120, 14, '#222650') + A.pine(1052, 640, 84) + A.pine(1366, 636, 112) + A.pine(1392, 642, 80)
  s += A.torii(1200, 590, .82)
  for (let i = 0; i < 6; i++) s += line(`M${1188 - i * 9} ${598 + i * 15} h${24 + i * 4}`, '#b78fb4', 3, 'opacity=".55"')
  s += circ(1158, 584, 3.5, '#ffd58a') + circ(1242, 584, 3.5, '#ffd58a')
  // far town
  s += A.town(-10, 990, 634, { s: .72, seed: 12, walls: ['#53386f', '#4a336b', '#5d3d74'], roofs: ['#392a5c', '#33264f'], lit: .42, dark: '#35285a' })
  s += A.viaduct(-10, 1010, 646, 62) + A.train(430, 637, 4, .92)
  s += A.town(-20, 1040, 724, { s: 1.05, seed: 31, walls: ['#2d2658', '#342a60', '#29234f'], roofs: ['#1d1a40', '#231d48'], lit: .5 })
  s += A.town(1040, 1470, 742, { s: .9, seed: 77, walls: ['#27214e', '#2e2556'], roofs: ['#1a1739', '#201a42'], lit: .35 })
  s += A.poles([[92, 748, 208], [392, 738, 170], [640, 732, 142]]) + A.poles([[1010, 736, 150], [1430, 760, 230]])
  // foreground: path, rail fence, walker and cat
  const [g, gd] = lg([[0, '#1c1840', 0], [.55, BG, 1]], 0, 690, 0, H)
  s += `<defs>${gd}</defs>` + path('M0 738 C200 712 330 752 560 742 C800 732 900 758 1060 748 C1220 736 1330 724 1440 732 C1540 740 1600 730 1700 736 V780 H-260 V744 C-160 730 -80 746 0 738Z', '#1a163a')
  s += line('M0 738 C200 712 330 752 560 742 C800 732 900 758 1060 748 C1220 736 1330 724 1440 732', '#9a6c9c', 1.5, 'opacity=".5"')
  s += rect(-240, 690, 1920, 90, g)
  for (let x = 1040; x < 1440; x += 34) s += rect(x, 728 - (x - 1040) * .02, 5, 30, '#120f28')
  s += line('M1040 736 L1440 728', '#120f28', 4)
  const [lamp, ld] = rg([[0, '#ffd58a', .42], [1, '#ffd58a', 0]], 892, 668, 92)
  s += `<defs>${ld}</defs>` + circ(892, 668, 92, lamp) + line('M874 756 V668 Q874 658 888 660', '#120f28', 5) + circ(892, 666, 7, '#fff1c4') + path('M882 662 Q892 650 902 662Z', '#120f28') + `<ellipse cx="920" cy="752" rx="66" ry="9" fill="#ffd58a" opacity=".2"/>`
  s += A.walker(934, 752, 1.05) + A.cat(1112, 728, 1.05)
  s += A.grass(-10, 330, 772, 56, 4, '#100e24') + A.grass(1180, 1450, 772, 64, 9, '#100e24') + A.grass(330, 1180, 782, 26, 6, '#121029', 11)
  s += rect(-240, 772, 1920, 8, BG)
  s += A.town(-260, -12, 636, { s: .72, seed: 41, walls: ['#53386f', '#4a336b'], roofs: ['#392a5c', '#33264f'], lit: .42, dark: '#35285a' }) + A.viaduct(-250, -10, 646, 62) + A.town(-260, -20, 724, { s: 1.05, seed: 42, walls: ['#2d2658', '#342a60'], roofs: ['#1d1a40', '#231d48'], lit: .5 })
  s += A.trees(1590, 650, 200, 120, 8, '#222650') + A.pine(1500, 660, 96) + A.town(1470, 1700, 742, { s: .9, seed: 78, walls: ['#27214e', '#2e2556'], roofs: ['#1a1739', '#201a42'], lit: .35 })
  s += A.poles([[-150, 748, 180], [92, 748, 208]]) + A.poles([[1430, 760, 230], [1640, 748, 170]])
  s += A.grass(-250, -10, 772, 56, 14, '#100e24') + A.grass(1450, 1690, 772, 60, 19, '#100e24')
  return s
}

export function homeLandPhone() {
  const W = 390, H = 596
  let s = A.streak(16, 330, 130, 6, '#b06c99', .6) + A.streak(250, 302, 130, 5, '#a96a98', .5)
  s += A.cloud(340, 468, 270, 150, 4, { top: '#9a6fa8', bot: '#5a3f7c', rim: '#ffdcc2' }) + A.cloud(40, 468, 230, 108, 21, { top: '#8a62a0', bot: '#4e3873', rim: '#f0b0bd' })
  s += '<g transform="translate(0 -44)">'
  s += A.ridge(W, 462, 34, 2, '#8a5686', H, 110, 0, '#ffc6b0') + A.ridge(W, 490, 30, 7, '#5c3f77', H, 90, 0, '#e59ab0')
  s += path('M236 580 C270 520 290 486 328 484 C366 482 372 512 410 520 V640 H236Z', '#2c2759')
  s += A.trees(280, 512, 60, 52, 3, '#282a55') + A.trees(378, 518, 70, 66, 14, '#222650') + A.pine(264, 524, 46) + A.torii(328, 494, .48)
  for (let i = 0; i < 4; i++) s += line(`M${320 - i * 5} ${500 + i * 9} h${16 + i * 2}`, '#b78fb4', 2, 'opacity=".6"')
  s += A.town(-6, 244, 536, { s: .55, seed: 12, walls: ['#53386f', '#4a336b', '#5d3d74'], roofs: ['#392a5c', '#33264f'], lit: .45, dark: '#35285a' })
  s += A.viaduct(-10, 270, 546, 38, '#211b46', 70) + A.train(78, 540, 2, .66)
  s += A.town(-12, 400, 608, { s: .76, seed: 31, walls: ['#2d2658', '#342a60', '#29234f'], roofs: ['#1d1a40', '#231d48'], lit: .5 })
  s += A.poles([[34, 618, 126], [236, 612, 92]])
  const [g, gd] = lg([[0, '#1c1840', 0], [.7, BG, 1]], 0, 578, 0, H)
  s += `<defs>${gd}</defs>` + rect(0, 578, W, 64, g) + A.cat(354, 620, .7) + A.walker(142, 630, .7)
  s += A.grass(-10, 400, 640, 26, 4, BG, 8)
  return s + '</g>' + rect(0, 590, W, 6, BG)
}
// lantern-lit shopping street in one point perspective, used as a page header
export function street(W: number, H: number, seed = 2, pad = 0) {
  const r = A.rng(seed), wide = W > 600, vx = W * (wide ? .68 : .66), vy = H * .66
  let s = A.sky(W, H, [[0, '#171333'], [.4, '#33275f'], [.66, '#8c4b7c'], [.8, '#e98d86'], [1, '#ffc799']], -pad, W + pad * 2) + A.stars(W + pad * 2, H * .4, W > 600 ? 70 : 30, seed, -pad)
  const k = H / 300
  s += A.moon(W * .655, H * .24, 26 * k, 3.4)
  s += A.cloud(W * .52, H * .72, W * .2, 90 * k, 5, { rim: '#ffd9c4' }) + A.cloud(W * .8, H * .72, W * .2, 74 * k, 15, { rim: '#ffd9c4', top: '#a5709f' })
  s += A.ridge(W + pad * 2, H * .7, 34 * k, 3, '#4c376f', H, 120 * k, -pad, '#e59ab0')
  if (pad) s += rect(-pad, H * .86 + 8, pad, H, '#211b46') + A.trees(-pad * .6, H * 1.02, 240 * k, 120 * k, 7, '#1c1c44') + A.pine(-pad * .2, H, 160 * k) + A.trees(W + pad * .6, H * 1.02, 240 * k, 120 * k, 9, '#1c1c44') + A.pine(W + pad * .3, H, 180 * k)
  s += A.town(-20 - pad, vx - 250 * k, H * .86, { s: .62 * k, seed: 18, walls: ['#352964', '#3c2e6a'], roofs: ['#241d4c'], lit: .5 }) + A.town(vx + 250 * k, W + 20 + pad, H * .86, { s: .62 * k, seed: 19, walls: ['#352964', '#3c2e6a'], roofs: ['#241d4c'], lit: .5 })
  s += A.trees(vx - 420 * k, H * .9, 140 * k, 120 * k, 2) + A.pine(vx - 480 * k, H * .92, 150 * k) + A.trees(W * .08, H * 1.02, 220 * k, 90 * k, 5, '#1c1c44') + rect(0, H * .86 + 20, vx - 340 * k, H, '#211b46')
  s += A.town(vx - 130 * k, vx + 130 * k, H * .74, { s: .45 * k, seed: 8, walls: ['#43316a', '#3b2c62'], roofs: ['#2a2150'], lit: .7 })
  // street surface
  s += path(`M${vx - 36 * k} ${H * .72} H${vx + 36 * k} L${vx + 330 * k} ${H} H${vx - 330 * k} Z`, '#2a2150')
  for (let i = 1; i < 5; i++) { const y = H * .72 + (H * .28) * (i * i / 22); s += line(`M${vx - 36 * k - i * i * 17 * k} ${y} H${vx + 36 * k + i * i * 17 * k}`, '#6a4a80', 1, 'opacity=".55"') }
  // house rows receding toward the vanishing point
  const side = (dir: number, i: number) => {
    const t = [1, .7, .48, .32, .21][i], n = [1, .7, .48, .32, .21, .14][i + 1]
    const xa = vx + dir * 360 * k * t, xb = vx + dir * 360 * k * n, yb = (a: number) => vy + (H - vy) * a * 1.02, yt = (a: number) => vy - H * (.5 + (i % 2) * .08) * a
    const walls = ['#2b2154', '#342860', '#2f2459', '#3a2a63', '#33265c'][i]
    let o = path(`M${xa} ${yt(t)} L${xb} ${yt(n)} L${xb} ${yb(n)} L${xa} ${yb(t)} Z`, walls)
    o += path(`M${xa + dir * 6} ${yt(t) - 14 * t * k} L${xb} ${yt(n) - 14 * n * k} L${xb} ${yt(n) + 3} L${xa + dir * 6} ${yt(t) + 4} Z`, '#1a1638') + line(`M${xa} ${yt(t) - 14 * t * k} L${xb} ${yt(n) - 14 * n * k}`, '#d98fb0', 1.3, 'opacity=".7"')
    const q = (u0: number, u1: number, v0: number, v1: number, fill: string, ex = '') => { const X = (u: number) => xa + (xb - xa) * u, T = (u: number) => t + (n - t) * u, Y = (u: number, v: number) => yt(T(u)) + (yb(T(u)) - yt(T(u))) * v; return path(`M${X(u0)} ${Y(u0, v0)} L${X(u1)} ${Y(u1, v0)} L${X(u1)} ${Y(u1, v1)} L${X(u0)} ${Y(u0, v1)} Z`, fill, ex) }
    for (let c = 0; c < 3; c++) o += q(.1 + c * .29, .31 + c * .29, .14, .34, r() < .7 ? '#ffd58a' : '#1c1842') + q(.2 + c * .29, .212 + c * .29, .14, .34, walls)
    o += q(.04, .96, .46, .55, ['#b4485c', '#3f6f7c', '#8a4a86', '#c0664e', '#4c5a96'][(i + (dir > 0 ? 2 : 0)) % 5]) + q(.04, .96, .55, .575, '#1a1638')
    o += q(.1, .9, .6, .96, '#ffb877', 'opacity=".92"')
    for (let c = 0; c < 5; c++) o += q(.1 + c * .165, .1 + c * .165 + .09, .6, .76, ['#7a2f52', '#2f4a6e', '#5b2f66'][(i + c) % 3])
    for (let c = 1; c < 4; c++) o += q(.1 + c * .2, .1 + c * .2 + .012, .76, .96, '#2a1c3c')
    return o }
  for (let i = 4; i >= 0; i--) s += side(-1, i) + side(1, i)
  // lantern strings across the street
  for (const i of [3, 2, 1, 0]) { const t = [1, .66, .44, .29][i], y = vy - H * .46 * t, half = 330 * k * t, sag = 30 * k * t
    s += line(`M${vx - half} ${y} Q${vx} ${y + sag * 2} ${vx + half} ${y}`, '#140f2c', 1.2)
    const n = 6; for (let j = 1; j < n; j++) { const u = j / n, x = vx - half + 2 * half * u, yy = y + 4 * u * (1 - u) * sag; s += A.lantern(x, yy + 3 * t, .66 * t * k, j % 2 ? '#f0644b' : '#ff8d7e', i < 2, 4) } }
  // pines close the two ends of the street so the house rows do not stop in a straight cut
  if (wide) for (const [d, x] of [[-1, vx - 360 * k], [1, vx + 360 * k]]) s += A.pine(x + d * 44, H * .99, 150 * k) + A.pine(x + d * 4, H * 1.01, 205 * k) + A.pine(x - d * 24, H * 1.02, 120 * k)
  s += A.walker(vx - 26 * k, H * .9, .62 * k) + A.walker(vx + 2 * k, H * .895, .52 * k) + A.cat(vx + 104 * k, H * .97, .8 * k)
  return s
}

// rooftop veranda at night, behind the Four in a Row table
export function rooftop(W: number, H: number) {
  const k = W < 600 ? .55 : 1, hz = H * (W < 600 ? .66 : .7)
  let s = A.sky(W, H, [[0, '#141130'], [.35, '#211a4b'], [.55, '#372a66'], [.68, '#6c417c'], [.76, '#a9598a'], [1, '#c5708a']]) + A.stars(W, hz * .6, W < 600 ? 50 : 120, 41)
  s += A.cloud(W * .1, hz + 10, 380 * k, 190 * k, 6, { top: '#6c5090', bot: '#3d2d66', rim: '#d99bbd' }) + A.cloud(W * .9, hz + 16, 440 * k, 250 * k, 16, { top: '#75559a', bot: '#3f2e69', rim: '#f2b6c4' })
  s += A.ridge(W, hz + 8, 46 * k, 9, '#4a3470', H, 170 * k, 0, '#c988ad')
  s += A.town(-10, W + 10, hz + 58 * k, { s: .66 * k, seed: 5, walls: ['#352964', '#3c2e6a'], roofs: ['#241d4c'], lit: .5, dark: '#2a2152' })
  s += A.town(-20, W + 20, hz + 118 * k, { s: .95 * k, seed: 15, walls: ['#241e4b', '#2a2253'], roofs: ['#181536'], lit: .45 })
  s += A.poles([[W * .07, hz + 130 * k, 190 * k], [W * .2, hz + 122 * k, 140 * k]]) + A.poles([[W * .86, hz + 122 * k, 150 * k], [W * .99, hz + 134 * k, 210 * k]])
  // veranda floor and railing
  const fy = H - 118 * k
  const [g, gd] = lg([[0, '#2b2050'], [1, '#15122b']], 0, fy, 0, H)
  s += `<defs>${gd}</defs>` + rect(0, fy, W, H - fy, g)
  for (let i = -8; i <= 8; i++) s += line(`M${W / 2 + i * 70 * k} ${fy} L${W / 2 + i * 150 * k} ${H}`, '#120f26', 2, 'opacity=".8"')
  s += rect(0, fy - 62 * k, W, 8 * k, '#1a1434') + line(`M0 ${fy - 62 * k} H${W}`, '#b57ea6', 1.5, 'opacity=".7"') + rect(0, fy - 4, W, 12 * k, '#1a1434')
  for (let x = 14; x < W; x += 58 * k) s += rect(x, fy - 56 * k, 7 * k, 56 * k, '#1a1434')
  return s
}

// station platform at night, for the online room
export function platform(W: number, H: number) {
  const k = W < 600 ? .5 : 1, hz = H * .56
  let s = A.sky(W, H, [[0, '#141130'], [.22, '#251e53'], [.38, '#4a3674'], [.48, '#96548a'], [.56, '#ee9a8c'], [1, '#ee9a8c']]) + A.stars(W, H * .28, W < 600 ? 45 : 110, 63)
  s += A.moon(W * (W < 600 ? .85 : .9), H * (W < 600 ? .22 : .19), 40 * k + 6, 3)
  s += A.cloud(W * .22, hz + 4, 520 * k, 220 * k, 12, { rim: '#ffd9c4' }) + A.cloud(W * .74, hz + 8, 420 * k, 180 * k, 31, { rim: '#ffd9c4', top: '#a5709f' })
  s += A.ridge(W, hz, 50 * k, 13, '#5c3f77', H, 150 * k, 0, '#e59ab0')
  s += A.town(-10, W + 10, hz + 56 * k, { s: .7 * k, seed: 25, walls: ['#43316a', '#3b2c62'], roofs: ['#2a2150'], lit: .55, dark: '#2c2254' })
  s += rect(0, hz + 56 * k, W, H, '#1c1840')
  // tracks and train
  s += rect(0, hz + 108 * k, W, 7 * k, '#0f0d23') + A.train(W * .04, hz + 106 * k, 6, 1.5 * k)
  for (const y of [126, 146]) s += line(`M0 ${hz + y * k} H${W}`, '#8a6a9c', 2.5 * k, 'opacity=".7"')
  for (let x = 0; x < W; x += 34 * k) s += line(`M${x} ${hz + 120 * k} l${-14 * k} ${34 * k}`, '#3a2b55', 6 * k)
  const py = hz + 164 * k
  const [g, gd] = lg([[0, '#3a2d63'], [.4, '#231d49'], [1, '#15122b']], 0, py, 0, H)
  s += `<defs>${gd}</defs>` + rect(0, py, W, H - py, g) + rect(0, py, W, 8 * k, '#b98ab4') + rect(0, py + 16 * k, W, 9 * k, '#ffd58a', 'opacity=".75"')
  return s
}

// the river at night, with its arched bridge
export function river(W: number, H: number) {
  const k = W < 600 ? .5 : 1, hz = H * (W < 600 ? .5 : .66)
  let s = A.sky(W, H, [[0, '#110e29'], [.3, '#1f1946'], [.52, '#3d2c66'], [.66, '#80487c'], [1, '#80487c']]) + A.stars(W, hz * .7, W < 600 ? 40 : 100, 88)
  s += A.cloud(W * .08, hz, 420 * k, 150 * k, 44, { top: '#5a427f', bot: '#332658', rim: '#c58ab4' }) + A.cloud(W * .93, hz, 400 * k, 180 * k, 45, { top: '#5a427f', bot: '#332658', rim: '#c58ab4' })
  s += A.ridge(W, hz - 4, 30 * k, 23, '#35285e', H, 130 * k, 0, '#b9789f')
  s += A.town(-10, W + 10, hz + 14 * k, { s: .6 * k, seed: 51, walls: ['#2b2255', '#322760'], roofs: ['#1c1840'], lit: .6 })
  const wy = hz + 14 * k
  const [g, gd] = lg([[0, '#6a3e74'], [.25, '#34285f'], [1, '#141130']], 0, wy, 0, H)
  s += `<defs>${gd}</defs>` + rect(0, wy, W, H - wy, g)
  const r = A.rng(9)
  for (let i = 0; i < (W < 600 ? 40 : 90); i++) s += rect(r() * W, wy + 4 + r() * (H - wy), 10 + r() * 34, 1.4, '#cbb6f0', 'rx=".7" opacity=".16"')
  // arched bridge with lanterns
  const by = hz + 62 * k
  s += path(`M-10 ${by + 26 * k} Q${W / 2} ${by - 52 * k} ${W + 10} ${by + 26 * k} V${by + 44 * k} Q${W / 2} ${by - 32 * k} -10 ${by + 44 * k} Z`, '#161231')
  for (let i = 1; i < 12; i++) { const u = i / 12, x = -10 + (W + 20) * u, y = by + 26 * k - 4 * u * (1 - u) * 39 * k
    s += line(`M${x} ${y} v${-20 * k}`, '#161231', 4 * k) + circ(x, y - 23 * k, 7 * k, '#ffcf8a', 'opacity=".3"') + circ(x, y - 23 * k, 3.6 * k, '#ffd58a')
    if (i % 2) s += rect(x - 6 * k, y + 14 * k, 12 * k, 60 * k, '#161231') }
  s += line(`M-10 ${by + 6 * k} Q${W / 2} ${by - 72 * k} ${W + 10} ${by + 6 * k}`, '#161231', 5 * k)
  s += A.grass(-10, W * .26, H, 62 * k, 71, '#0e0c20') + A.grass(W * .76, W + 10, H, 74 * k, 72, '#0e0c20')
  return s
}

type Burst = [x: number, y: number, size: number, colour: string]
const bursts = (narrow: boolean): Burst[] => narrow ? [[70, 118, 66, '#ff9dc6'], [322, 92, 56, '#ffd58a'], [330, 250, 40, '#8fe0c0'], [44, 270, 30, '#ffd58a']]
  : [[190, 210, 150, '#ff9dc6'], [430, 112, 82, '#8fe0c0'], [1180, 196, 168, '#ffd58a'], [1352, 396, 86, '#ff9dc6'], [960, 90, 70, '#b9a4ff'], [72, 420, 72, '#ffd58a']]
// Fireworks and their reflections, on the same canvas as the river behind them.
export function fireworks(W: number, H: number) {
  const k = W < 600 ? .5 : 1, wy = H * (W < 600 ? .5 : .66) + 14 * k
  const all = bursts(W < 600), r = A.rng(9)
  let s = ''
  all.forEach(([x, y, R, c], i) => { s += A.firework(x, y, R, c, '#fff4dc', i + 3) })
  all.forEach(([x, , R, c]) => { for (let i = 0; i < 9; i++) { const yy = wy + 8 + i * (i + 7) * 1.5 * k; const w = R * (.7 - i * .05) * (.6 + r() * .6); s += rect(x - w / 2 + (r() - .5) * 22, yy, w, 2.6, c, `rx="1.300" opacity="${(.55 - i * .045).toFixed(2)}"`) } })
  return s
}
// A quieter night for a loss or a draw: paper lanterns drifting down the river.
export function floating(W: number, H: number) {
  const k = W < 600 ? .55 : 1, wy = H * (W < 600 ? .5 : .66)
  const spots = W < 600 ? [[40, 90, 1], [330, 140, .8], [70, 210, .6], [350, 250, .9]] : [[150, 90, 1.1], [330, 150, .8], [90, 210, 1.3], [1110, 120, .9], [1300, 180, 1.3], [1210, 70, .6]]
  let s = ''
  for (const [x, dy, z] of spots) { const y = wy + dy * k, u = z * k * 1.2
    s += A.lantern(x, y - 38 * u, u, '#f0a05a', true, 0) + rect(x - 20 * u, y + 2 * u, 40 * u, 6 * u, '#3a2440', `rx="${3 * u}"`)
    for (let i = 0; i < 4; i++) s += rect(x - (14 - i * 2) * u, y + (16 + i * 9) * u, (28 - i * 4) * u, 2.4, '#ffcf8a', `rx="1.2" opacity="${.5 - i * .1}"`) }
  return s
}
