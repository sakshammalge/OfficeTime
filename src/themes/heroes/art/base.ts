// The comic drawing kit: ink outlines, flat colour, one hard shadow shape per form.
export const C = { ink: '#0b1020', yellow: '#ffd23f', red: '#e5383b', red2: '#a9202c', cobalt: '#2f6bff', cobalt2: '#1c45b8', paper: '#fff6e0', paper2: '#f2dfae', navy: '#142445', navy2: '#1f3663', light: '#f5f8ff', muted: '#afc0de', gold: '#ffab2e', orange: '#f4752f', green: '#3fbf6a' }
const I = C.ink

export const n = (v: number) => Math.round(v * 10) / 10
export const rng = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

let uid = 0
export function grad(stops: [number, string][]) {
  const id = `hg${++uid}`
  return { fill: `url(#${id})`, def: `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient></defs>` }
}

export const svg = (w: number, h: number, body: string, { vb = `0 0 ${n(w)} ${n(h)}`, fit = 'xMidYMid slice', open = false } = {}) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" preserveAspectRatio="${fit}"${open ? ' overflow="visible"' : ''}>${body}</svg>`
const line = (sw: number, s: string) => sw ? ` stroke="${s}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"` : ''
export const R = (x: number, y: number, w: number, h: number, f: string, sw = 0, s = I, rx = 0) =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${f}"${line(sw, s)}${rx ? ` rx="${rx}"` : ''}/>`
export const P = (d: string, f: string, sw = 0, s = I, extra = '') => `<path d="${d}" fill="${f}"${line(sw, s)} ${extra}/>`
export const O = (cx: number, cy: number, r: number, f: string, sw = 0, s = I, extra = '') =>
  `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" fill="${f}"${line(sw, s)} ${extra}/>`
export const E = (cx: number, cy: number, rx: number, ry: number, f: string, sw = 0, extra = '') =>
  `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}" fill="${f}"${line(sw, I)} ${extra}/>`
export const G = (transform: string, body: string) => `<g transform="${transform}">${body}</g>`

export function rays(cx: number, cy: number, r: number, count: number, color: string, opacity = 1, spread = .5, off = 0, r0 = 0) {
  let d = ''
  for (let i = 0; i < count; i++) {
    const a = off + i * 2 * Math.PI / count, b = a + 2 * Math.PI / count * spread
    d += `M${n(cx + r0 * Math.cos((a + b) / 2))} ${n(cy + r0 * Math.sin((a + b) / 2))}L${n(cx + r * Math.cos(a))} ${n(cy + r * Math.sin(a))}L${n(cx + r * Math.cos(b))} ${n(cy + r * Math.sin(b))}Z`
  }
  return P(d, color, 0, I, `opacity="${opacity}"`)
}
// Halftone: dots shrink away from the corner (fx, fy).
export function halftone(x: number, y: number, w: number, h: number, color: string, step = 14, max = 5, fx = 0, fy = 1, opacity = 1) {
  let d = '', count = 0, row = 0
  const px = x + fx * w, py = y + fy * h, far = Math.hypot(w, h) * .8
  for (let j = y + step / 2; j < y + h; j += step * .87, row++) for (let i = x + step / 2 + (row % 2) * step / 2; i < x + w; i += step) {
    const r = max * (1 - Math.hypot(i - px, j - py) / far)
    if (r > .8 && count < 290) { d += `M${n(i - r)} ${n(j)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0Z`; count++ }
  }
  return P(d, color, 0, I, `opacity="${opacity}"`)
}
export function star(cx: number, cy: number, r: number, f: string, sw = 0, k = .45, points = 5) {
  let d = ''
  for (let i = 0; i < points * 2; i++) {
    const a = (-90 + i * 180 / points) * Math.PI / 180, q = i % 2 ? r * k : r
    d += (i ? 'L' : 'M') + n(cx + q * Math.cos(a)) + ' ' + n(cy + q * Math.sin(a))
  }
  return P(d + 'Z', f, sw)
}
export function jag(cx: number, cy: number, rx: number, ry: number, points: number, f: string, sw = 4, seed = 3, k = .72, extra = '') {
  const g = rng(seed)
  let d = ''
  for (let i = 0; i < points * 2; i++) {
    const a = i * Math.PI / points, q = i % 2 ? k : .88 + g() * .14
    d += (i ? 'L' : 'M') + n(cx + rx * q * Math.cos(a)) + ' ' + n(cy + ry * q * Math.sin(a))
  }
  return P(d + 'Z', f, sw, I, extra)
}
export const bolt = (cx: number, cy: number, s: number, f: string, sw = 3) =>
  P(`M${n(cx + s * .18)} ${n(cy - s)}L${n(cx - s * .62)} ${n(cy + s * .14)}H${n(cx - s * .08)}L${n(cx - s * .22)} ${n(cy + s)}L${n(cx + s * .64)} ${n(cy - s * .2)}H${n(cx + s * .08)}Z`, f, sw)
export const text = (x: number, y: number, size: number, f: string, value: string) =>
  `<text x="${x}" y="${y}" font-family="Barlow Condensed, sans-serif" font-style="italic" font-weight="900" font-size="${size}" text-anchor="middle" fill="${f}">${value}</text>`
