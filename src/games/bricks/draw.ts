import type { RetroPalette } from '../retro/theme'
import { BRICK_H, BRICK_W, DURATION, HEIGHT, PADDLE_H, PADDLE_Y, POWERS, RADIUS, WIDTH } from './engine'
import type { Brick, Game, GameEvent, Power, Timed } from './engine'
import { levelAt } from './levels'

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

function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}
function fill(ctx: CanvasRenderingContext2D, colour: string, alpha = 1) {
  ctx.globalAlpha = alpha
  ctx.fillStyle = colour
  ctx.fill()
  ctx.globalAlpha = 1
}

function background(ctx: CanvasRenderingContext2D, p: RetroPalette) {
  ctx.fillStyle = p.bg
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  ctx.strokeStyle = p.grid
  ctx.lineWidth = 1
  ctx.beginPath()
  for (let y = 40; y < HEIGHT; y += 28) { ctx.moveTo(0, y + .5); ctx.lineTo(WIDTH, y + .5) }
  if (p.glow) for (let x = 16; x < WIDTH; x += 28) { ctx.moveTo(x + .5, 0); ctx.lineTo(x + .5, HEIGHT) }
  ctx.globalAlpha = p.glow ? .55 : .9
  ctx.stroke()
  ctx.globalAlpha = 1
  if (!p.glow) { // ruled notepad margin
    ctx.fillStyle = p.hues[0]
    ctx.globalAlpha = .25
    ctx.fillRect(10, 0, 1, HEIGHT)
    ctx.globalAlpha = 1
    return
  }
  const wash = ctx.createLinearGradient(0, 0, 0, HEIGHT)
  wash.addColorStop(0, 'transparent')
  wash.addColorStop(1, p.hues[5] + '2e')
  ctx.fillStyle = wash
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
}

function brickShape(ctx: CanvasRenderingContext2D, p: RetroPalette, brick: Brick) {
  const x = brick.x + 1.5
  const y = brick.y + 1.5
  const w = BRICK_W - 3
  const h = BRICK_H - 3
  const colour = brick.kind === 'steel' ? p.muted : p.hues[brick.kind === 'tough' ? 5 : brick.hue]
  if (!p.glow) { box(ctx, x + 1.5, y + 2, w, h, 3); fill(ctx, p.text, .16) }
  box(ctx, x, y, w, h, 3)
  fill(ctx, p.bg)
  fill(ctx, colour, brick.kind === 'tough' ? .55 : p.glow ? .82 : .9)
  // bevel
  ctx.fillStyle = '#fff'
  ctx.globalAlpha = .42
  ctx.fillRect(x + 2, y + 1, w - 4, 2)
  ctx.fillStyle = '#000'
  ctx.globalAlpha = .26
  ctx.fillRect(x + 2, y + h - 3, w - 4, 2)
  ctx.globalAlpha = 1
  if (p.glow) { box(ctx, x, y, w, h, 3); ctx.strokeStyle = colour; ctx.lineWidth = 1; ctx.stroke() }
  if (brick.kind === 'steel') {
    ctx.strokeStyle = p.bg
    ctx.lineWidth = 2
    ctx.beginPath()
    for (let i = 8; i < w; i += 9) { ctx.moveTo(x + i, y + 3); ctx.lineTo(x + i - 6, y + h - 3) }
    ctx.stroke()
    ctx.fillStyle = p.text
    for (const rx of [x + 3, x + w - 5]) ctx.fillRect(rx, y + h / 2 - 1, 2, 2)
  } else if (brick.kind === 'tough') {
    ctx.strokeStyle = p.text
    ctx.lineWidth = 1.5
    box(ctx, x + 3.5, y + 3.5, w - 7, h - 7, 2)
    ctx.stroke()
    if (brick.hp === 1) {
      ctx.strokeStyle = p.bg
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.moveTo(x + w * .62, y)
      ctx.lineTo(x + w * .45, y + h * .4)
      ctx.lineTo(x + w * .58, y + h * .6)
      ctx.lineTo(x + w * .38, y + h)
      ctx.moveTo(x + w * .45, y + h * .4)
      ctx.lineTo(x + w * .2, y + h * .55)
      ctx.stroke()
    }
  }
}

function icon(ctx: CanvasRenderingContext2D, power: Power, x: number, y: number) {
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

function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, colour: string, outline: string) {
  ctx.font = `800 ${size}px system-ui, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineWidth = 4
  ctx.lineJoin = 'round'
  ctx.strokeStyle = outline
  ctx.strokeText(text, x, y)
  ctx.fillStyle = colour
  ctx.fillText(text, x, y)
}

export function draw(ctx: CanvasRenderingContext2D, game: Game, fx: Fx, p: RetroPalette) {
  background(ctx, p)
  for (const brick of game.bricks) brickShape(ctx, p, brick)

  for (const bit of fx.bits) {
    ctx.globalAlpha = Math.min(1, bit.life * 2.5)
    ctx.fillStyle = hueOf(p, bit.hue)
    ctx.fillRect(bit.x - 2.5, bit.y - 2.5, 5, 5)
  }
  ctx.globalAlpha = 1

  for (const drop of game.drops) {
    const { letter, hue } = POWERS[drop.power]
    box(ctx, drop.x - 19, drop.y - 10, 38, 20, 10)
    fill(ctx, p.hues[hue])
    ctx.strokeStyle = p.text
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.strokeStyle = ctx.fillStyle = p.bg
    icon(ctx, drop.power, drop.x - 8, drop.y)
    ctx.font = '900 13px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = p.bg
    ctx.fillText(letter, drop.x + 8, drop.y + 1)
  }

  for (const trail of fx.trail) trail.forEach((point, i) => {
    ctx.beginPath()
    ctx.arc(point.x, point.y, RADIUS * (i + 1) / (trail.length + 2), 0, Math.PI * 2)
    fill(ctx, p.accent, .4 * (i + 1) / trail.length)
  })

  const { x, width } = game.paddle
  if (p.glow) { ctx.shadowColor = p.accent; ctx.shadowBlur = 16 }
  box(ctx, x - width / 2, PADDLE_Y, width, PADDLE_H, 7)
  fill(ctx, p.accent)
  ctx.shadowBlur = 0
  for (const side of [-1, 1]) { // end caps show where the bounce gets steep
    box(ctx, x + side * (width / 2 - 8) - 6, PADDLE_Y + 2, 12, PADDLE_H - 4, 5)
    fill(ctx, p.hues[0])
  }
  ctx.fillStyle = '#fff'
  ctx.globalAlpha = .4
  ctx.fillRect(x - width / 2 + 17, PADDLE_Y + 3, width - 34, 2)
  ctx.globalAlpha = 1
  if (game.effects.sticky > 0) {
    ctx.fillStyle = p.hues[1]
    ctx.fillRect(x - width / 2 + 6, PADDLE_Y - 2, width - 12, 3)
  }

  for (const ball of game.balls) {
    if (p.glow) { ctx.shadowColor = p.accent; ctx.shadowBlur = 14 }
    ctx.beginPath()
    ctx.arc(ball.x, ball.y, RADIUS, 0, Math.PI * 2)
    fill(ctx, p.glow ? '#fff' : p.text)
    ctx.shadowBlur = 0
    ctx.beginPath()
    ctx.arc(ball.x - 2, ball.y - 2, 2, 0, Math.PI * 2)
    fill(ctx, p.glow ? p.accent : p.bg)
  }

  const active = (['wide', 'slow', 'sticky'] as Timed[]).filter(key => game.effects[key] > 0)
  active.forEach((key, i) => {
    const left = 18 + i * 154
    const { label: name, hue } = POWERS[key]
    ctx.strokeStyle = ctx.fillStyle = p.hues[hue]
    icon(ctx, key, left + 8, HEIGHT - 16)
    ctx.font = '700 13px system-ui, sans-serif'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = p.text
    ctx.fillText(name, left + 22, HEIGHT - 19)
    ctx.fillStyle = p.grid
    ctx.fillRect(left + 22, HEIGHT - 9, 110, 4)
    ctx.fillStyle = p.hues[hue]
    ctx.fillRect(left + 22, HEIGHT - 9, 110 * game.effects[key] / DURATION[key], 4)
  })

  for (const float of fx.floats) {
    ctx.globalAlpha = Math.min(1, float.life * 3)
    label(ctx, float.text, Math.min(WIDTH - 50, Math.max(50, float.x)), float.y - (fx.still ? 0 : (.8 - Math.min(.8, float.life)) * 28), 15, p.text, p.bg)
  }
  ctx.globalAlpha = 1

  if (game.banner > 0 && !game.over) {
    ctx.globalAlpha = Math.min(1, game.banner * 2)
    box(ctx, 90, 336, WIDTH - 180, 84, 16)
    fill(ctx, p.panel)
    ctx.strokeStyle = p.accent
    ctx.lineWidth = 2
    ctx.stroke()
    label(ctx, `Level ${game.level}`, WIDTH / 2, 365, 32, p.accent, p.panel)
    label(ctx, levelAt(game.level).name, WIDTH / 2, 398, 16, p.text, p.panel)
    ctx.globalAlpha = 1
  }
}
