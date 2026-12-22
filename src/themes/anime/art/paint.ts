export type Stop = [number, string, number?]
type Paint = [url: string, def: string]
// Painted layers for the Anime theme. Light always comes from the moon (upper right).
let N = 0
export const uid = (p: string) => `an-${p}-${++N}`
export const rng = (seed: number) => { let s = seed; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
const f = (n: number) => Math.round(n * 10) / 10
export const lg = (stops: Stop[], x1: number, y1: number, x2: number, y2: number): Paint => { const id = uid('l'); return [`url(#${id})`, `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops.map(s => `<stop offset="${s[0]}" stop-color="${s[1]}" stop-opacity="${s[2] ?? 1}"/>`).join('')}</linearGradient>`] }
export const rg = (stops: Stop[], cx: number, cy: number, r: number): Paint => { const id = uid('r'); return [`url(#${id})`, `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}">${stops.map(s => `<stop offset="${s[0]}" stop-color="${s[1]}" stop-opacity="${s[2] ?? 1}"/>`).join('')}</radialGradient>`] }
export const rect = (x: number, y: number, w: number, h: number, fill: string, extra = '') => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${fill}" ${extra}/>`
export const circ = (x: number, y: number, r: number, fill: string, extra = '') => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fill}" ${extra}/>`
export const path = (d: string, fill: string, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`
export const line = (d: string, stroke: string, w: number, extra = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`
export function sky(w: number, h: number, stops: Stop[], x = 0, span = w) { const [u, d] = lg(stops, 0, 0, 0, h); return `<defs>${d}</defs>${rect(x, 0, span, h, u)}` }
export function stars(w: number, h: number, n: number, seed: number, x0 = 0, y0 = 0) { const r = rng(seed); let s = ''
  for (let i = 0; i < n; i++) { const x = x0 + r() * w, y = y0 + r() * r() * h; const s0 = r() < .08 ? 1.9 : .6 + r() * .7
    s += circ(x, y, s0, r() < .2 ? '#ffe3b0' : '#e9e4ff', `opacity="${f(.35 + r() * .6)}"`) } return s }
export function moon(x: number, y: number, r: number, halo = 3.2) { const [h, hd] = rg([[0, '#ffe2a8', .55], [.32, '#ffd58a', .26], [.62, '#ffb8a0', .09], [1, '#ffb8a0', 0]], x, y, r * halo)
  const [m, md] = lg([[0, '#fff8e4'], [.55, '#ffe6ae'], [1, '#f7c278']], x + r * .6, y - r, x - r * .6, y + r)
  const c = (dx: number, dy: number, rx: number, ry: number, o: number) => `<ellipse cx="${f(x + dx * r)}" cy="${f(y + dy * r)}" rx="${f(rx * r)}" ry="${f(ry * r)}" fill="#e0a566" opacity="${o}"/>`
  return `<defs>${hd}${md}</defs>${circ(x, y, r * halo, h)}${circ(x, y, r, m)}${c(-.32, -.22, .24, .19, .3)}${c(-.12, .34, .15, .12, .28)}${c(.36, .14, .1, .1, .24)}${c(-.52, .2, .09, .11, .24)}${c(.12, -.5, .12, .07, .22)}${c(-.22, -.14, .11, .09, .2)}` }

// tall cumulus: rim light on the moon side, flat base
export function cloud(cx: number, base: number, W: number, H: number, seed: number, o: { top?: string; bot?: string; rim?: string; glint?: string; dx?: number; op?: number } = {}) {
  const { top = '#8d6aa8', bot = '#4b3672', rim = '#ffd9c4', glint = '#e9a9c2', dx = 1, op = 1 } = o
  const r = rng(seed), lv = [[8, 1, .2, .17], [6, .8, .25, .36], [4, .56, .24, .55], [3, .3, .19, .72]]
  const cs: number[][] = []
  lv.forEach(([n, span, rad, lift], L) => { for (let i = 0; i < n; i++) { const u = n === 1 ? 0 : i / (n - 1) * 2 - 1
    const rr = H * rad * (.78 + r() * .45) * (1 - Math.abs(u) * .25)
    const x = cx + u * span * (W / 2 - rr) + (r() - .5) * W * .05 + (L > 1 ? W * .03 : 0)
    const y = Math.min(base - rr, base - H * lift - (r() - .5) * H * .1 + Math.abs(u) * H * lift * .35)
    cs.push([x, y, rr, L]) } })
  const [g, gd] = lg([[0, top], [1, bot]], 0, base - H, 0, base)
  const ox = dx * H * .028, oy = -H * .032
  let s = `<defs>${gd}</defs><g opacity="${op}">`
  s += cs.map(c => circ(c[0] + ox, c[1] + oy, c[2], rim)).join('')
  s += cs.map(c => circ(c[0], c[1], c[2], g)).join('')
  s += cs.filter(c => c[3] > 0).sort((a, b) => b[1] - a[1]).reverse().map(c => circ(c[0] + ox * 1.6, c[1] + oy * 1.6, c[2] * .86, glint, 'opacity=".3"') + circ(c[0], c[1] + 1, c[2] * .86, g)).join('')
  s += rect(cx - W / 2 + H * .2, base - H * .18, W - H * .4, H * .18, g)
  return s + '</g>'
}
export function streak(x: number, y: number, w: number, h: number, c: string, op = .6) { return `<g opacity="${op}">${rect(x, y, w, h, c, `rx="${h / 2}"`)}${rect(x + w * .18, y - h * .7, w * .42, h, c, `rx="${h / 2}"`)}${rect(x + w * .55, y + h * .8, w * .36, h * .6, c, `rx="${h * .3}"`)}</g>` }

export function ridge(w: number, y: number, amp: number, seed: number, fill: string, bottom: number, step = 180, x0 = 0, rim?: string) { const r = rng(seed); const p: number[][] = []
  for (let x = x0 - step; x <= x0 + w + step * 2; x += step) p.push([x, y - r() * amp])
  let d = `M${p[0][0]} ${f(p[0][1])}`
  for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]]; d += ` C${f(a[0] + step * .5)} ${f(a[1])} ${f(b[0] - step * .5)} ${f(b[1])} ${b[0]} ${f(b[1])}` }
  return (rim ? line(d, rim, 1.6, 'opacity=".55"') : '') + path(d + ` V${bottom} H${p[0][0]} Z`, fill) }

export function town(x0: number, x1: number, base: number, o: { s?: number; seed?: number; walls: string[]; roofs: string[]; rim?: string; lit?: number; win?: string; dark?: string }) {
  const { s = 1, seed = 3, walls, roofs, rim = '#e59ab0', lit = .5, win = '#ffd58a', dark = '#1d1840' } = o
  const r = rng(seed); let x = x0, out = ''
  while (x < x1) {
    const w = (38 + r() * 46) * s, h = (24 + r() * 38) * s, wall = walls[r() * walls.length | 0], roof = roofs[r() * roofs.length | 0]
    const y = base - h, kind = r()
    out += rect(x, y, w, h + 30 * s, wall)
    if (kind < .45) { const rh = (13 + r() * 9) * s
      out += path(`M${f(x - 5 * s)} ${f(y + 2)} L${f(x + w / 2)} ${f(y - rh)} L${f(x + w + 5 * s)} ${f(y + 2)} Z`, roof) + line(`M${f(x + w / 2)} ${f(y - rh)} L${f(x + w + 5 * s)} ${f(y + 1)}`, rim, 1.4 * s, 'opacity=".75"') }
    else if (kind < .82) { const rh = (9 + r() * 6) * s
      out += path(`M${f(x - 5 * s)} ${f(y + 2)} L${f(x + w * .2)} ${f(y - rh)} H${f(x + w * .8)} L${f(x + w + 5 * s)} ${f(y + 2)} Z`, roof) + line(`M${f(x + w * .2)} ${f(y - rh)} H${f(x + w * .8)} L${f(x + w + 5 * s)} ${f(y + 1)}`, rim, 1.3 * s, 'opacity=".7"') }
    else { out += rect(x - 2 * s, y - 4 * s, w + 4 * s, 5 * s, roof) + rect(x + w * .55, y - 13 * s, 10 * s, 9 * s, roof) + line(`M${f(x + w - 2)} ${f(y - 3 * s)} h${f(3 * s)}`, rim, 1.4) + line(`M${f(x + w * .25)} ${f(y - 4 * s)} v${f(-12 * s)} m${f(-4 * s)} ${f(3 * s)} h${f(8 * s)}`, roof, 1.5 * s) }
    const cols = Math.max(1, (w / (17 * s)) | 0), rows = h > 44 * s ? 2 : 1
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const on = r() < lit
      const wx = x + 7 * s + i * (w - 14 * s) / cols, wy = y + 8 * s + j * 18 * s
      out += rect(wx, wy, 8 * s, 9 * s, on ? win : dark, `rx="${s}"${on ? ` opacity="${f(.75 + r() * .25)}"` : ''}`)
      if (on) out += line(`M${f(wx + 4 * s)} ${f(wy)} v${f(9 * s)}`, wall, .9 * s) }
    x += w + r() * 8 * s - 2
  }
  return out }

export function poles(list: number[][], c = '#171335') { let s = ''
  for (const [x, y, h] of list) { s += path(`M${x - 3} ${y} L${x - 1.6} ${y - h} h3.2 L${x + 3} ${y} Z`, c) + rect(x - 20, y - h + 8, 40, 3.2, c) + rect(x - 15, y - h + 20, 30, 3, c) + rect(x + 3, y - h + 30, 8, 13, c, 'rx="2"')
    for (const d of [-18, -10, 10, 18]) s += rect(x + d - 1.5, y - h + 3, 3, 5, c) }
  for (let i = 1; i < list.length; i++) { const [ax, ay, ah] = list[i - 1], [bx, by, bh] = list[i]
    for (const [dx, dy] of [[-18, 4], [18, 4], [-12, 18], [12, 18]]) s += line(`M${ax + dx} ${ay - ah + dy} Q${(ax + bx) / 2 + dx} ${(ay - ah + by - bh) / 2 + dy + 34} ${bx + dx} ${by - bh + dy}`, c, 1.1, 'opacity=".85"') }
  return s }

export function train(x: number, y: number, cars: number, s = 1) { let o = ''
  for (let i = 0; i < cars; i++) { const cx = x + i * 92 * s
    o += rect(cx, y - 30 * s, 88 * s, 27 * s, '#3b3170', `rx="${6 * s}"`) + rect(cx, y - 30 * s, 88 * s, 4 * s, '#a983b8', `rx="${2 * s}"`) + rect(cx, y - 11 * s, 88 * s, 3 * s, '#ff9dc6', 'opacity=".8"')
    for (let k = 0; k < 6; k++) o += rect(cx + (7 + k * 13) * s, y - 23 * s, 9 * s, 10 * s, '#ffe0a0', `rx="${1.5 * s}"`)
    o += circ(cx + 16 * s, y - 2 * s, 3.5 * s, '#120f28') + circ(cx + 72 * s, y - 2 * s, 3.5 * s, '#120f28') }
  return o }
export function viaduct(x0: number, x1: number, y: number, depth: number, c = '#211b46', span = 110) { let d = `M${x0} ${y} H${x1} V${y + depth} H${x0} Z`; let o = path(d, c)
  for (let x = x0 + 30; x < x1; x += span) o += path(`M${x} ${y + depth} V${y + 26} q${(span - 26) / 2} -22 ${span - 26} 0 V${y + depth} Z`, '#3a2b63', 'opacity=".75"')
  o += line(`M${x0} ${y + 1} H${x1}`, '#b98ab4', 2, 'opacity=".6"')
  for (let x = x0; x < x1; x += 22) o += line(`M${x} ${y} v-9`, c, 2); o += line(`M${x0} ${y - 9} H${x1}`, c, 2)
  return o }

export function torii(x: number, y: number, s = 1) { const v = '#f0644b', d = '#b63e3c', k = '#2a1c3c'
  const p = (dx: number) => path(`M${x + dx - 6 * s} ${y} L${x + dx - 4.4 * s} ${y - 92 * s} h${8.8 * s} L${x + dx + 6 * s} ${y} Z`, d) + path(`M${x + dx} ${y} L${x + dx} ${y - 92 * s} h${4.4 * s} L${x + dx + 6 * s} ${y} Z`, v) + rect(x + dx - 8 * s, y - 8 * s, 16 * s, 10 * s, k)
  return p(-38 * s) + p(38 * s) + rect(x - 52 * s, y - 72 * s, 104 * s, 8 * s, v) + rect(x - 52 * s, y - 66 * s, 104 * s, 2.5 * s, d)
    + rect(x - 5 * s, y - 92 * s, 10 * s, 20 * s, d)
    + path(`M${x - 60 * s} ${y - 101 * s} Q${x} ${y - 90 * s} ${x + 60 * s} ${y - 101 * s} L${x + 57 * s} ${y - 90 * s} Q${x} ${y - 82 * s} ${x - 57 * s} ${y - 90 * s} Z`, v)
    + path(`M${x - 66 * s} ${y - 110 * s} Q${x} ${y - 97 * s} ${x + 66 * s} ${y - 110 * s} L${x + 61 * s} ${y - 101 * s} Q${x} ${y - 90 * s} ${x - 61 * s} ${y - 101 * s} Z`, k)
    + line(`M${x - 66 * s} ${y - 110 * s} Q${x} ${y - 97 * s} ${x + 66 * s} ${y - 110 * s}`, '#ffb3a0', 1.6 * s, 'opacity=".8"') }

export function trees(cx: number, base: number, w: number, h: number, seed: number, c = '#1f2450', rim = '#7a6aa8') { const r = rng(seed); const cs: number[][] = []
  for (let i = 0; i < 16; i++) { const u = r() * 2 - 1; const rr = h * (.16 + r() * .2); cs.push([cx + u * (w / 2 - rr), base - rr * .6 - r() * (h - rr * 1.6) * (1 - u * u * .7), rr]) }
  return cs.map(c2 => circ(c2[0] + 2.5, c2[1] - 3, c2[2], rim)).join('') + cs.map(c2 => circ(c2[0], c2[1], c2[2], c)).join('') + rect(cx - w / 2 + h * .2, base - h * .25, w - h * .4, h * .3, c) }
export function pine(x: number, base: number, h: number, c = '#1a1b42') { let s = rect(x - 2, base - h * .2, 4, h * .2, c)
  for (let i = 0; i < 4; i++) { const y = base - h * .14 - i * h * .2, w = h * (.28 - i * .045); s += path(`M${f(x - w)} ${f(y)} Q${f(x)} ${f(y - h * .08)} ${f(x + w)} ${f(y)} L${f(x)} ${f(y - h * .34)} Z`, c) } return s }

export function grass(x0: number, x1: number, y: number, h: number, seed: number, c: string, gap = 7) { const r = rng(seed); let d = ''
  for (let x = x0; x < x1; x += gap * (.5 + r())) { const hh = h * (.35 + r() * .65), b = (r() - .4) * h * .5, w = 2 + r() * 3
    d += `M${f(x - w)} ${y + 8} Q${f(x - w / 3 + b * .3)} ${f(y - hh * .6)} ${f(x + b)} ${f(y - hh)} Q${f(x + w / 2 + b * .3)} ${f(y - hh * .55)} ${f(x + w)} ${y + 8} Z` }
  return path(d, c) }

export function flower(x: number, y: number, s: number, rot = 0, c = '#ff9dc6') { let p = ''
  for (let i = 0; i < 5; i++) p += `<path transform="rotate(${i * 72})" d="M0 0 C-7 -4 -8 -12 -3.500 -14 L0 -11.500 L3.500 -14 C8 -12 7 -4 0 0 Z" fill="${c}"/>`
  return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${f(s)})">${p}<circle r="3.2" fill="#ffd58a"/><circle r="1.4" fill="#c4487a"/></g>` }
export function petal(x: number, y: number, s: number, rot: number, op = .95, c = '#ffb4d2') { return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${f(s)})" opacity="${op}"><path d="M0 7 C-7 2 -6 -6 -2.500 -7 L0 -4.500 L2.500 -7 C6 -6 7 2 0 7 Z" fill="${c}"/></g>` }
export const petals = (list: [number, number, number, number, number?][]) => list.map(p => petal(...p)).join('')
// branch drawn from origin pointing right and slightly down; mirror with sx=-1
export function branch(x: number, y: number, s = 1, sx = 1, seed = 5) { const r = rng(seed); const c = '#54284a'
  let o = `<g transform="translate(${x} ${y}) scale(${s * sx} ${s})">`
  o += path('M-20 -16 C50 -8 96 8 142 30 C176 46 214 46 262 40 L262 44 C216 56 170 58 134 44 C92 28 44 20 -20 24 Z', c)
  o += line('M78 14 C104 -12 130 -26 170 -30', c, 7) + line('M128 -20 C140 -34 148 -44 164 -50', c, 3.5) + line('M150 42 C170 66 190 80 226 88', c, 6) + line('M196 76 C200 90 198 98 194 108', c, 3) + line('M40 8 C52 34 56 46 76 60', c, 5) + line('M212 45 C232 30 244 18 268 14', c, 4)
  o += line('M-10 -8 C50 0 96 14 142 36', '#c0709a', 2.4)
  const spots = [[170, -32], [164, -50], [140, -22], [110, -10], [262, 40], [268, 14], [240, 24], [226, 88], [204, 82], [194, 108], [76, 60], [58, 44], [134, 40], [184, 50]]
  for (const [px, py] of spots) { const n = 2 + (r() * 3 | 0)
    for (let i = 0; i < n; i++) o += flower(px + (r() - .5) * 30, py + (r() - .5) * 24, .55 + r() * .55, r() * 72, ['#ff9dc6', '#ffb8d6', '#f586b4'][r() * 3 | 0])
    o += circ(px + (r() - .5) * 38, py + (r() - .5) * 30, 3, '#e06a9c') }
  return o + '</g>' }

export function lantern(x: number, y: number, s = 1, c = '#f0644b', glow = true, cord = 14) { const [g, gd] = rg([[0, '#ffcf8a', .5], [1, '#ffcf8a', 0]], x, y + 18 * s, 44 * s)
  const [b, bd] = lg([[0, '#ffd08a'], [.45, c], [1, '#a5323f']], x + 14 * s, y, x - 14 * s, y + 36 * s)
  let o = `<defs>${gd}${bd}</defs>` + (glow ? circ(x, y + 18 * s, 44 * s, g) : '') + line(`M${x} ${y - cord * s} v${cord * s}`, '#1a1230', 1.4 * s)
  o += `<ellipse cx="${x}" cy="${y + 18 * s}" rx="${15 * s}" ry="${18 * s}" fill="${b}"/>`
  for (const k of [-9, 0, 9]) o += line(`M${x - 13 * s} ${y + (18 + k) * s} q${13 * s} ${4 * s} ${26 * s} 0`, '#7c2434', .9 * s, 'opacity=".55"')
  o += rect(x - 8 * s, y - 1.5 * s, 16 * s, 5 * s, '#241636', `rx="${1.5 * s}"`) + rect(x - 8 * s, y + 33 * s, 16 * s, 5 * s, '#241636', `rx="${1.5 * s}"`) + line(`M${x} ${y + 38 * s} v${9 * s}`, '#ffd58a', 2.4 * s)
  return o }

export function firework(x: number, y: number, R: number, c: string, c2 = '#fff1d0', seed = 1, op = 1) { const r = rng(seed); const [g, gd] = rg([[0, c, .35], [1, c, 0]], x, y, R * 1.35)
  let o = `<defs>${gd}</defs><g opacity="${op}">` + circ(x, y, R * 1.35, g); const n = 22
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + r() * .1, L = R * (.86 + r() * .2); const ca = Math.cos(a), sa = Math.sin(a), sag = R * .1
    o += line(`M${f(x + ca * R * .38)} ${f(y + sa * R * .38)} Q${f(x + ca * L * .78)} ${f(y + sa * L * .78)} ${f(x + ca * L)} ${f(y + sa * L + sag)}`, c, 2.2)
    o += circ(x + ca * L, y + sa * L + sag, 2.6, c2)
    if (i % 2 === 0) o += circ(x + ca * R * .55, y + sa * R * .55, 1.8, c2) + line(`M${f(x + ca * R * .14)} ${f(y + sa * R * .14)} L${f(x + ca * R * .3)} ${f(y + sa * R * .3)}`, c2, 1.6) }
  return o + '</g>' }

export function cat(x: number, y: number, s = 1, c = '#120f28') { return `<g transform="translate(${x} ${y}) scale(${s})">${path('M-10 0 C-14 -14 -8 -22 -3 -24 L-6 -37 L1 -32 L7 -32 L13 -37 L11 -25 C14 -21 13 -15 10 -13 C15 -8 14 -2 12 0 Z', c)}${line('M-9 -2 C-22 0 -26 -10 -20 -18', c, 3.6)}${line('M13 -34 L11 -26 C14 -22 13 -16 10 -13', '#e59ab0', 1.2)}${circ(1, -27, 1.3, '#ffd58a')}${circ(8, -27, 1.3, '#ffd58a')}</g>` }
// someone walking home, seen from behind
export function walker(x: number, y: number, s = 1) { const c = '#140f2c'; return `<g transform="translate(${x} ${y}) scale(${s})">${path('M-7 -22 L-9 0 H-4 L0 -18 L3 0 H8 L6 -22 Z', c)}${path('M-10 -48 Q0 -55 10 -48 L11 -20 H-11 Z', c)}${circ(0, -60, 8.5, c)}${line('M9 -45 L14 -24', c, 4.5)}${rect(10, -26, 13, 10, '#3a2450', 'rx="2"')}${line('M7 -66 C10 -62 9 -56 7 -53 M10 -47 L11 -22', '#ffb9c4', 1.4)}</g>` }
