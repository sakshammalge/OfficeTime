import { retroPalette } from '../retro/theme'
import type { ThemeName } from '../retro/theme'
import {
  ALIEN_H, ALIEN_W, BLOCK, BOSS_H, BOSS_W, COURIER_H, COURIER_W, COURIER_Y, HEIGHT, SHIELD_XS, SHIELD_Y, SHIP_H, SHIP_W, SHIP_Y, WIDTH,
  alienPosition,
} from './engine'
import type { Game, PowerKind } from './engine'
import { boss as bossSprite, courier as courierSprite, creatures, ship as shipSprite } from './sprites'
import type { Sprite } from './sprites'

export const POWER_MARK: Record<PowerKind, string> = { triple: '3', rapid: 'R', shield: 'S' }

function sprite(ctx: CanvasRenderingContext2D, art: Sprite, x: number, y: number, w: number, h: number, colours: Record<string, string>) {
  const cw = w / art[0].length
  const ch = h / art.length
  art.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      const colour = colours[row[c]]
      if (!colour) continue
      ctx.fillStyle = colour
      ctx.fillRect(x + c * cw, y + r * ch, cw + 0.4, ch + 0.4)
    }
  })
}

function sky(ctx: CanvasRenderingContext2D, theme: ThemeName, time: number) {
  const p = retroPalette(theme)
  ctx.fillStyle = p.bg
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  if (theme === 'office') {
    // Ruled notepad paper with a margin line.
    ctx.fillStyle = p.grid
    for (let y = 40; y < HEIGHT; y += 28) ctx.fillRect(0, y, WIDTH, 1)
    ctx.fillStyle = '#e9b8b0'
    ctx.fillRect(34, 0, 1, HEIGHT)
    return
  }
  for (const [count, speed, size, alpha] of [[46, 5, 1.5, 0.35], [24, 11, 2, 0.55], [10, 20, 3, 0.8]]) {
    ctx.globalAlpha = alpha
    for (let i = 0; i < count; i++) {
      const x = (i * 137.5 + size * 91) % WIDTH
      const y = (i * 89.7 + size * 53 + time * speed) % HEIGHT
      ctx.fillStyle = i % 7 === 0 ? p.hues[(i + 4) % 6] : p.text
      ctx.fillRect(x, y, size, size)
    }
  }
  ctx.globalAlpha = 1
}

export function draw(ctx: CanvasRenderingContext2D, game: Game, theme: ThemeName, time: number, reduced: boolean) {
  const p = retroPalette(theme)
  const [pink, amber, , teal, blue, violet] = p.hues
  const light = theme === 'office' ? '#8d8672' : '#ffffff'
  const eye = '#ffffff'
  const dark = theme === 'office' ? '#2c2a24' : '#120d1c'
  const kindHue = theme === 'heroes' ? [pink, teal, amber] : theme === 'office' ? [violet, blue, amber] : [pink, violet, amber]
  sky(ctx, theme, reduced ? 0 : time)

  ctx.fillStyle = p.muted
  ctx.globalAlpha = 0.5
  ctx.fillRect(0, SHIP_Y + SHIP_H + 7, WIDTH, 2)
  ctx.globalAlpha = 1

  // Desk dividers: a capped, framed fabric panel on two feet.
  game.shields.forEach((rows, s) => {
    rows.forEach((cells, r) => cells.forEach((solid, c) => {
      if (!solid) return
      const x = SHIELD_XS[s] + c * BLOCK
      const y = SHIELD_Y + r * BLOCK
      ctx.fillStyle = blue
      ctx.fillRect(x, y, BLOCK + 0.4, BLOCK + 0.4)
      ctx.fillStyle = dark
      ctx.globalAlpha = (r + c) % 2 ? 0.18 : 0.08
      ctx.fillRect(x, y, BLOCK, BLOCK)
      ctx.globalAlpha = 1
      ctx.fillStyle = theme === 'office' ? dark : p.text
      if (r === 0) ctx.fillRect(x, y, BLOCK + 0.4, 3)
      if (c === 0 || c === cells.length - 1) ctx.fillRect(c ? x + BLOCK - 2 : x, y, 2, BLOCK + 0.4)
    }))
    const base = SHIELD_Y + rows.length * BLOCK
    for (const c of [1, rows[0].length - 3]) {
      if (!rows[rows.length - 1].slice(c, c + 2).some(Boolean)) continue
      const x = SHIELD_XS[s] + c * BLOCK
      ctx.fillStyle = p.muted
      ctx.fillRect(x + 4, base, 4, 5)
      ctx.fillRect(x - 1, base + 4, 14, 3)
    }
  })

  const frame = reduced ? 0 : Math.floor(time * 2) % 2
  for (const alien of game.aliens) {
    if (!alien.alive) continue
    const at = alienPosition(game, alien)
    sprite(ctx, creatures[alien.kind][frame], at.x, at.y, ALIEN_W, ALIEN_H, { '#': kindHue[alien.kind], o: light, x: dark, e: alien.kind === 1 ? p.text : eye })
  }

  const boss = game.boss
  if (boss) {
    const body = boss.flash > 0 && !reduced ? p.text : boss.hp <= boss.max / 2 ? p.danger : blue
    sprite(ctx, bossSprite, boss.x, boss.y, BOSS_W, BOSS_H, { '#': body, o: theme === 'office' ? '#d9d4c2' : '#e8ecf5', x: dark, e: amber })
    ctx.fillStyle = p.panel
    ctx.fillRect(120, 34, 240, 12)
    ctx.fillStyle = p.danger
    ctx.fillRect(122, 36, 236 * boss.hp / boss.max, 8)
    ctx.fillStyle = p.text
    ctx.font = '700 19px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText('THE SHREDDER', WIDTH / 2, 28)
  }

  if (game.courier) sprite(ctx, courierSprite, game.courier.x, COURIER_Y, COURIER_W, COURIER_H, { '#': teal, o: p.muted, x: theme === 'office' ? dark : p.text, e: eye })

  // Your shots are slim bolts; theirs are fat zigzags, so shape tells them apart.
  ctx.fillStyle = p.accent
  for (const s of game.shots) ctx.fillRect(s.x - 2, s.y - 6, 4, 13)
  ctx.fillStyle = p.danger
  for (const b of game.bombs) {
    const zig = reduced ? 2 : Math.floor(b.y / 8) % 2 ? 2 : -2
    ctx.fillRect(b.x - 3 + zig, b.y - 12, 6, 4)
    ctx.fillRect(b.x - 3 - zig, b.y - 8, 6, 4)
    ctx.fillRect(b.x - 4, b.y - 4, 8, 7)
  }

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const d of game.drops) {
    ctx.fillStyle = d.kind === 'shield' ? teal : d.kind === 'rapid' ? amber : pink
    ctx.beginPath()
    ctx.arc(d.x, d.y, 12, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = p.bg
    ctx.font = '900 19px system-ui, sans-serif'
    ctx.fillText(POWER_MARK[d.kind], d.x, d.y + 1)
  }

  if (game.over !== 'shot') {
    const safe = game.invulnerable > 0
    if (!safe || reduced || Math.floor(time * 8) % 2 === 0) {
      sprite(ctx, shipSprite, game.x - SHIP_W / 2, SHIP_Y, SHIP_W, SHIP_H, { '#': theme === 'office' ? p.accent : teal, o: amber, x: dark, e: eye })
    }
    ctx.strokeStyle = p.text
    ctx.lineWidth = 2
    if (safe && reduced) ctx.strokeRect(game.x - SHIP_W / 2 - 3, SHIP_Y - 3, SHIP_W + 6, SHIP_H + 6)
    if (game.guard) {
      ctx.strokeStyle = teal
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.arc(game.x, SHIP_Y + 17, 26, Math.PI * 1.08, Math.PI * 1.92)
      ctx.stroke()
    }
  }

  for (const b of game.blasts) {
    const life = b.age / 0.45
    const size = b.big ? 2 : 1
    ctx.globalAlpha = 1 - life
    ctx.fillStyle = [pink, teal, amber, blue][b.hue]
    if (reduced) ctx.fillRect(b.x - 9 * size, b.y - 9 * size, 18 * size, 18 * size)
    else for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4
      const r = (6 + life * 22) * size
      ctx.fillRect(b.x + Math.cos(angle) * r - 2 * size, b.y + Math.sin(angle) * r - 2 * size, 4 * size, 4 * size)
    }
    ctx.globalAlpha = 1
  }

  // Remaining lives and active power-ups sit under the ground line.
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  for (let i = 0; i < Math.min(game.lives, 6); i++) sprite(ctx, shipSprite, 10 + i * 24, HEIGHT - 20, 18, 12, { '#': p.muted, o: p.muted, x: p.muted, e: p.muted })
  const powers = [game.triple > 0 && `TRIPLE ${Math.ceil(game.triple)}s`, game.rapid > 0 && `RAPID ${Math.ceil(game.rapid)}s`, game.guard && 'SHIELD'].filter(Boolean)
  ctx.textAlign = 'right'
  ctx.fillStyle = p.text
  ctx.font = '800 19px system-ui, sans-serif'
  ctx.fillText(powers.join('  ·  '), WIDTH - 10, HEIGHT - 13)

  if (game.banner > 0) {
    ctx.fillStyle = p.panel
    ctx.fillRect(90, 286, 300, 84)
    ctx.strokeStyle = p.accent
    ctx.lineWidth = 2
    ctx.strokeRect(90, 286, 300, 84)
    ctx.textAlign = 'center'
    ctx.fillStyle = p.accent
    ctx.font = '900 36px system-ui, sans-serif'
    ctx.fillText(`Wave ${game.wave}`, WIDTH / 2, 318)
    ctx.fillStyle = p.text
    ctx.font = '600 19px system-ui, sans-serif'
    ctx.fillText(game.boss ? 'The Shredder is coming' : `Wave ${game.wave - 1} cleared`, WIDTH / 2, 350)
  }
}
