import { box, cloud, disc, glow, gradient, halftone, ink, line, moon, random, rays, scenery, shape, skyline, stars, TAU, town } from '../retro/scenery'
import type { Ctx } from '../retro/scenery'
import { retroPalette } from '../retro/theme'
import type { ThemeName } from '../retro/theme'
import {
  ALIEN_H, ALIEN_W, BLOCK, BOSS_H, BOSS_W, COURIER_H, COURIER_W, COURIER_Y, HEIGHT, SHIELD_XS, SHIELD_Y, SHIP_H, SHIP_W, SHIP_Y, WIDTH,
  alienPosition,
} from './engine'
import type { Game, PowerKind } from './engine'

export const POWER_MARK: Record<PowerKind, string> = { triple: '3', rapid: 'R', shield: 'S' }
// What each theme calls the same enemies.
export const CAST = {
  anime: { foes: 'spirits', boss: 'the Night Lantern', ground: 'the rooftops' },
  heroes: { foes: 'saucers', boss: 'the Mothership', ground: 'the city' },
  office: { foes: 'gremlins', boss: 'the Shredder', ground: 'your desk' },
}
const KINDS: Record<ThemeName, [string, string, string]> = {
  anime: ['#ff9dc6', '#8fe0c0', '#ffd58a'],
  heroes: ['#2f6bff', '#a06cf0', '#e5383b'],
  office: ['#9b7bc4', '#7fbf6a', '#e5695a'],
}
const INK = '#0b1020'
const GROUND = SHIP_Y + SHIP_H + 7

function background(ctx: Ctx, theme: ThemeName) {
  const wash = (stops: [number, string][]) => box(ctx, 0, 0, WIDTH, HEIGHT, 0, gradient(ctx, 0, HEIGHT, stops))
  if (theme === 'anime') {
    wash([[0, '#110e2a'], [.6, '#251d52'], [.86, '#4a2e68'], [1, '#6a3f6e']])
    stars(ctx, WIDTH, HEIGHT * .75, 60, 41)
    moon(ctx, WIDTH * .86, 96, 26)
    cloud(ctx, 40, GROUND - 40, 220, '#32255a', '#7a5890')
    cloud(ctx, WIDTH - 20, GROUND - 56, 200, '#32255a', '#8a6398')
    town(ctx, WIDTH, GROUND + 6, .9, '#241c4e', '#161230', 17)
    box(ctx, 0, GROUND, WIDTH, HEIGHT - GROUND, 0, '#161230')
    box(ctx, 0, GROUND, WIDTH, 2, 0, '#7a5890')
  } else if (theme === 'heroes') {
    wash([[0, '#141c50'], [.6, '#232a6e'], [1, '#4a3784']])
    rays(ctx, WIDTH / 2, HEIGHT * .9, HEIGHT * 1.3, 22, '#8fa8ff14')
    halftone(ctx, 0, HEIGHT * .5, WIDTH, HEIGHT * .4, '#0b102066', 12)
    stars(ctx, WIDTH, HEIGHT * .6, 40, 5, '#fff6e0')
    disc(ctx, WIDTH - 66, 96, 24, '#f4742e'); ink(ctx, INK, 3)
    line(ctx, [WIDTH - 100, 104, WIDTH - 32, 88], INK, 8); line(ctx, [WIDTH - 100, 104, WIDTH - 32, 88], '#ffd23f', 3)
    skyline(ctx, WIDTH, GROUND, 1, '#1b1650', '#ffd23f', 33)
    box(ctx, 0, GROUND, WIDTH, HEIGHT - GROUND, 0, INK)
    box(ctx, 0, GROUND, WIDTH, 3, 0, '#4a5390')
  } else {
    wash([[0, '#1d3a55'], [1, '#2d567a']])
    stars(ctx, WIDTH, 260, 26, 13)
    disc(ctx, WIDTH - 64, 88, 20, '#f7e7b4'); disc(ctx, WIDTH - 56, 82, 18, '#214363')
    const next = random(29)
    for (let x = 6; x < WIDTH;) { // the city outside the window
      const w = 36 + next() * 34, h = 60 + next() * 110
      box(ctx, x, GROUND - h, w, h, 2, '#193048')
      for (let y = GROUND - h + 10; y < GROUND - 16; y += 16) for (let wx = x + 7; wx < x + w - 9; wx += 14) if (next() > .7) box(ctx, wx, y, 6, 8, 1, '#e9c23f99')
      x += w + 8
    }
    box(ctx, 0, GROUND, WIDTH, HEIGHT - GROUND, 0, gradient(ctx, GROUND, HEIGHT, [[0, '#c49264'], [1, '#8f6540']]))
    box(ctx, 0, GROUND, WIDTH, 2, 0, '#e3bd8f')
  }
}

function shields(ctx: Ctx, game: Game, theme: ThemeName) {
  game.shields.forEach((rows, s) => {
    rows.forEach((cells, r) => cells.forEach((solid, c) => {
      if (!solid) return
      const x = SHIELD_XS[s] + c * BLOCK, y = SHIELD_Y + r * BLOCK
      const open = { up: !rows[r - 1]?.[c], down: !rows[r + 1]?.[c], left: !cells[c - 1], right: !cells[c + 1] }
      if (theme === 'anime') { // rows of roof tiles under a ridge
        ctx.fillStyle = r === 0 ? '#c98b6a' : '#5b4a94'
        ctx.fillRect(x, y, BLOCK + .4, BLOCK + .4)
        if (r > 0) disc(ctx, x + BLOCK / 2 + (r % 2) * BLOCK / 2, y + 1, 3, '#453777')
        if (open.up) box(ctx, x, y, BLOCK + .4, 1.6, 0, r === 0 ? '#ffd8a8' : '#a995e0')
      } else if (theme === 'heroes') { // a concrete barrier
        ctx.fillStyle = r === 0 ? '#8fb2ff' : '#2f6bff'
        ctx.fillRect(x, y, BLOCK + .4, BLOCK + .4)
        if (r % 2 === 0 && c % 3 === r % 3) box(ctx, x, y, 1.2, BLOCK, 0, '#1c3fa8')
        if (open.up) box(ctx, x, y - 1, BLOCK + .4, 2, 0, INK)
        if (open.down) box(ctx, x, y + BLOCK - 1, BLOCK + .4, 2, 0, INK)
        if (open.left) box(ctx, x - 1, y, 2, BLOCK + .4, 0, INK)
        if (open.right) box(ctx, x + BLOCK - 1, y, 2, BLOCK + .4, 0, INK)
      } else { // a fabric cubicle wall with an aluminium rail
        ctx.fillStyle = (r + c) % 2 ? '#7d8c99' : '#74838f'
        ctx.fillRect(x, y, BLOCK + .4, BLOCK + .4)
        if (r === 0) box(ctx, x, y, BLOCK + .4, 3, 0, '#d9dee2')
        if (open.left || open.right) box(ctx, open.left ? x : x + BLOCK - 2, y, 2, BLOCK + .4, 0, '#c3cbd1')
      }
    }))
    const base = SHIELD_Y + rows.length * BLOCK
    for (const c of [1, rows[0].length - 3]) {
      if (!rows[rows.length - 1].slice(c, c + 2).some(Boolean)) continue
      const x = SHIELD_XS[s] + c * BLOCK
      box(ctx, x + 4, base, 4, 6, 0, theme === 'office' ? '#9aa6b0' : theme === 'heroes' ? INK : '#453777')
      box(ctx, x - 1, base + 5, 14, 3, 1, theme === 'office' ? '#9aa6b0' : theme === 'heroes' ? INK : '#453777')
    }
  })
  // Pinned notes on the office walls, only while their corner still stands.
  if (theme === 'office') game.shields.forEach((rows, s) => {
    if (rows[1]?.[2] && rows[2]?.[3]) box(ctx, SHIELD_XS[s] + 12, SHIELD_Y + 7, 11, 13, 1, s === 1 ? '#f0a8bd' : '#fbe488')
  })
}

function eyes(ctx: Ctx, x: number, y: number, gap: number, r: number) {
  for (const side of [-gap, gap]) {
    disc(ctx, x + side, y, r, '#ffffff')
    disc(ctx, x + side, y + r * .25, r * .55, '#161032')
  }
}
// The wavy hem of a ghost or gremlin, which swaps every other beat.
function hem(ctx: Ctx, x: number, y: number, w: number, head: number, frame: number, fill: string) {
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.moveTo(x - w, y)
  ctx.arc(x, y - head, w, Math.PI, 0)
  ctx.lineTo(x + w, y)
  const step = w / 2
  for (let i = 0; i < 4; i++) {
    const from = x + w - i * step
    ctx.quadraticCurveTo(from - step / 2, y + ((i + frame) % 2 ? -4 : 6), from - step, y)
  }
  ctx.closePath()
  ctx.fill()
}

// x, y is the middle of a 36 by 30 box.
function foe(ctx: Ctx, theme: ThemeName, kind: 0 | 1 | 2, frame: number, x: number, y: number) {
  const fill = KINDS[theme][kind]
  if (theme === 'anime') {
    glow(ctx, x, y, 22, `${fill}40`)
    if (kind === 1) shape(ctx, [x - 4, y - 11, x + (frame ? 5 : -1), y - 17, x + 5, y - 10], fill)
    if (kind === 2) { shape(ctx, [x - 13, y - 6, x - 12, y - 16, x - 4, y - 11], fill); shape(ctx, [x + 13, y - 6, x + 12, y - 16, x + 4, y - 11], fill) }
    hem(ctx, x, y + 9, 13, 8, frame, fill)
    eyes(ctx, x, y - 2, 5, 3.8)
    disc(ctx, x - 9, y + 3, 2, '#c94a7866'); disc(ctx, x + 9, y + 3, 2, '#c94a7866')
  } else if (theme === 'heroes') {
    ctx.fillStyle = '#9ff0d0'
    ctx.beginPath(); ctx.arc(x, y - 1, 9.5, Math.PI, 0); ctx.fill(); ink(ctx, INK, 2)
    for (const side of [-3.5, 3.5]) disc(ctx, x + side, y - 4, 2.2, INK)
    if (kind === 1) { line(ctx, [x, y - 10, x, y - 15], INK, 2); disc(ctx, x, y - 15, 2.4, '#ffd23f') }
    if (kind === 2) for (const side of [-1, 1]) { shape(ctx, [x + side * 9, y + 6, x + side * 17, y + 13, x + side * 4, y + 9], '#ffd23f'); ink(ctx, INK, 1.5) }
    ctx.fillStyle = fill
    ctx.beginPath(); ctx.ellipse(x, y + 4, 17.5, 7.5, 0, 0, TAU); ctx.fill(); ink(ctx, INK, 2.2)
    for (let i = -1; i <= 1; i++) disc(ctx, x + i * 9, y + 4.5, 2.2, (i + frame + 3) % 2 ? '#ffd23f' : '#fff6e0')
  } else {
    for (const side of [-1, 1]) {
      const tip = x + side * (frame ? 11 : 8)
      if (kind === 2) shape(ctx, [x + side * 5, y - 8, x + side * 12, y - 15, x + side * 11, y - 3], fill)
      else { line(ctx, [x + side * 5, y - 9, tip, y - 15], fill, 2.5); disc(ctx, tip, y - 15, 2.6, fill) }
    }
    hem(ctx, x, y + 9, 13.5, 7, frame, fill)
    if (kind === 1) { disc(ctx, x, y - 3, 6, '#ffffff'); disc(ctx, x, y - 2, 3, '#161032') }
    else eyes(ctx, x, y - 3, 5, 4)
    line(ctx, [x - 4, y + 5, x - 1.5, y + 7, x + 1.5, y + 5, x + 4, y + 7], '#161032', 1.4)
  }
}

function boss(ctx: Ctx, theme: ThemeName, x: number, y: number, hurt: string | null) {
  const mid = x + BOSS_W / 2
  if (theme === 'anime') { // a great paper lantern with a face
    const body = hurt ?? '#f0644b'
    glow(ctx, mid, y + 36, 90, '#ffb06040')
    ctx.fillStyle = body
    ctx.beginPath(); ctx.ellipse(mid, y + 38, 60, 30, 0, 0, TAU); ctx.fill()
    for (const dx of [-38, -14, 14, 38]) line(ctx, [mid + dx, y + 16, mid + dx * 1.15, y + 38, mid + dx, y + 60], '#a5323f', 1.5)
    box(ctx, mid - 30, y + 2, 60, 10, 4, '#3a2a63'); box(ctx, mid - 26, y + 64, 52, 8, 4, '#3a2a63')
    eyes(ctx, mid, y + 30, 20, 10)
    ctx.fillStyle = '#3a0d26'; ctx.beginPath(); ctx.arc(mid, y + 46, 18, 0, Math.PI); ctx.fill()
    shape(ctx, [mid - 5, y + 54, mid + 7, y + 54, mid + 4, y + 70, mid - 2, y + 70], '#ff9dc6')
    for (const side of [-1, 1]) hem(ctx, mid + side * 66, y + 46, 8, 8, 0, '#ffd58a')
  } else if (theme === 'heroes') {
    ctx.fillStyle = '#9ff0d0'
    ctx.beginPath(); ctx.arc(mid, y + 34, 34, Math.PI, 0); ctx.fill(); ink(ctx, INK, 3)
    eyes(ctx, mid, y + 20, 12, 8)
    ctx.fillStyle = hurt ?? '#2f6bff'
    ctx.beginPath(); ctx.ellipse(mid, y + 46, 72, 22, 0, 0, TAU); ctx.fill(); ink(ctx, INK, 3.5)
    for (let i = -3; i <= 3; i++) { disc(ctx, mid + i * 19, y + 47, 5, i % 2 ? '#ffd23f' : '#fff6e0'); ink(ctx, INK, 1.5) }
    shape(ctx, [mid - 24, y + 66, mid + 24, y + 66, mid + 14, y + BOSS_H, mid - 14, y + BOSS_H], '#e5383b'); ink(ctx, INK, 2)
  } else { // the Shredder
    box(ctx, x + 6, y + 8, BOSS_W - 12, 46, 8, hurt ?? '#8c979f')
    box(ctx, x + 6, y + 8, BOSS_W - 12, 8, [8, 8, 0, 0], '#c3cbd1')
    box(ctx, x + 22, y + 2, BOSS_W - 44, 10, 3, '#33404b')
    for (const side of [-1, 1]) { // glaring lamps
      disc(ctx, mid + side * 30, y + 28, 10, '#fbe488'); disc(ctx, mid + side * 30, y + 29, 4.5, '#161032')
      line(ctx, [mid + side * 44, y + 16, mid + side * 17, y + 22], '#22303c', 4)
    }
    box(ctx, x + 18, y + 42, BOSS_W - 36, 7, 3, '#161c22')
    for (let i = 0; i < 9; i++) box(ctx, x + 24 + i * 11, y + 48, 7, 14 + (i % 3) * 5, 1, '#f6f4ee')
  }
}

function courier(ctx: Ctx, theme: ThemeName, x: number, y: number, dir: number) {
  const mid = x + COURIER_W / 2, cy = y + COURIER_H / 2
  if (theme === 'anime') { // a paper crane
    shape(ctx, [mid - 8, cy + 2, mid - 2, cy - 13, mid + 8, cy + 2], '#c9b8ff')
    shape(ctx, [mid - 22 * dir, cy - 7, mid - 4 * dir, cy + 2, mid + 12 * dir, cy - 2, mid + 22 * dir, cy - 8, mid + 17 * dir, cy - 2, mid + 8 * dir, cy + 8, mid - 6 * dir, cy + 8], '#f6f1ff')
  } else if (theme === 'heroes') { // an airship
    ctx.fillStyle = '#ffd23f'
    ctx.beginPath(); ctx.ellipse(mid, cy - 2, 21, 10, 0, 0, TAU); ctx.fill(); ink(ctx, INK, 2)
    shape(ctx, [mid - 18 * dir, cy - 2, mid - 25 * dir, cy - 11, mid - 25 * dir, cy + 7], '#e5383b'); ink(ctx, INK, 1.5)
    box(ctx, mid - 8, cy + 7, 16, 6, 2, '#fff6e0'); ink(ctx, INK, 1.5)
  } else { // a delivery drone and its parcel
    for (const side of [-15, 15]) { line(ctx, [mid + side, cy - 4, mid + side, cy - 9], '#d9dee2', 2); line(ctx, [mid + side - 7, cy - 9, mid + side + 7, cy - 9], '#d9dee2', 2) }
    box(ctx, mid - 18, cy - 5, 36, 8, 4, '#5fb3a8')
    eyes(ctx, mid, cy - 1, 5, 2.6)
    box(ctx, mid - 8, cy + 4, 16, 11, 1, '#d7a86b'); line(ctx, [mid, cy + 4, mid, cy + 15], '#8a5a2b', 1.5)
  }
}

// x is the ship's centre, y its top.
function ship(ctx: Ctx, theme: ThemeName, x: number, y: number) {
  const half = SHIP_W / 2
  if (theme === 'anime') { // a lantern firework launcher
    glow(ctx, x, y + 2, 16, '#ffd58a70')
    shape(ctx, [x - 8, y + 4, x + 8, y + 4, x + 13, y + SHIP_H - 5, x - 13, y + SHIP_H - 5], '#f0644b')
    line(ctx, [x - 10, y + 11, x + 10, y + 11], '#ffc4ad', 1.5)
    box(ctx, x - 11, y, 22, 6, 3, '#ffd58a')
    box(ctx, x - half, y + SHIP_H - 6, SHIP_W, 6, 3, '#8a4a4a')
  } else if (theme === 'heroes') { // a rocket
    shape(ctx, [x - 6, y + 10, x - half, y + SHIP_H, x - 6, y + SHIP_H - 4], '#e5383b'); ink(ctx, INK, 2)
    shape(ctx, [x + 6, y + 10, x + half, y + SHIP_H, x + 6, y + SHIP_H - 4], '#e5383b'); ink(ctx, INK, 2)
    ctx.fillStyle = '#fff6e0'
    ctx.beginPath(); ctx.moveTo(x, y - 4); ctx.quadraticCurveTo(x + 13, y + 7, x + 7, y + SHIP_H - 2); ctx.lineTo(x - 7, y + SHIP_H - 2); ctx.quadraticCurveTo(x - 13, y + 7, x, y - 4); ctx.fill(); ink(ctx, INK, 2)
    disc(ctx, x, y + 9, 4, '#2f6bff'); ink(ctx, INK, 1.5)
    shape(ctx, [x - 4, y + SHIP_H - 1, x, y + SHIP_H + 6, x + 4, y + SHIP_H - 1], '#ffd23f')
  } else { // a stapler pointed skyward
    box(ctx, x - 2, y - 3, 4, 8, 1, '#d9dee2')
    box(ctx, x - half, y + SHIP_H - 8, SHIP_W, 8, 3, '#33404b')
    box(ctx, x - half + 3, y + SHIP_H - 11, SHIP_W - 6, 4, 1, '#c3cbd1')
    box(ctx, x - half + 1, y + 3, SHIP_W - 2, 11, [9, 9, 2, 2], '#c0392b')
    line(ctx, [x - 10, y + 6.5, x + 8, y + 6.5], '#ffffff88', 2)
    disc(ctx, x + half - 6, y + 10, 2, '#f6d860')
  }
}

export function draw(ctx: Ctx, game: Game, theme: ThemeName, time: number, reduced: boolean) {
  const p = retroPalette(theme)
  scenery(ctx, `aliens-${theme}`, WIDTH, HEIGHT, layer => background(layer, theme))
  shields(ctx, game, theme)

  const frame = reduced ? 0 : Math.floor(time * 2) % 2
  for (const alien of game.aliens) {
    if (!alien.alive) continue
    const at = alienPosition(game, alien)
    foe(ctx, theme, alien.kind, frame, at.x + ALIEN_W / 2, at.y + ALIEN_H / 2)
  }

  const big = game.boss
  if (big) {
    boss(ctx, theme, big.x, big.y, big.flash > 0 && !reduced ? '#ffffff' : big.hp <= big.max / 2 ? '#b3261e' : null)
    box(ctx, 120, 34, 240, 12, 4, p.panel)
    box(ctx, 122, 36, 236 * big.hp / big.max, 8, 3, p.danger)
    ctx.fillStyle = p.text
    ctx.font = p.font(19)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    const name = CAST[theme].boss
    ctx.fillText(name[0].toUpperCase() + name.slice(1), WIDTH / 2, 28)
  }

  if (game.courier) courier(ctx, theme, game.courier.x, COURIER_Y, game.courier.dir)

  // Your shots are slim streaks; theirs are fat and round, so shape tells them apart.
  for (const s of game.shots) {
    if (theme === 'anime') { glow(ctx, s.x, s.y - 4, 9, '#ffd58a90'); line(ctx, [s.x, s.y - 5, s.x, s.y + 6], '#ffe3a8', 3); disc(ctx, s.x, s.y - 5, 2.6, '#ffffff') }
    else if (theme === 'heroes') { box(ctx, s.x - 2.5, s.y - 7, 5, 14, 2.5, '#ffd23f'); ink(ctx, INK, 1.5) }
    else line(ctx, [s.x - 3.5, s.y + 5, s.x - 3.5, s.y - 5, s.x + 3.5, s.y - 5, s.x + 3.5, s.y + 5], '#f4f7fa', 2)
  }
  for (const b of game.bombs) {
    const zig = reduced ? 1 : Math.floor(b.y / 8) % 2 ? 1 : -1
    if (theme === 'anime') { glow(ctx, b.x, b.y - 3, 12, '#9fb4ff80'); shape(ctx, [b.x - 5, b.y - 3, b.x + zig * 3, b.y - 16, b.x + 5, b.y - 3], '#9fb4ff'); disc(ctx, b.x, b.y - 3, 5.5, '#9fb4ff'); disc(ctx, b.x, b.y - 2, 2.5, '#ffffff') }
    else if (theme === 'heroes') { shape(ctx, [b.x - 3 + zig * 3, b.y - 15, b.x + 3 + zig * 3, b.y - 15, b.x - zig * 2, b.y - 7, b.x + 6, b.y - 4, b.x, b.y + 3, b.x - 6, b.y - 4], '#ff5a4d'); ink(ctx, INK, 1.5) }
    else { shape(ctx, [b.x - 5, b.y - 4, b.x + zig * 2, b.y - 15, b.x + 5, b.y - 4], '#ff7a68'); disc(ctx, b.x, b.y - 3, 5.5, '#ff7a68') }
  }

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const d of game.drops) {
    disc(ctx, d.x, d.y, 12, d.kind === 'shield' ? p.hues[3] : d.kind === 'rapid' ? p.hues[1] : p.hues[0])
    ink(ctx, theme === 'heroes' ? INK : '#ffffff', 2)
    ctx.fillStyle = '#10142a'
    ctx.font = p.font(17)
    ctx.fillText(POWER_MARK[d.kind], d.x, d.y + 1)
  }

  if (game.over !== 'shot') {
    const safe = game.invulnerable > 0
    if (!safe || reduced || Math.floor(time * 8) % 2 === 0) ship(ctx, theme, game.x, SHIP_Y)
    if (safe && reduced) { ctx.strokeStyle = p.text; ctx.lineWidth = 2; ctx.strokeRect(game.x - SHIP_W / 2 - 3, SHIP_Y - 5, SHIP_W + 6, SHIP_H + 8) }
    if (game.guard) {
      ctx.strokeStyle = '#8fe8ff'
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
    const colour = [p.hues[0], p.hues[3], p.hues[1], p.hues[4]][b.hue]
    if (reduced) box(ctx, b.x - 9 * size, b.y - 9 * size, 18 * size, 18 * size, 4, colour)
    else for (let i = 0; i < 10; i++) { // a small firework
      const angle = i * TAU / 10
      const r = (6 + life * 22) * size
      line(ctx, [b.x + Math.cos(angle) * r * .55, b.y + Math.sin(angle) * r * .55, b.x + Math.cos(angle) * r, b.y + Math.sin(angle) * r], colour, 2 * size)
      disc(ctx, b.x + Math.cos(angle) * r, b.y + Math.sin(angle) * r, 2 * size, colour)
    }
    ctx.globalAlpha = 1
  }

  // Active power-ups sit under the ground line.
  const powers = [game.triple > 0 && `Triple ${Math.ceil(game.triple)}s`, game.rapid > 0 && `Rapid ${Math.ceil(game.rapid)}s`, game.guard && 'Shield'].filter(Boolean)
  if (powers.length) {
    ctx.textAlign = 'right'
    ctx.textBaseline = 'middle'
    ctx.font = p.font(17)
    ctx.lineWidth = 4
    ctx.strokeStyle = INK
    ctx.fillStyle = '#ffffff'
    const text = powers.join('   ')
    ctx.strokeText(text, WIDTH - 12, HEIGHT - 14)
    ctx.fillText(text, WIDTH - 12, HEIGHT - 14)
  }

  if (game.banner > 0) {
    box(ctx, 90, 286, 300, 84, theme === 'anime' ? 18 : 5, p.panel)
    ink(ctx, p.accent, 2)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = p.accent
    ctx.font = p.font(34)
    ctx.fillText(`Wave ${game.wave}`, WIDTH / 2, 316)
    ctx.fillStyle = p.text
    ctx.font = p.font(18)
    ctx.fillText(game.boss ? `${CAST[theme].boss[0].toUpperCase()}${CAST[theme].boss.slice(1)} is coming` : `Wave ${game.wave - 1} cleared`, WIDTH / 2, 350)
  }
}
