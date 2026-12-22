// The office drawing kit: light comes from the left, contact shadows fall right. Markup only, shown through <Art>.
export const C = { wall: '#e8e5de', wood: '#b98a5e', wood2: '#8f6540', paper: '#ffffff', manila: '#ecd9a6', text: '#22303c', muted: '#55636f', blue: '#245a8c', red: '#c0392b', yellow: '#f6d860', green: '#4f7f5c' }
export const f = (v: number) => +v.toFixed(1)
export type Stop = [offset: number, colour: string, opacity?: number]
let ids = 0
export function grad(stops: Stop[], x2 = 1, y2 = 0) {
  const id = `og${++ids}`
  return { def: `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`, url: `url(#${id})` }
}
export const rect = (x: number, y: number, w: number, h: number, fill: string, r = 0, extra = '') => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${r}" fill="${fill}" ${extra}/>`
export const grect = (x: number, y: number, w: number, h: number, stops: Stop[], r = 0, x2 = 1, y2 = 0, extra = '') => { const g = grad(stops, x2, y2); return g.def + rect(x, y, w, h, g.url, r, extra) }
export const poly = (points: string, fill: string, extra = '') => `<polygon points="${points}" fill="${fill}" ${extra}/>`
export const circ = (x: number, y: number, r: number, fill: string, extra = '') => `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="${fill}" ${extra}/>`
export const ell = (x: number, y: number, rx: number, ry: number, fill: string, extra = '') => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`
export const path = (d: string, fill = 'none', extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`
export const line = (x1: number, y1: number, x2: number, y2: number, colour: string, w = 2, extra = '') => `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${colour}" stroke-width="${w}" stroke-linecap="round" ${extra}/>`
export const g = (inner: string, x = 0, y = 0, s = 1, r = 0) => `<g transform="translate(${f(x)} ${f(y)})${r ? ` rotate(${r})` : ''}${s !== 1 ? ` scale(${s})` : ''}">${inner}</g>`
export const txt = (x: number, y: number, s: string, size: number, fill: string) => `<text x="${x}" y="${y}" font-family="Zilla Slab, serif" font-weight="700" font-size="${size}" fill="${fill}" text-anchor="middle">${s}</text>`
export const times = (n: number, draw: (i: number) => string) => Array.from({ length: n }, (_, i) => draw(i)).join('')
export const svg = (viewBox: string, inner: string, align = 'xMidYMid meet') => `<svg viewBox="${viewBox}" preserveAspectRatio="${align}">${inner}</svg>`
export const shadow = (x: number, y: number, rx: number, ry = 6, o = .2) => ell(x + rx * .18, y, rx * 1.12, ry * 1.35, '#2b2014', `opacity="${f(o * .4)}"`) + ell(x + rx * .08, y, rx, ry, '#2b2014', `opacity="${o}"`)
