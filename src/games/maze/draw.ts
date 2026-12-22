import type { Direction } from '../rules'
import { retroPalette, type ThemeName } from '../retro/theme'
import { bonusValue, FLUSTER_WARNING, position, STEPS, villainPosition, type MazeGame, type Villain } from './engine'
import { BONUS_SPOT, COLS, LIFT_DOOR, LIFT_FLOOR, ROWS, tileAt } from './mazes'

export const TILE = 28
export const WIDTH = COLS * TILE
export const HEIGHT = ROWS * TILE
// A touch over the lane width, so characters stay readable on a phone.
const SPRITE = 1.12

// Cast order matches the roles: chaser, ambusher, flanker, wanderer.
export const CAST: Record<ThemeName, { hero: string; power: string; bonus: string; villains: [string, string, string, string] }> = {
  anime: { hero: 'the lantern spirit', power: 'spark stars', bonus: 'painted fan', villains: ['Blot', 'Seal', 'Grin', 'Moth'] },
  heroes: { hero: 'the caped courier', power: 'lightning bolts', bonus: 'gold medal', villains: ['The Baron', 'Madame Magnet', 'Static', 'Dr. Murk'] },
  office: { hero: 'the intern', power: 'coffee cups', bonus: 'golden stapler', villains: ['Micromanager', 'Reply-All', 'Budget Cutter', 'Calendar Creep'] },
}

const LOOKS = {
  anime: { floor: '#131019', speck: '#2a2537', top: '#3d3160', side: '#1f1833', edge: '#7b66b8', crumb: '#ffe3a3', fluster: '#4a5bd0', flash: '#dfe4f2', villains: ['#ff6f9f', '#6fa0ff', '#55dccd', '#c596ff'] },
  heroes: { floor: '#0f1824', speck: '#1c2c40', top: '#274a6d', side: '#122236', edge: '#5590c4', crumb: '#ffd376', fluster: '#4363b8', flash: '#dfe4f2', villains: ['#ff6a5c', '#4fd6f0', '#ffb84d', '#c98bff'] },
  office: { floor: '#fbf8f0', speck: '#e4e0d2', top: '#c8c6ae', side: '#8f8d74', edge: '#eeecd9', crumb: '#94631a', fluster: '#5d6f9e', flash: '#aab6da', villains: ['#b4376b', '#2b5fb3', '#c26a08', '#7445a8'] },
}

type Ctx = CanvasRenderingContext2D
const TAU = Math.PI * 2
const centre = (tile: number) => (tile + 0.5) * TILE
const noise = (x: number, y: number) => ((x * 73856093) ^ (y * 19349663)) >>> 0

function disc(ctx: Ctx, x: number, y: number, r: number, fill: string) {
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.fill()
}
function box(ctx: Ctx, x: number, y: number, w: number, h: number, r: number | number[], fill: string) {
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.fill()
}
function shape(ctx: Ctx, points: number[], fill: string) {
  ctx.fillStyle = fill
  ctx.beginPath()
  for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1])
  ctx.closePath()
  ctx.fill()
}
function line(ctx: Ctx, points: number[], stroke: string, width: number) {
  ctx.strokeStyle = stroke
  ctx.lineWidth = width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1])
  ctx.stroke()
}

function walls(ctx: Ctx, game: MazeGame, theme: ThemeName) {
  const look = LOOKS[theme]
  const wall = (x: number, y: number) => x < 0 || y < 0 || x >= COLS || y >= ROWS || tileAt(game.layout, x, y) === '#'
  // A raised side first, then the tops, so neighbouring tiles read as one solid block.
  for (const top of [false, true]) for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    if (!wall(x, y)) continue
    const u = wall(x, y - 1), d = wall(x, y + 1), l = wall(x - 1, y), r = wall(x + 1, y)
    const x0 = x * TILE + (l ? -0.3 : 3), x1 = (x + 1) * TILE + (r ? 0.3 : -3)
    const y0 = y * TILE + (u ? -0.3 : 2), y1 = (y + 1) * TILE + (d ? 0.3 : -5)
    const round = [!u && !l, !u && !r, !d && !r, !d && !l].map(corner => corner ? 9 : 0)
    box(ctx, x0, top ? y0 : y0 + 4, x1 - x0, y1 - y0, round, top ? look.top : look.side)
    if (!top) continue
    if (!u) line(ctx, [x0 + (l ? 0 : 7), y0 + 1.5, x1 - (r ? 0 : 7), y0 + 1.5], look.edge, 2)
    decorate(ctx, theme, x, y, noise(x, y))
  }
  // Where two arms of a block meet, trim the nub left in the inner corner.
  ctx.fillStyle = look.floor
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
    if (!wall(x, y) || !wall(x + dx, y) || !wall(x, y + dy) || wall(x + dx, y + dy)) continue
    const h = dy < 0 ? 2 : 1
    ctx.fillRect(x * TILE + (dx < 0 ? 0 : TILE - 3), y * TILE + (dy < 0 ? 0 : TILE - h), 3, h)
  }
}

function decorate(ctx: Ctx, theme: ThemeName, x: number, y: number, n: number) {
  const px = x * TILE, py = y * TILE
  if (theme === 'heroes') {
    for (let i = 0; i < 4; i++) {
      const lit = (n >> i) % 5 === 0
      ctx.fillStyle = lit ? '#ffd376' : '#17304a'
      ctx.fillRect(px + 7 + (i % 2) * 10, py + 6 + (i >> 1) * 9, 4, 5)
    }
  } else if (theme === 'anime') {
    if (n % 3 === 0) { disc(ctx, px + 8 + n % 11, py + 9 + n % 7, 2.5, '#5d8a72'); disc(ctx, px + 12 + n % 11, py + 10 + n % 7, 1.6, '#5d8a72') }
    if (n % 4 === 1) line(ctx, [px + 8, py + 17, px + 13, py + 13, px + 19, py + 14], '#57468a', 1.5)
  } else {
    if (n % 5 === 0) { box(ctx, px + 7, py + 6, 14, 10, 2, '#4d5548'); box(ctx, px + 9, py + 8, 10, 6, 1, '#a9d3c9'); ctx.fillStyle = '#4d5548'; ctx.fillRect(px + 12, py + 16, 4, 3) }
    else if (n % 5 === 1) box(ctx, px + 9, py + 8, 9, 9, 1, n % 2 ? '#f2d15c' : '#f0a8bd')
    else if (n % 7 === 2) { disc(ctx, px + 14, py + 12, 6, '#5f8f4e'); disc(ctx, px + 14, py + 12, 2.5, '#83b06b') }
  }
}

function lift(ctx: Ctx, theme: ThemeName, accent: string) {
  const x = 7 * TILE, y = LIFT_FLOOR * TILE
  ctx.globalAlpha = 0.14
  box(ctx, x - 2, y - 2, TILE * 3 + 4, TILE + 2, 6, accent)
  ctx.globalAlpha = 1
  const door = LIFT_DOOR.x * TILE, sill = LIFT_DOOR.y * TILE + TILE / 2
  ctx.setLineDash([5, 4])
  line(ctx, [door + 1, sill, door + TILE - 1, sill], accent, 4)
  ctx.setLineDash([])
  if (theme === 'anime') { ctx.strokeStyle = accent; ctx.globalAlpha = 0.5; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(centre(8), centre(LIFT_FLOOR), 11, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1 }
}

function power(ctx: Ctx, theme: ThemeName, x: number, y: number) {
  if (theme === 'office') {
    box(ctx, x - 7, y - 4, 12, 12, [1, 1, 5, 5], '#7a3f1d')
    ctx.strokeStyle = '#7a3f1d'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x + 6, y + 1, 4, -1.5, 1.5); ctx.stroke()
    line(ctx, [x - 4, y - 7, x - 3, y - 10], '#7a3f1d', 2)
    line(ctx, [x + 2, y - 7, x + 3, y - 10], '#7a3f1d', 2)
  } else if (theme === 'heroes') {
    shape(ctx, [x + 2, y - 11, x - 7, y + 2, x - 1, y + 2, x - 3, y + 11, x + 7, y - 3, x + 1, y - 3], '#ffe14d')
  } else {
    const points: number[] = []
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 4.5 : 10, a = i * TAU / 10 - TAU / 4
      points.push(x + Math.cos(a) * r, y + Math.sin(a) * r)
    }
    shape(ctx, points, '#ffd35c')
  }
}

function bonusItem(ctx: Ctx, theme: ThemeName, x: number, y: number) {
  if (theme === 'office') {
    box(ctx, x - 11, y + 3, 22, 5, 2, '#8c6a12')
    shape(ctx, [x - 11, y - 1, x + 9, y - 8, x + 11, y - 3, x - 9, y + 3], '#d8a617')
  } else if (theme === 'heroes') {
    shape(ctx, [x - 8, y - 11, x - 2, y - 11, x + 2, y - 2, x - 4, y], '#ff6a5c')
    shape(ctx, [x + 8, y - 11, x + 2, y - 11, x - 2, y - 2, x + 4, y], '#4fd6f0')
    disc(ctx, x, y + 3, 8, '#ffd376'); disc(ctx, x, y + 3, 4, '#c58a1c')
  } else {
    ctx.fillStyle = '#ff8fb8'; ctx.beginPath(); ctx.moveTo(x, y + 9); ctx.arc(x, y + 9, 18, -2.5, -0.64); ctx.fill()
    for (const a of [-2.2, -1.57, -0.94]) line(ctx, [x, y + 9, x + Math.cos(a) * 17, y + 9 + Math.sin(a) * 17], '#7a2f52', 1.5)
    disc(ctx, x, y + 9, 2.5, '#ffe3a3')
  }
}

function eyes(ctx: Ctx, x: number, y: number, gap: number, dir: Direction | null, r = 3.4) {
  const [dx, dy] = dir ? STEPS[dir] : [0, 0]
  for (const side of [-gap, gap]) {
    disc(ctx, x + side, y, r, '#ffffff')
    disc(ctx, x + side + dx * 1.3, y + dy * 1.3, r * 0.55, '#161320')
  }
}

function lantern(ctx: Ctx, x: number, y: number, dir: Direction, stride: number, glow: boolean) {
  if (glow) { ctx.globalAlpha = 0.22; disc(ctx, x, y, 17, '#ffd36b'); ctx.globalAlpha = 1 }
  shape(ctx, [x - 4, y - 9, x - 1 + stride * 3, y - 18, x + 5, y - 9], '#ff8a3d')
  box(ctx, x - 11, y - 9, 22, 20, 9, '#ffd98a')
  line(ctx, [x - 9, y + 4, x + 9, y + 4], '#d89a3c', 1.2)
  box(ctx, x - 6, y - 11, 12, 4, 2, '#8a2f3c')
  box(ctx, x - 6, y + 9, 12, 4, 2, '#8a2f3c')
  line(ctx, [x, y + 12, x - stride * 3, y + 15], '#ff8a3d', 2)
  eyes(ctx, x + STEPS[dir][0] * 2.5, y - 1 + STEPS[dir][1] * 2.5, 4, dir)
}

function courier(ctx: Ctx, x: number, y: number, dir: Direction, stride: number) {
  const [dx, dy] = STEPS[dir]
  // The cape streams out behind.
  const bx = x - dx * 15, by = y - dy * 15 + (dx ? 3 : 0), sx = dx ? 0 : 8, sy = dx ? 8 : 0
  shape(ctx, [x - sx * 0.7, y - sy * 0.7, bx - sx, by - sy + stride * 3, bx, by - stride * 2, bx + sx, by + sy - stride * 3, x + sx * 0.7, y + sy * 0.7], '#e8413c')
  line(ctx, [x - 3, y + 7, x - 4 - stride * 4, y + 13], '#8fd3ff', 3.5)
  line(ctx, [x + 3, y + 7, x + 4 + stride * 4, y + 13], '#8fd3ff', 3.5)
  box(ctx, x - 7, y - 1, 14, 10, 4, '#2f7fe0')
  disc(ctx, x, y - 5, 7.5, '#ffd2a8')
  box(ctx, x - 7.5, y - 9, 15, 5.5, 3, '#1d3f78')
  eyes(ctx, x + dx * 2, y - 6 + dy, 3, dir, 2.2)
  box(ctx, x + dx * 6 - 4, y + 1 + dy * 4, 8, 7, 1, '#d7a86b')
  line(ctx, [x + dx * 6, y + 1 + dy * 4, x + dx * 6, y + 8 + dy * 4], '#8a5a2b', 1)
}

function intern(ctx: Ctx, x: number, y: number, dir: Direction, stride: number) {
  const [dx, dy] = STEPS[dir], side = dx || 1
  line(ctx, [x - 3, y + 7, x - 3 - stride * 5, y + 13], '#373b32', 3.5)
  line(ctx, [x + 3, y + 7, x + 3 + stride * 5, y + 13], '#373b32', 3.5)
  box(ctx, x - 7, y - 1, 14, 10, 4, '#2f7d5c')
  shape(ctx, [x - 1.5, y, x + 1.5, y, x, y + 7], '#ffffff')
  disc(ctx, x, y - 6, 8, '#e9b48a')
  box(ctx, x - 8.5, y - 15, 17, 7, [7, 7, 2, 2], '#5a3520')
  eyes(ctx, x + dx * 2.5, y - 6 + dy * 1.5, 3.2, dir, 2.4)
  const mx = x + side * 9, my = y + 1 - Math.abs(stride)
  box(ctx, mx - 3.5, my - 3, 7, 8, 2, '#d9482f')
  line(ctx, [mx, my - 6, mx + 1.5, my - 9], '#8d9184', 1.2)
}

// Each silhouette is different, so villains stay apart even without colour.
const VILLAINS: Record<ThemeName, ((ctx: Ctx, x: number, y: number, fill: string) => void)[]> = {
  anime: [
    (ctx, x, y, fill) => { // ink imp: horns, clawed feet and a barbed tail
      shape(ctx, [x - 10, y - 4, x - 12, y - 15, x - 3, y - 9], fill)
      shape(ctx, [x + 10, y - 4, x + 12, y - 15, x + 3, y - 9], fill)
      shape(ctx, [x - 11, y - 6, x - 5, y - 10, x + 5, y - 10, x + 11, y - 6, x + 8, y + 8, x - 8, y + 8], fill)
      line(ctx, [x - 4, y + 7, x - 6, y + 12, x - 10, y + 13], fill, 3)
      line(ctx, [x + 3, y + 7, x + 3, y + 12, x - 1, y + 13], fill, 3)
      line(ctx, [x + 7, y + 6, x + 13, y + 7, x + 13, y + 2], fill, 2)
      shape(ctx, [x + 10, y + 3, x + 13, y - 3, x + 15.5, y + 3], fill)
    },
    (ctx, x, y, fill) => { // paper charm: a dog-eared strip on a cord, cut on the slant
      line(ctx, [x - 3, y - 15, x, y - 12, x + 3, y - 15], '#c93a4a', 2)
      shape(ctx, [x - 9, y - 12, x + 4, y - 12, x + 9, y - 7, x + 9, y + 9, x - 9, y + 14], fill)
      shape(ctx, [x + 4, y - 12, x + 4, y - 7, x + 9, y - 7], '#dfe4f2')
      box(ctx, x - 3, y - 11, 6, 4, 1, '#c93a4a')
      line(ctx, [x - 4, y + 8, x + 4, y + 7], '#c93a4a', 1.5)
    },
    (ctx, x, y, fill) => { // fox mask
      shape(ctx, [x - 13, y - 13, x - 4, y - 7, x + 4, y - 7, x + 13, y - 13, x + 11, y + 1, x, y + 13, x - 11, y + 1], fill)
      line(ctx, [x - 9, y + 2, x - 5, y + 4], '#c93a4a', 2)
      line(ctx, [x + 9, y + 2, x + 5, y + 4], '#c93a4a', 2)
    },
    (ctx, x, y, fill) => { // paper moth
      shape(ctx, [x, y - 4, x - 14, y - 11, x - 9, y + 2, x - 12, y + 10, x, y + 4, x + 12, y + 10, x + 9, y + 2, x + 14, y - 11], fill)
      box(ctx, x - 6, y - 9, 12, 20, 6, fill)
      line(ctx, [x - 2, y - 9, x - 6, y - 14], fill, 2)
      line(ctx, [x + 2, y - 9, x + 6, y - 14], fill, 2)
    },
  ],
  heroes: [
    (ctx, x, y, fill) => { // clockwork baron: a square-toothed cog under a top hat
      const points: number[] = []
      for (let a = 0; a < 8; a++) for (const [turn, r] of [[-0.32, 10], [-0.2, 13.5], [0.2, 13.5], [0.32, 10]]) {
        const angle = (a + turn) * TAU / 8
        points.push(x + Math.cos(angle) * r, y + 2 + Math.sin(angle) * r)
      }
      shape(ctx, points, fill)
      box(ctx, x - 7, y - 15, 14, 9, 1, '#e9edf5')
      box(ctx, x - 11, y - 8, 22, 3, 1, '#e9edf5')
      line(ctx, [x - 6, y + 8, x, y + 6, x + 6, y + 8], '#14111f', 2)
    },
    (ctx, x, y, fill) => { // magnet: square-shouldered horseshoe in boots
      shape(ctx, [x - 12, y + 8, x - 12, y - 9, x - 7, y - 14, x + 7, y - 14, x + 12, y - 9, x + 12, y + 8,
        x + 4, y + 8, x + 4, y + 3, x + 2, y + 1, x - 2, y + 1, x - 4, y + 3, x - 4, y + 8], fill)
      for (const side of [-1, 1]) {
        ctx.fillStyle = '#e9edf5'
        ctx.fillRect(x + side * 8 - 4, y + 4, 8, 4)
        shape(ctx, [x + side * 4, y + 8, x + side * 11, y + 8, x + side * 15, y + 12, x + side * 15, y + 14, x + side * 4, y + 14], '#f06aa8')
      }
    },
    (ctx, x, y, fill) => { // static burst
      const points: number[] = []
      for (let i = 0; i < 14; i++) {
        const r = i % 2 ? 9 : 15, a = i * TAU / 14
        points.push(x + Math.cos(a) * r, y + Math.sin(a) * r)
      }
      shape(ctx, points, fill)
    },
    (ctx, x, y, fill) => { // murk flask, bubbling over
      shape(ctx, [x - 4, y - 12, x + 4, y - 12, x + 4, y - 8, x + 9, y - 5, x + 14, y + 10, x + 11, y + 13,
        x - 11, y + 13, x - 14, y + 10, x - 9, y - 5, x - 4, y - 8], fill)
      box(ctx, x - 6, y - 14, 12, 3, 1, '#e9edf5')
      disc(ctx, x + 10, y - 12, 2.5, fill)
      disc(ctx, x + 13, y - 16, 1.5, fill)
      line(ctx, [x - 9, y + 8, x + 9, y + 8], '#e9edf5', 1.5)
    },
  ],
  office: [
    (ctx, x, y, fill) => { // micromanager, leaning in with a magnifier
      box(ctx, x - 11, y - 12, 22, 24, 3, fill)
      shape(ctx, [x - 3, y + 4, x + 3, y + 4, x + 1.5, y + 12, x, y + 14, x - 1.5, y + 12], '#f4f1e6')
      ctx.strokeStyle = '#373b32'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x + 9, y + 4, 5, 0, TAU); ctx.stroke()
      line(ctx, [x + 12, y + 8, x + 14, y + 12], '#373b32', 3)
    },
    (ctx, x, y, fill) => { // winged envelope
      shape(ctx, [x - 9, y - 6, x - 15, y - 13, x - 4, y - 8], fill)
      shape(ctx, [x + 9, y - 6, x + 15, y - 13, x + 4, y - 8], fill)
      box(ctx, x - 13, y - 8, 26, 19, 2, fill)
      line(ctx, [x - 12, y + 10, x, y + 2, x + 12, y + 10], '#ffffff', 1.5)
    },
    (ctx, x, y, fill) => { // scissors
      line(ctx, [x - 6, y + 6, x + 9, y - 13], fill, 5)
      line(ctx, [x + 6, y + 6, x - 9, y - 13], fill, 5)
      disc(ctx, x, y - 1, 8, fill)
      ctx.strokeStyle = fill; ctx.lineWidth = 3.5
      for (const dx of [-7, 7]) { ctx.beginPath(); ctx.arc(x + dx, y + 9, 4.5, 0, TAU); ctx.stroke() }
    },
    (ctx, x, y, fill) => { // calendar page
      box(ctx, x - 12, y - 10, 24, 22, 3, fill)
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 12, y - 6, 24, 2)
      line(ctx, [x - 6, y - 14, x - 6, y - 9], '#373b32', 2.5)
      line(ctx, [x + 6, y - 14, x + 6, y - 9], '#373b32', 2.5)
      for (const dx of [-6, 0, 6]) { ctx.fillRect(x + dx - 2, y + 7, 4, 3) }
    },
  ],
}

function villain(ctx: Ctx, game: MazeGame, theme: ThemeName, v: Villain, i: number, x: number, y: number, time: number, reduced: boolean) {
  const look = LOOKS[theme]
  const dir = v.mode === 'out' || v.mode === 'back' ? v.dir : 'up'
  if (v.mode === 'back' || v.mode === 'enter') {
    ctx.setLineDash([3, 4])
    ctx.strokeStyle = look.villains[i]; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 11, 0, TAU); ctx.stroke()
    ctx.setLineDash([])
    eyes(ctx, x, y - 1, 4.5, dir)
    return
  }
  const ending = v.flustered && game.fluster < FLUSTER_WARNING
  const flash = ending && !reduced && Math.floor(game.fluster * 5) % 2 === 0
  const bob = reduced ? 0 : Math.sin(time * 9 + i * 2) * 1.2
  ctx.save()
  ctx.translate(x, y + bob)
  ctx.scale(SPRITE, SPRITE)
  VILLAINS[theme][i](ctx, 0, 0, v.flustered ? flash ? look.flash : look.fluster : look.villains[i])
  ctx.restore()
  // The magnet's gap starts low down, so its face sits higher.
  const face = theme === 'heroes' && i === 1 ? y - 5 : y
  if (!v.flustered) { eyes(ctx, x, face - 2 + bob, 4.5, dir); return }
  const ink = flash ? '#27305c' : '#ffffff'
  line(ctx, [x - 6, face - 3 + bob, x - 3, face - 1 + bob], ink, 2)
  line(ctx, [x + 6, face - 3 + bob, x + 3, face - 1 + bob], ink, 2)
  line(ctx, [x - 6, face + 5 + bob, x - 3, face + 3 + bob, x, face + 5 + bob, x + 3, face + 3 + bob, x + 6, face + 5 + bob], ink, 1.8)
  disc(ctx, x + 11, y - 6, 2.6, '#8fd8ff')
  if (ending) {
    box(ctx, x - 6, y - 25, 12, 15, 4, '#ffffff')
    ctx.fillStyle = '#b3261e'; ctx.fillRect(x - 1.5, y - 23, 3, 7); ctx.fillRect(x - 1.5, y - 14.5, 3, 3)
  }
}

function banner(ctx: Ctx, theme: ThemeName, title: string, detail: string) {
  const colours = retroPalette(theme)
  const y = centre(11)
  box(ctx, WIDTH / 2 - 150, y - 24, 300, detail ? 62 : 46, 14, colours.panel)
  ctx.strokeStyle = colours.accent; ctx.lineWidth = 2; ctx.stroke()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = colours.accent
  ctx.font = '900 26px system-ui, sans-serif'
  ctx.fillText(title, WIDTH / 2, y)
  if (!detail) return
  ctx.fillStyle = colours.text
  ctx.font = '600 16px system-ui, sans-serif'
  ctx.fillText(detail, WIDTH / 2, y + 24)
}

export function draw(ctx: Ctx, game: MazeGame, theme: ThemeName, time: number, reduced: boolean) {
  const look = LOOKS[theme], colours = retroPalette(theme)
  ctx.fillStyle = look.floor
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  ctx.fillStyle = look.speck
  for (let y = 1; y < ROWS; y++) for (let x = 1; x < COLS; x++) ctx.fillRect(x * TILE - 1, y * TILE - 1, 2, 2)
  walls(ctx, game, theme)
  lift(ctx, theme, colours.accent)

  for (const at of game.crumbs) box(ctx, centre(at % COLS) - 3, centre(Math.floor(at / COLS)) - 3, 6, 6, 1.5, look.crumb)
  const pulse = reduced ? 1 : 1 + Math.sin(time * 6) * 0.14
  for (const at of game.powers) {
    ctx.save()
    ctx.translate(centre(at % COLS), centre(Math.floor(at / COLS)))
    ctx.scale(pulse, pulse)
    power(ctx, theme, 0, 0)
    ctx.restore()
  }
  if (game.bonus > 0) bonusItem(ctx, theme, centre(BONUS_SPOT.x), centre(BONUS_SPOT.y))

  const dying = game.mode === 'dying'
  if (!dying || game.timer > 0.9) game.villains.forEach((v, i) => {
    const at = villainPosition(v)
    for (const wrap of wraps(at.x)) villain(ctx, game, theme, v, i, centre(at.x + wrap), centre(at.y), time, reduced)
  })

  if (game.mode !== 'over') {
    const hero = game.hero
    const at = position(hero)
    const moving = game.mode === 'play' && hero.dir !== null
    const stride = moving && !reduced ? Math.sin((at.x + at.y) * Math.PI * 1.5) : 0
    const paintHero = theme === 'anime' ? lantern : theme === 'heroes' ? courier : intern
    for (const wrap of wraps(at.x)) {
      ctx.save()
      ctx.translate(centre(at.x + wrap + hero.slideX), centre(at.y + hero.slideY))
      if (dying && !reduced) {
        const left = Math.max(0.05, game.timer / 1.5)
        ctx.rotate((1 - left) * 9)
        ctx.scale(left, left)
      } else if (dying) ctx.globalAlpha = 0.4
      ctx.scale(SPRITE, SPRITE)
      paintHero(ctx, 0, 0, hero.face, stride, colours.glow)
      ctx.restore()
    }
  }

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '900 18px system-ui, sans-serif'
  ctx.lineWidth = 4
  ctx.strokeStyle = look.floor
  ctx.fillStyle = colours.text
  for (const popup of game.popups) {
    const y = centre(popup.y) - (reduced ? 12 : popup.age * 24)
    ctx.strokeText(`+${popup.points}`, centre(popup.x), y)
    ctx.fillText(`+${popup.points}`, centre(popup.x), y)
    if (!reduced && popup.age < 0.4) for (let i = 0; i < 6; i++) disc(ctx, centre(popup.x) + Math.cos(i) * popup.age * 60, centre(popup.y) + Math.sin(i) * popup.age * 60, 2.5, colours.accent)
  }

  if (game.mode === 'getset') banner(ctx, theme, 'Get set', `Level ${game.level}`)
  else if (game.mode === 'clear') banner(ctx, theme, `Level ${game.level + 1}`, `Maze cleared. Bonus now ${bonusValue(game.level + 1)}`)
  else if (dying) banner(ctx, theme, 'Caught!', '')
}

// Anything in a side tunnel shows on both edges.
function wraps(x: number) {
  return x < 0 ? [0, COLS] : x > COLS - 1 ? [0, -COLS] : [0]
}
