// Small drawing helpers shared by the canvas games, and a cache for the scenery that never moves.
export type Ctx = CanvasRenderingContext2D
export const TAU = Math.PI * 2

export function disc(ctx: Ctx, x: number, y: number, r: number, fill: string | CanvasGradient) {
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.fill()
}
export function box(ctx: Ctx, x: number, y: number, w: number, h: number, r: number | number[], fill: string | CanvasGradient) {
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.fill()
}
export function shape(ctx: Ctx, points: number[], fill: string | CanvasGradient) {
  ctx.fillStyle = fill
  ctx.beginPath()
  for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1])
  ctx.closePath()
  ctx.fill()
}
export function line(ctx: Ctx, points: number[], stroke: string, width: number) {
  ctx.strokeStyle = stroke
  ctx.lineWidth = width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1])
  ctx.stroke()
}
// An outline around whatever path was filled last.
export function ink(ctx: Ctx, stroke = '#0b1020', width = 2) {
  ctx.strokeStyle = stroke
  ctx.lineWidth = width
  ctx.lineJoin = 'round'
  ctx.stroke()
}
export function gradient(ctx: Ctx, y0: number, y1: number, stops: [number, string][]) {
  const fill = ctx.createLinearGradient(0, y0, 0, y1)
  for (const [at, colour] of stops) fill.addColorStop(at, colour)
  return fill
}
export function glow(ctx: Ctx, x: number, y: number, r: number, colour: string) {
  const fill = ctx.createRadialGradient(x, y, 0, x, y, r)
  fill.addColorStop(0, colour)
  fill.addColorStop(1, colour.slice(0, 7) + '00')
  disc(ctx, x, y, r, fill)
}
// The same numbers every time, so scenery does not jump between paints.
export function random(seed: number) {
  let value = seed
  return () => (value = value * 48271 % 2147483647) / 2147483647
}

export function stars(ctx: Ctx, w: number, h: number, count: number, seed = 7, colour = '#ffffff') {
  const next = random(seed)
  for (let i = 0; i < count; i++) {
    ctx.globalAlpha = 0.25 + next() * 0.6
    disc(ctx, next() * w, next() * h, 0.5 + next(), colour)
  }
  ctx.globalAlpha = 1
}
export function moon(ctx: Ctx, x: number, y: number, r: number) {
  glow(ctx, x, y, r * 3, '#ffd58a40')
  disc(ctx, x, y, r, '#ffe7b0')
  disc(ctx, x - r * 0.3, y - r * 0.2, r * 0.22, '#f3cf8a')
  disc(ctx, x + r * 0.32, y + r * 0.3, r * 0.16, '#f3cf8a')
}
export function cloud(ctx: Ctx, x: number, y: number, w: number, fill: string, rim: string) {
  const bumps = [[-0.36, 0.06, 0.14], [-0.18, -0.06, 0.19], [0.05, -0.12, 0.23], [0.27, -0.02, 0.18], [0.42, 0.08, 0.11]]
  for (const [dx, dy, r] of bumps) disc(ctx, x + dx * w, y + dy * w - 2, r * w, rim)
  for (const [dx, dy, r] of bumps) disc(ctx, x + dx * w, y + dy * w, r * w, fill)
  box(ctx, x - w * 0.5, y + w * 0.02, w, w * 0.3, w * 0.12, fill)
}
// A row of pitched roofs with a few lit windows.
export function town(ctx: Ctx, width: number, base: number, scale: number, wall: string, roof: string, seed = 81) {
  const next = random(seed)
  for (let x = -8; x < width;) {
    const w = (30 + next() * 26) * scale, h = (20 + next() * 24) * scale, top = base - h
    ctx.fillStyle = wall
    ctx.fillRect(x, top, w, h + 40)
    shape(ctx, [x - 4, top, x + w * 0.2, top - 9 * scale, x + w * 0.8, top - 9 * scale, x + w + 4, top], roof)
    for (let wx = x + 6 * scale; wx < x + w - 7 * scale; wx += 9 * scale) {
      ctx.fillStyle = next() > 0.6 ? '#e3ad6c' : roof
      ctx.fillRect(wx, top + 8 * scale, 4 * scale, 6 * scale)
    }
    x += w + 3
  }
}
// Flat-roofed towers in ink outlines.
export function skyline(ctx: Ctx, width: number, base: number, scale: number, fill: string, lit: string, seed = 21) {
  const next = random(seed)
  for (let x = -8; x < width;) {
    const w = (34 + next() * 26) * scale, h = (28 + next() * 56) * scale, top = base - h
    ctx.beginPath()
    ctx.rect(x, top, w, h + 8)
    ctx.fillStyle = fill
    ctx.fill()
    ink(ctx)
    if (next() > 0.5) { box(ctx, x + w * 0.25, top - 7 * scale, w * 0.5, 7 * scale, 0, fill); ink(ctx) }
    for (let wy = top + 7 * scale; wy < base - 8 * scale; wy += 11 * scale) for (let wx = x + 6 * scale; wx < x + w - 7 * scale; wx += 10 * scale) {
      ctx.fillStyle = next() > 0.72 ? lit : '#0b102066'
      ctx.fillRect(wx, wy, 5 * scale, 6 * scale)
    }
    x += w + 5 * scale
  }
}
export function rays(ctx: Ctx, x: number, y: number, r: number, count: number, colour: string) {
  ctx.fillStyle = colour
  for (let i = 0; i < count; i++) {
    const a = i * TAU / count, half = TAU / count / 4
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + Math.cos(a - half) * r, y + Math.sin(a - half) * r)
    ctx.lineTo(x + Math.cos(a + half) * r, y + Math.sin(a + half) * r)
    ctx.fill()
  }
}
export function halftone(ctx: Ctx, x: number, y: number, w: number, h: number, colour: string, gap = 10) {
  for (let row = 0; row * gap < h; row++) for (let col = 0; col * gap < w; col++) {
    const r = gap * 0.3 * (row * gap / h)
    if (r > 0.4) disc(ctx, x + col * gap + (row % 2) * gap / 2, y + row * gap, r, colour)
  }
}

const cache = new Map<string, HTMLCanvasElement>()
// Paints once to an offscreen canvas at the screen's own density, then copies it every frame.
export function scenery(ctx: Ctx, key: string, width: number, height: number, paint: (ctx: Ctx) => void) {
  const scale = ctx.getTransform?.().a || 1
  const id = `${key}@${scale.toFixed(3)}`
  let layer = cache.get(id)
  if (!layer) {
    const made = document.createElement('canvas')
    made.width = Math.round(width * scale)
    made.height = Math.round(height * scale)
    const own = made.getContext('2d')
    if (!own) { paint(ctx); return }
    own.setTransform(scale, 0, 0, scale, 0, 0)
    paint(own)
    if (cache.size >= 6) cache.clear()
    cache.set(id, made)
    layer = made
  }
  ctx.drawImage(layer, 0, 0, width, height)
}
