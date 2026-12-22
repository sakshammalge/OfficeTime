import { box, cloud, disc, glow, gradient, halftone, ink, line, moon, rays, scenery, shape, skyline, stars, TAU, town } from '../retro/scenery'
import type { Ctx } from '../retro/scenery'
import { retroPalette } from '../retro/theme'
import type { RetroPalette, ThemeName } from '../retro/theme'
import { BRICK_H, BRICK_W, DURATION, HEIGHT, LEFT, PADDLE_H, PADDLE_Y, POWERS, RADIUS, WIDTH } from './engine'
import type { Brick, Game, GameEvent, Power, Timed } from './engine'
import { levelName } from './levels'

type Bit = { x: number; y: number; vx: number; vy: number; life: number; hue: number }
type Float = { x: number; y: number; text: string; life: number }
export type Fx = { bits: Bit[]; floats: Float[]; trail: { x: number; y: number }[][]; still: boolean }
export const createFx = (still = false): Fx => ({ bits: [], floats: [], trail: [], still })

// Visual leftovers only: nothing here affects play.
export function updateFx(fx: Fx, game: Game, events: GameEvent[], dt: number) {
  for (const event of events) {
    if (event.type === 'break') {
      fx.floats.push({ x: event.x, y: event.y, text: `+${event.points}`, life: .8 })
      if (!fx.still) for (let i = 0; i < 7; i++) fx.bits.push({ x: event.x, y: event.y, vx: (Math.random() - .5) * 220, vy: (Math.random() - .7) * 200, life: .5, hue: event.hue })
    } else if (event.type === 'power') fx.floats.push({ x: event.x, y: event.y, text: POWERS[event.power].label, life: 1.2 })
    else if (event.type === 'level') fx.floats.push({ x: WIDTH / 2, y: HEIGHT * .66, text: `Level bonus +${event.bonus}`, life: 1.8 })
  }
  fx.floats = fx.floats.filter(float => (float.life -= dt) > 0)
  if (fx.floats.length > 12) fx.floats.splice(0, fx.floats.length - 12)
  fx.bits = fx.bits.filter(bit => (bit.life -= dt) > 0)
  for (const bit of fx.bits) { bit.x += bit.vx * dt; bit.y += bit.vy * dt; bit.vy += 500 * dt }
  fx.trail = fx.still ? [] : game.balls.map((ball, i) => ball.stuck !== null ? [] : [...(fx.trail[i] ?? []), { x: ball.x, y: ball.y }].slice(-10))
}

const hueOf = (palette: RetroPalette, hue: number) => hue < 0 ? palette.muted : palette.hues[hue]
// A darker shade of each brick colour, for edges and emblems.
const shade = (hex: string, k = .68) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')

function background(ctx: Ctx, theme: ThemeName) {
  if (theme === 'anime') {
    box(ctx, 0, 0, WIDTH, HEIGHT, 0, gradient(ctx, 0, HEIGHT, [[0, '#110e2a'], [.55, '#201a4a'], [.82, '#3d2a63'], [1, '#6a3f6e']]))
    stars(ctx, WIDTH, HEIGHT * .7, 50, 123)
    moon(ctx, WIDTH * .85, HEIGHT * .62, 22)
    cloud(ctx, WIDTH * .08, HEIGHT - 62, 200, '#32255a', '#7a5890')
    cloud(ctx, WIDTH * .94, HEIGHT - 70, 210, '#32255a', '#8a6398')
    town(ctx, WIDTH, HEIGHT - 12, .7, '#241c4e', '#161230')
    box(ctx, 0, HEIGHT - 12, WIDTH, 12, 0, '#161230')
  } else if (theme === 'heroes') {
    box(ctx, 0, 0, WIDTH, HEIGHT, 0, gradient(ctx, 0, HEIGHT, [[0, '#10183f'], [.55, '#2a2f78'], [.82, '#6b3f86'], [1, '#d9586a']]))
    rays(ctx, WIDTH / 2, HEIGHT + 40, HEIGHT * 1.4, 24, '#ffd0a012')
    halftone(ctx, 0, HEIGHT * .45, WIDTH * .35, HEIGHT * .35, '#0b102080', 11)
    stars(ctx, WIDTH, HEIGHT * .6, 34, 9, '#fff6e0')
    skyline(ctx, WIDTH, HEIGHT - 16, .85, '#2a1d52', '#ffb23e')
    box(ctx, 0, HEIGHT - 16, WIDTH, 16, 0, '#0b1020')
    box(ctx, 0, HEIGHT - 16, WIDTH, 3, 0, '#4a5390')
  } else {
    box(ctx, 0, 0, WIDTH, HEIGHT, 0, gradient(ctx, 0, HEIGHT, [[0, '#21425f'], [1, '#142c42']]))
    for (let x = 40; x < WIDTH; x += 40) box(ctx, x, 0, 1, HEIGHT, 0, '#ffffff0a')
    for (let y = 40; y < HEIGHT; y += 40) box(ctx, 0, y, WIDTH, 1, 0, '#ffffff0a')
    shape(ctx, [0, 0, WIDTH * .55, 0, 0, HEIGHT * .5], '#ffffff08')
  }
}

function crack(ctx: Ctx, x: number, y: number, w: number, h: number, colour: string) {
  line(ctx, [x + w * .66, y, x + w * .56, y + h * .4, x + w * .72, y + h * .62, x + w * .6, y + h], colour, 1.6)
  line(ctx, [x + w * .56, y + h * .4, x + w * .3, y + h * .62, x + w * .18, y + h * .58], colour, 1.6)
}

// Steel is the same riveted, striped plate everywhere, so it always reads as unbreakable.
function steel(ctx: Ctx, x: number, y: number, w: number, h: number, theme: ThemeName) {
  box(ctx, x, y, w, h, theme === 'anime' ? 4 : 2, gradient(ctx, y, y + h, [[0, '#b9c4d4'], [1, '#6c788c']]))
  if (theme === 'heroes') ink(ctx, '#0b1020', 1.5)
  for (let i = 9; i < w - 2; i += 8) line(ctx, [x + i, y + 4, x + i - 5, y + h - 4], '#3b4658', 2)
  for (const rx of [x + 3, x + w - 3]) disc(ctx, rx, y + h / 2, 1.3, '#eef2f8')
}

function brickShape(ctx: Ctx, p: RetroPalette, brick: Brick, theme: ThemeName) {
  const x = brick.x + 1.5, y = brick.y + 1.5, w = BRICK_W - 3, h = BRICK_H - 3
  if (brick.kind === 'steel') { steel(ctx, x, y, w, h, theme); return }
  const tough = brick.kind === 'tough'
  const colour = p.hues[tough ? 5 : brick.hue], dark = shade(colour)
  const cracked = tough && brick.hp === 1
  if (theme === 'anime') { // a paper charm on a cord
    shape(ctx, [x + 4, y + 2, x + w - 4, y + 2, x + w, y + 6, x + w, y + h + 2, x, y + h + 2, x, y + 6], '#0b081966')
    shape(ctx, [x + 4, y, x + w - 4, y, x + w, y + 4, x + w, y + h, x, y + h, x, y + 4], colour)
    box(ctx, x + w * .3, y + 3.5, w * .4, h - 6, 1.5, '#fff6e8')
    const cx = x + w / 2, cy = y + 3.5 + (h - 6) / 2
    if (brick.hue % 2) { disc(ctx, cx, cy, 3.6, dark); disc(ctx, cx + 1.8, cy - .8, 3, '#fff6e8') }
    else { for (let i = 0; i < 5; i++) disc(ctx, cx + Math.cos(i * TAU / 5 - 1.57) * 2.6, cy + Math.sin(i * TAU / 5 - 1.57) * 2.6, 1.7, dark); disc(ctx, cx, cy, 1.3, '#fff6e8') }
    for (const sx of [x + 3.5, x + w - 3.5]) line(ctx, [sx, y + 6, sx, y + h - 2.5], dark, 1)
    line(ctx, [cx, y + 3, cx - 3, y - 1, cx, y + .5, cx + 3, y - 1, cx, y + 3], '#fff6e8', 1)
  } else if (theme === 'heroes') { // a city block with windows
    box(ctx, x + 2, y + 2.5, w, h, 0, '#0b1020')
    box(ctx, x, y, w, h, 0, colour)
    ink(ctx, '#0b1020', 1.5)
    ctx.fillStyle = dark
    ctx.fillRect(x + 1, y + h - 4, w - 2, 3)
    ctx.fillRect(x + w - 4, y + 1, 3, h - 2)
    for (let i = 0; i < 3; i++) box(ctx, x + 5 + i * 9, y + 4.5, 4.5, 8, 0, i === (brick.hue + Math.round(x / w)) % 3 ? '#fff6e0' : '#0b1020')
    line(ctx, [x + 2.5, y + 2, x + w - 6, y + 2], '#fff6e0cc', 1)
  } else if (brick.hue === 1) { // a memo with a folded corner
    box(ctx, x + 1.5, y + 2.5, w, h, 2, '#06121d66')
    box(ctx, x, y, w, h, 2, gradient(ctx, y, y + h, [[0, '#fbe488'], [1, '#e9c23f']]))
    line(ctx, [x + 5, y + 6.5, x + w - 9, y + 6.5], '#8a6d12', 1.4)
    line(ctx, [x + 5, y + 11.5, x + w * .58, y + 11.5], '#8a6d12', 1.4)
    shape(ctx, [x + w - 6, y, x + w, y, x + w, y + 6], '#fff7cf')
  } else { // a folder with its tab and label
    box(ctx, x + 1.5, y + 2.5, w, h, 2, '#06121d66')
    box(ctx, x + 3, y - 2.5, w * .36, 6, 2, dark)
    box(ctx, x, y, w, h, 2, gradient(ctx, y, y + h, [[0, colour], [1, dark]]))
    box(ctx, x + 1, y + 1, w - 2, 1, 0, '#ffffff66')
    box(ctx, x + w * .22, y + h * .3, w * .56, h * .42, 1, '#ffffffeb')
    line(ctx, [x + w * .32, y + h * .51, x + w * .66, y + h * .51], '#55636f', 1.2)
  }
  if (tough) {
    ctx.beginPath()
    ctx.roundRect(x + 1.5, y + 1.5, w - 3, h - 3, theme === 'heroes' ? 0 : 3)
    ink(ctx, '#ffffff', 1.4)
    if (cracked) crack(ctx, x, y, w, h, '#161032')
  }
}

function paddle(ctx: Ctx, theme: ThemeName, x: number, width: number) {
  const left = x - width / 2, y = PADDLE_Y, h = PADDLE_H
  ctx.fillStyle = '#05041066'
  ctx.beginPath()
  ctx.ellipse(x, y + h + 8, width * .48, 3.5, 0, 0, TAU)
  ctx.fill()
  if (theme === 'anime') { // lacquered bar with gold caps
    box(ctx, left, y, width, h, h / 2, gradient(ctx, y, y + h, [[0, '#ff8a6a'], [.5, '#f0644b'], [1, '#a5303c']]))
    for (const at of [left, left + width - 16]) box(ctx, at, y - 1, 16, h + 2, 6, gradient(ctx, y, y + h, [[0, '#fff0c4'], [1, '#d99b45']]))
    line(ctx, [left + 22, y + 3.5, x + width / 2 - 22, y + 3.5], '#ffc4ad', 1.4)
    for (let i = 0; i < 5; i++) disc(ctx, x + Math.cos(i * TAU / 5 - 1.57) * 3, y + h / 2 + Math.sin(i * TAU / 5 - 1.57) * 3, 2, '#ffd1e3')
    disc(ctx, x, y + h / 2, 1.5, '#a5303c')
  } else if (theme === 'heroes') { // a winged girder
    box(ctx, left, y, width, h, h / 2, '#ffd23f')
    ink(ctx, '#0b1020', 2)
    box(ctx, left + 7, y + h - 5, width - 14, 3, 1, '#e09b17')
    for (const side of [-1, 1]) {
      const end = x + side * width / 2
      shape(ctx, [end - side * 3, y + 2, end - side * 16, y + 3, end - side * 12, y + h / 2, end - side * 15, y + h - 3, end - side * 3, y + h - 2], '#fff6e0')
      ink(ctx, '#0b1020', 1.2)
      box(ctx, x + side * (width / 2 - 25) - 4, y + 2.5, 8, h - 5, 1, '#e5383b')
    }
    const points: number[] = []
    for (let i = 0; i < 10; i++) points.push(x + Math.cos(i * TAU / 10 - 1.57) * (i % 2 ? 3 : 6.5), y + h / 2 + Math.sin(i * TAU / 10 - 1.57) * (i % 2 ? 3 : 6.5))
    shape(ctx, points, '#e5383b')
  } else { // a wooden ruler
    box(ctx, left, y, width, h, 4, gradient(ctx, y, y + h, [[0, '#f8dc9a'], [1, '#d5ab55']]))
    for (let i = 1; i * 6 < width - 14; i++) line(ctx, [left + 7 + i * 6, y + 1, left + 7 + i * 6, y + (i % 5 ? 4.5 : 8)], '#6f5220', 1)
    for (const at of [left, left + width - 7]) box(ctx, at, y, 7, h, 3, '#c0392b')
  }
}

function ballShape(ctx: Ctx, theme: ThemeName, x: number, y: number) {
  if (theme === 'anime') {
    glow(ctx, x, y, RADIUS * 3, '#ffd58a80')
    disc(ctx, x, y, RADIUS, '#fff6d8')
    disc(ctx, x - 2, y - 2, 2, '#ffffff')
  } else if (theme === 'heroes') {
    disc(ctx, x, y, RADIUS, '#fff6e0')
    ink(ctx, '#0b1020', 2)
    disc(ctx, x + 1.4, y + 1.4, RADIUS * .5, '#ecdcb0')
    disc(ctx, x - 2.2, y - 2.2, 1.6, '#ffffff')
  } else {
    disc(ctx, x, y, RADIUS + 3, '#f6d86038')
    disc(ctx, x, y, RADIUS, '#e5553f')
    disc(ctx, x - 2.2, y - 2.4, 2.1, '#ffffffd0')
  }
}

function trails(ctx: Ctx, theme: ThemeName, fx: Fx) {
  for (const trail of fx.trail) {
    if (!trail.length) continue
    if (theme === 'heroes') { // one comic speed wedge
      const from = trail[0], to = trail[trail.length - 1]
      const angle = Math.atan2(to.y - from.y, to.x - from.x), nx = Math.sin(angle) * RADIUS * .9, ny = -Math.cos(angle) * RADIUS * .9
      shape(ctx, [from.x, from.y, to.x + nx, to.y + ny, to.x - nx, to.y - ny], '#ffd23fa0')
      shape(ctx, [(from.x + to.x) / 2, (from.y + to.y) / 2, to.x + nx * .5, to.y + ny * .5, to.x - nx * .5, to.y - ny * .5], '#fff6e0e0')
    } else trail.forEach((point, i) => {
      ctx.globalAlpha = .45 * (i + 1) / trail.length
      disc(ctx, point.x, point.y, RADIUS * (i + 1) / (trail.length + 1), theme === 'anime' ? '#ffe3a8' : '#f6d860')
      ctx.globalAlpha = 1
    })
  }
}

function icon(ctx: Ctx, power: Power, x: number, y: number) {
  ctx.lineWidth = 1.8
  ctx.beginPath()
  if (power === 'wide') {
    ctx.moveTo(x - 6, y); ctx.lineTo(x + 6, y)
    ctx.moveTo(x - 3, y - 4); ctx.lineTo(x - 6, y); ctx.lineTo(x - 3, y + 4)
    ctx.moveTo(x + 3, y - 4); ctx.lineTo(x + 6, y); ctx.lineTo(x + 3, y + 4)
    ctx.stroke()
  } else if (power === 'multi') {
    for (const [dx, dy] of [[0, -3.5], [-4, 3], [4, 3]]) { ctx.moveTo(x + dx + 2.6, y + dy); ctx.arc(x + dx, y + dy, 2.6, 0, Math.PI * 2) }
    ctx.fill()
  } else if (power === 'slow') {
    ctx.arc(x, y, 6, 0, Math.PI * 2)
    ctx.moveTo(x, y - 3.5); ctx.lineTo(x, y); ctx.lineTo(x + 3, y + 1.5)
    ctx.stroke()
  } else if (power === 'sticky') {
    ctx.moveTo(x - 5.5, y - 5.5); ctx.lineTo(x + 5.5, y - 5.5); ctx.lineTo(x + 5.5, y + 1); ctx.lineTo(x + 1, y + 5.5); ctx.lineTo(x - 5.5, y + 5.5)
    ctx.closePath()
    ctx.moveTo(x + 5.5, y + 1); ctx.lineTo(x + 1, y + 1); ctx.lineTo(x + 1, y + 5.5)
    ctx.stroke()
  } else {
    ctx.moveTo(x, y + 6)
    ctx.bezierCurveTo(x - 10, y - 1, x - 5, y - 9, x, y - 3)
    ctx.bezierCurveTo(x + 5, y - 9, x + 10, y - 1, x, y + 6)
    ctx.fill()
  }
}

function label(ctx: Ctx, text: string, x: number, y: number, font: string, colour: string, outline: string) {
  ctx.font = font
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineWidth = 4
  ctx.lineJoin = 'round'
  ctx.strokeStyle = outline
  ctx.strokeText(text, x, y)
  ctx.fillStyle = colour
  ctx.fillText(text, x, y)
}

export function draw(ctx: Ctx, game: Game, fx: Fx, theme: ThemeName, ready = false) {
  const p = retroPalette(theme)
  scenery(ctx, `bricks-${theme}`, WIDTH, HEIGHT, layer => background(layer, theme))
  if (theme === 'anime') { // the cords the charms hang from
    const rows = new Set(game.bricks.map(brick => brick.y))
    ctx.strokeStyle = '#8d7ab866'
    ctx.lineWidth = 1
    for (const y of rows) {
      ctx.beginPath()
      ctx.moveTo(LEFT - 8, y)
      ctx.quadraticCurveTo(WIDTH / 2, y + 7, WIDTH - LEFT + 8, y)
      ctx.stroke()
    }
  }
  for (const brick of game.bricks) brickShape(ctx, p, brick, theme)

  for (const bit of fx.bits) {
    ctx.globalAlpha = Math.min(1, bit.life * 2.5)
    ctx.fillStyle = hueOf(p, bit.hue)
    ctx.fillRect(bit.x - 2.5, bit.y - 2.5, 5, 5)
    if (theme === 'heroes') { ctx.strokeStyle = '#0b1020'; ctx.lineWidth = 1; ctx.strokeRect(bit.x - 2.5, bit.y - 2.5, 5, 5) }
  }
  ctx.globalAlpha = 1

  for (const drop of game.drops) {
    const { letter, hue } = POWERS[drop.power]
    box(ctx, drop.x - 19, drop.y - 10, 38, 20, theme === 'anime' ? 10 : theme === 'heroes' ? 2 : 4, p.hues[hue])
    ink(ctx, theme === 'heroes' ? '#0b1020' : '#ffffff', 1.5)
    ctx.strokeStyle = ctx.fillStyle = '#10142a'
    icon(ctx, drop.power, drop.x - 8, drop.y)
    ctx.font = p.font(13)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#10142a'
    ctx.fillText(letter, drop.x + 8, drop.y + 1)
  }

  trails(ctx, theme, fx)
  const { x, width } = game.paddle
  paddle(ctx, theme, x, width)
  if (game.effects.sticky > 0) box(ctx, x - width / 2 + 6, PADDLE_Y - 3, width - 12, 3, 1.5, p.hues[1])
  for (const ball of game.balls) ballShape(ctx, theme, ball.x, ball.y)

  const active = (['wide', 'slow', 'sticky'] as Timed[]).filter(key => game.effects[key] > 0)
  active.forEach((key, i) => {
    const left = 18 + i * 154
    const { label: name, hue } = POWERS[key]
    box(ctx, left - 8, HEIGHT - 30, 148, 27, 6, '#08081ab0')
    ctx.strokeStyle = ctx.fillStyle = p.hues[hue]
    icon(ctx, key, left + 6, HEIGHT - 16)
    ctx.font = p.font(13)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = p.text
    ctx.fillText(name, left + 20, HEIGHT - 21)
    ctx.fillStyle = p.grid
    ctx.fillRect(left + 20, HEIGHT - 11, 110, 4)
    ctx.fillStyle = p.hues[hue]
    ctx.fillRect(left + 20, HEIGHT - 11, 110 * game.effects[key] / DURATION[key], 4)
  })

  for (const float of fx.floats) {
    ctx.globalAlpha = Math.min(1, float.life * 3)
    label(ctx, float.text, Math.min(WIDTH - 50, Math.max(50, float.x)), float.y - (fx.still ? 0 : (.8 - Math.min(.8, float.life)) * 28), p.font(16), p.accent, p.bg)
  }
  ctx.globalAlpha = 1

  // Before Start the wall itself is the picture.
  if (game.banner > 0 && !game.over && !ready) {
    ctx.globalAlpha = Math.min(1, game.banner * 2)
    box(ctx, 90, 336, WIDTH - 180, 84, theme === 'anime' ? 18 : 5, p.panel)
    ink(ctx, p.accent, 2)
    label(ctx, `Level ${game.level}`, WIDTH / 2, 365, p.font(32), p.accent, p.panel)
    label(ctx, levelName(game.level, theme), WIDTH / 2, 398, p.font(17), p.text, p.panel)
    ctx.globalAlpha = 1
  }
}
