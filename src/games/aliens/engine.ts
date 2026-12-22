export const WIDTH = 480
export const HEIGHT = 560
export const SHIP_Y = 498 // top of the ship, and the line the formation must not reach
export const SHIP_W = 36
export const SHIP_H = 24
export const ALIEN_W = 36
export const ALIEN_H = 30
export const COLS = 8
export const ROWS = 5
export const CELL_W = 44
export const CELL_H = 36
export const MARGIN = 10
export const DROP = 14
export const DIVE_TIME = 3.4
export const BLOCK = 6
export const SHIELD_Y = 436
export const SHIELD_XS = [54, 198, 342]
export const BOSS_W = 144
export const BOSS_H = 72
export const COURIER_Y = 16
export const COURIER_W = 42
export const COURIER_H = 20
export const EXTRA_LIFE_AT = 5000
export const BANNER_TIME = 2
export const POWER_TIME = 10
export const SHIP_SPEED = 260
const DRAG_SPEED = 620
const SHOT_SPEED = 540

export type Random = () => number
export type Input = { left: boolean; right: boolean; fire: boolean; target: number | null }
export type PowerKind = 'triple' | 'rapid' | 'shield'
export type Shot = { x: number; y: number; vx: number; vy: number }
export type Alien = { col: number; row: number; kind: 0 | 1 | 2; alive: boolean; dive: { t: number; aim: number; bombed: boolean } | null }
export type Boss = { x: number; y: number; dir: 1 | -1; hp: number; max: number; pattern: 'fan' | 'burst'; patternIn: number; fireIn: number; flash: number }
export type Blast = { x: number; y: number; age: number; hue: number; big: boolean }
export type GameEvent = 'shoot' | 'kill' | 'bosshit' | 'bossdown' | 'courier' | 'power' | 'shieldlost' | 'hurt' | 'wave' | 'extra' | 'over'

export type Game = {
  wave: number
  score: number
  lives: number
  over: 'shot' | 'landed' | null
  x: number // ship centre
  invulnerable: number
  cooldown: number
  shots: Shot[]
  bombs: Shot[]
  aliens: Alien[]
  form: { x: number; y: number; dir: 1 | -1 }
  boss: Boss | null
  courier: { x: number; dir: 1 | -1 } | null
  courierIn: number
  drops: { x: number; y: number; kind: PowerKind }[]
  triple: number
  rapid: number
  guard: boolean
  extraGiven: boolean
  banner: number
  bombIn: number
  diveIn: number
  shields: boolean[][][] // shield, row, column
  blasts: Blast[]
  fired: number
  hits: number
}

// Straight cubicle panels; the feet under them are only drawn.
const SHIELD_SHAPE = Array<string>(5).fill('#'.repeat(14))
export const SHIELD_W = SHIELD_SHAPE[0].length * BLOCK
const buildShields = () => SHIELD_XS.map(() => SHIELD_SHAPE.map(row => [...row].map(cell => cell === '#')))

export const isBossWave = (wave: number) => wave % 4 === 0
export const bombCap = (wave: number) => Math.min(6, 2 + Math.ceil(wave / 2))
export const diverCap = (wave: number) => wave < 2 ? 0 : Math.min(3, 1 + Math.floor((wave - 2) / 3))
export const bossBombCap = 10
export const shotCap = (game: Game) => (game.rapid > 0 ? 5 : 3) * (game.triple > 0 ? 3 : 1)
export const rowPoints = (row: number) => (ROWS - row) * 10

export function formationSpeed(wave: number, alive: number, total = COLS * ROWS) {
  const gone = 1 - alive / total
  return Math.min(180, (20 + Math.min(wave - 1, 8) * 3) * (1 + 3.5 * gone * gone))
}

export function slot(game: Game, alien: Alien) {
  return { x: game.form.x + alien.col * CELL_W, y: game.form.y + alien.row * CELL_H }
}

// A dive is an offset from the slot that starts and ends at zero, so the diver always lands back in place.
export function alienPosition(game: Game, alien: Alien) {
  const home = slot(game, alien)
  if (!alien.dive) return home
  const { t, aim } = alien.dive
  const reach = Math.sin(Math.PI * t)
  return {
    x: home.x + (aim - ALIEN_W / 2 - home.x) * reach + Math.sin(Math.PI * 2 * t) * 46,
    y: home.y + (SHIP_Y - home.y - 6) * reach,
  }
}

function formation(): Alien[] {
  return Array.from({ length: COLS * ROWS }, (_, i) => {
    const row = Math.floor(i / COLS)
    return { col: i % COLS, row, kind: row === 0 ? 0 : row < 3 ? 1 : 2, alive: true, dive: null }
  })
}

export function setWave(game: Game, wave: number) {
  game.wave = wave
  game.shots = []
  game.bombs = []
  game.drops = []
  game.courier = null
  game.shields = buildShields()
  game.form = { x: (WIDTH - ((COLS - 1) * CELL_W + ALIEN_W)) / 2, y: 56 + Math.min(wave - 1, 5) * 10, dir: 1 }
  game.aliens = isBossWave(wave) ? [] : formation()
  const hp = 40 + (wave / 4 - 1) * 20
  game.boss = isBossWave(wave) ? { x: (WIDTH - BOSS_W) / 2, y: 58, dir: 1, hp, max: hp, pattern: 'fan', patternIn: 6, fireIn: 1.2, flash: 0 } : null
  game.bombIn = 1.4
  game.diveIn = 3
}

export function newGame(): Game {
  const game: Game = {
    wave: 1, score: 0, lives: 3, over: null, x: WIDTH / 2, invulnerable: 0, cooldown: 0, shots: [], bombs: [], aliens: [],
    form: { x: 0, y: 0, dir: 1 }, boss: null, courier: null, courierIn: 12, drops: [], triple: 0, rapid: 0, guard: false,
    extraGiven: false, banner: 0, bombIn: 0, diveIn: 0, shields: [], blasts: [], fired: 0, hits: 0,
  }
  setWave(game, 1)
  return game
}

type Box = { x: number; y: number; w: number; h: number }
export const shipBox = (game: Game): Box => ({ x: game.x - 14, y: SHIP_Y + 5, w: 28, h: SHIP_H - 7 })

// Tests the whole path of the step, so a fast shot cannot jump over a thin target. Returns how far along it hit.
export function sweep(x: number, y: number, nx: number, ny: number, box: Box): number | null {
  let from = 0
  let to = 1
  for (const [start, delta, low, high] of [[x, nx - x, box.x, box.x + box.w], [y, ny - y, box.y, box.y + box.h]]) {
    if (delta === 0) {
      if (start < low || start > high) return null
      continue
    }
    const a = (low - start) / delta
    const b = (high - start) / delta
    from = Math.max(from, Math.min(a, b))
    to = Math.min(to, Math.max(a, b))
    if (from > to) return null
  }
  return from
}

function shieldHit(game: Game, x: number, y: number, nx: number, ny: number) {
  let best: { at: number; shield: number; row: number; col: number } | null = null
  if (Math.max(y, ny) < SHIELD_Y || Math.min(y, ny) > SHIELD_Y + SHIELD_SHAPE.length * BLOCK) return best
  game.shields.forEach((rows, shield) => rows.forEach((cells, row) => cells.forEach((solid, col) => {
    if (!solid) return
    const at = sweep(x, y, nx, ny, { x: SHIELD_XS[shield] + col * BLOCK - 1, y: SHIELD_Y + row * BLOCK, w: BLOCK + 2, h: BLOCK })
    if (at !== null && (!best || at < best.at)) best = { at, shield, row, col }
  })))
  return best as { at: number; shield: number; row: number; col: number } | null
}

// A hit takes the block and a ragged bite around it.
export function erode(game: Game, shield: number, row: number, col: number, random: Random) {
  const cells = game.shields[shield]
  cells[row][col] = false
  for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (cells[row + dr]?.[col + dc] !== undefined && random() < 0.45) cells[row + dr][col + dc] = false
  }
}

function blast(game: Game, x: number, y: number, hue: number, big = false) {
  game.blasts.push({ x, y, hue, big, age: 0 })
}

function award(game: Game, points: number, events: GameEvent[]) {
  game.score += points
  if (!game.extraGiven && game.score >= EXTRA_LIFE_AT) {
    game.extraGiven = true
    game.lives += 1
    events.push('extra')
  }
}

function drop(game: Game, x: number, y: number, random: Random) {
  if (game.drops.length >= 2) return
  const kind = (['triple', 'rapid', 'shield'] as const)[Math.min(2, Math.floor(random() * 3))]
  game.drops.push({ x, y, kind })
}

export function hitShip(game: Game, events: GameEvent[]) {
  if (game.invulnerable > 0 || game.over) return
  blast(game, game.x, SHIP_Y + 12, 0, true)
  if (game.guard) {
    game.guard = false
    game.invulnerable = 1
    events.push('shieldlost')
    return
  }
  game.lives -= 1
  game.invulnerable = 2
  game.bombs = []
  events.push('hurt')
  if (game.lives <= 0) {
    game.over = 'shot'
    events.push('over')
  }
}

function moveShip(game: Game, input: Input, dt: number) {
  if (input.target !== null) {
    const gap = input.target - game.x
    game.x += Math.sign(gap) * Math.min(Math.abs(gap), DRAG_SPEED * dt)
  }
  game.x += (Number(input.right) - Number(input.left)) * SHIP_SPEED * dt
  game.x = Math.max(SHIP_W / 2 + 4, Math.min(WIDTH - SHIP_W / 2 - 4, game.x))
}

function fire(game: Game, input: Input, events: GameEvent[]) {
  if (!input.fire || game.cooldown > 0) return
  const spread = game.triple > 0 ? [-90, 0, 90] : [0]
  if (game.shots.length + spread.length > shotCap(game)) return
  for (const vx of spread) game.shots.push({ x: game.x, y: SHIP_Y, vx, vy: -SHOT_SPEED })
  game.fired += spread.length
  game.cooldown = game.rapid > 0 ? 0.17 : 0.36
  events.push('shoot')
}

function moveFormation(game: Game, dt: number) {
  const alive = game.aliens.filter(alien => alien.alive)
  if (!alive.length) return
  const form = game.form
  const left = form.x + Math.min(...alive.map(a => a.col)) * CELL_W
  const right = form.x + Math.max(...alive.map(a => a.col)) * CELL_W + ALIEN_W
  const dx = form.dir * formationSpeed(game.wave, alive.length) * dt
  const room = form.dir > 0 ? WIDTH - MARGIN - right : left - MARGIN
  if (Math.abs(dx) < room) form.x += dx
  else {
    form.x += form.dir * Math.max(0, room)
    form.dir = form.dir > 0 ? -1 : 1
    form.y += DROP
  }
}

// Formation aliens push through the dividers, and reaching the ship line ends the run.
function press(game: Game, events: GameEvent[]) {
  for (const alien of game.aliens) {
    if (!alien.alive || alien.dive) continue
    const { x, y } = slot(game, alien)
    if (y + ALIEN_H >= SHIP_Y) {
      game.over = 'landed'
      events.push('over')
      return
    }
    if (y + ALIEN_H < SHIELD_Y) continue
    game.shields.forEach((rows, s) => rows.forEach((cells, r) => cells.forEach((solid, c) => {
      const bx = SHIELD_XS[s] + c * BLOCK
      const by = SHIELD_Y + r * BLOCK
      if (solid && bx + BLOCK > x && bx < x + ALIEN_W && by + BLOCK > y && by < y + ALIEN_H) cells[c] = false
    })))
  }
}

function launch(game: Game, dt: number, random: Random) {
  game.diveIn -= dt
  if (game.diveIn > 0) return
  const idle = game.aliens.filter(a => a.alive && !a.dive)
  const diving = game.aliens.filter(a => a.alive && a.dive).length
  game.diveIn = Math.max(1.6, 4.5 - game.wave * 0.25) * (0.7 + random() * 0.6)
  if (!idle.length || diving >= diverCap(game.wave)) return
  idle[Math.floor(random() * idle.length)].dive = { t: 0, aim: game.x, bombed: false }
}

function addBomb(game: Game, x: number, y: number, vx: number, vy: number) {
  if (game.bombs.length < (game.boss ? bossBombCap : bombCap(game.wave))) game.bombs.push({ x, y, vx, vy })
}
const bombSpeed = (wave: number) => Math.min(260, 160 + wave * 10)

function bomb(game: Game, dt: number, random: Random) {
  game.bombIn -= dt
  if (game.bombIn > 0) return
  game.bombIn = Math.max(0.4, 1.25 - game.wave * 0.09) * (0.6 + random() * 0.8)
  // Only the lowest creature of a column can drop one.
  const lowest = new Map<number, Alien>()
  for (const alien of game.aliens) if (alien.alive && !alien.dive) lowest.set(alien.col, alien)
  const shooters = [...lowest.values()]
  if (!shooters.length) return
  const near = (a: Alien) => Math.abs(slot(game, a).x + ALIEN_W / 2 - game.x)
  const shooter = random() < 0.35 ? shooters.reduce((a, b) => near(b) < near(a) ? b : a) : shooters[Math.floor(random() * shooters.length)]
  const at = slot(game, shooter)
  addBomb(game, at.x + ALIEN_W / 2, at.y + ALIEN_H, 0, bombSpeed(game.wave))
}

function bossAct(game: Game, boss: Boss, dt: number) {
  const angry = boss.hp <= boss.max / 2
  boss.flash = Math.max(0, boss.flash - dt)
  boss.x += boss.dir * (angry ? 95 : 60) * dt
  if (boss.x <= MARGIN || boss.x + BOSS_W >= WIDTH - MARGIN) {
    boss.x = Math.max(MARGIN, Math.min(WIDTH - MARGIN - BOSS_W, boss.x))
    boss.dir = boss.dir > 0 ? -1 : 1
  }
  boss.patternIn -= dt
  if (boss.patternIn <= 0) {
    boss.pattern = boss.pattern === 'fan' ? 'burst' : 'fan'
    boss.patternIn = 6
    boss.fireIn = 0.8
  }
  boss.fireIn -= dt
  if (boss.fireIn > 0) return
  const cx = boss.x + BOSS_W / 2
  const y = boss.y + BOSS_H
  const speed = bombSpeed(game.wave) - 20
  if (boss.pattern === 'fan') {
    // Paper strips spread out, leaving gaps to stand in.
    for (const vx of [-130, -65, 0, 65, 130]) addBomb(game, cx, y, vx, speed)
    boss.fireIn = angry ? 1.25 : 1.7
  } else {
    // Aimed staples from alternating corners.
    const from = Math.floor(boss.patternIn * 3) % 2 ? boss.x + 18 : boss.x + BOSS_W - 18
    const time = (SHIP_Y - y) / speed
    addBomb(game, from, y, (game.x - from) / time, speed)
    boss.fireIn = angry ? 0.32 : 0.45
  }
}

function moveShots(game: Game, dt: number, random: Random, events: GameEvent[]) {
  game.shots = game.shots.filter(shot => {
    const nx = shot.x + shot.vx * dt
    const ny = shot.y + shot.vy * dt
    const found: { at: number; hit: () => void }[] = []
    const test = (box: Box, hit: () => void) => {
      const at = sweep(shot.x, shot.y, nx, ny, box)
      if (at !== null) found.push({ at, hit })
    }
    for (const alien of game.aliens) {
      if (!alien.alive) continue
      const at = alienPosition(game, alien)
      test({ ...at, w: ALIEN_W, h: ALIEN_H }, () => {
        alien.alive = false
        game.hits += 1
        blast(game, at.x + ALIEN_W / 2, at.y + ALIEN_H / 2, alien.kind)
        award(game, rowPoints(alien.row) * (alien.dive ? 2 : 1), events)
        if (random() < 0.07) drop(game, at.x + ALIEN_W / 2, at.y, random)
        events.push('kill')
      })
    }
    const boss = game.boss
    if (boss) test({ x: boss.x + 6, y: boss.y, w: BOSS_W - 12, h: BOSS_H - 6 }, () => {
      boss.hp -= 1
      boss.flash = 0.08
      game.hits += 1
      award(game, 20, events)
      events.push('bosshit')
      if (boss.hp % 14 === 0 && boss.hp > 0) drop(game, shot.x, boss.y + BOSS_H, random)
      if (boss.hp <= 0) {
        for (const dx of [0.2, 0.5, 0.8]) blast(game, boss.x + BOSS_W * dx, boss.y + BOSS_H / 2, 1, true)
        game.boss = null
        game.bombs = []
        award(game, 250 * game.wave, events)
        events.push('bossdown')
      }
    })
    const courier = game.courier
    if (courier) test({ x: courier.x, y: COURIER_Y, w: COURIER_W, h: COURIER_H }, () => {
      game.courier = null
      game.hits += 1
      blast(game, courier.x + COURIER_W / 2, COURIER_Y + COURIER_H / 2, 3, true)
      award(game, 150 + Math.floor(random() * 4) * 50, events)
      drop(game, courier.x + COURIER_W / 2, COURIER_Y + COURIER_H, random)
      events.push('courier')
    })
    const first = found.sort((a, b) => a.at - b.at)[0]
    const wall = shieldHit(game, shot.x, shot.y, nx, ny)
    if (wall && (!first || wall.at < first.at)) {
      erode(game, wall.shield, wall.row, wall.col, random)
      return false
    }
    if (first) { first.hit(); return false }
    shot.x = nx
    shot.y = ny
    return ny > 0 && nx > 0 && nx < WIDTH
  })
}

function moveBombs(game: Game, dt: number, random: Random, events: GameEvent[]) {
  const ship = shipBox(game)
  let struck = false
  game.bombs = game.bombs.filter(b => {
    const nx = b.x + b.vx * dt
    const ny = b.y + b.vy * dt
    const wall = shieldHit(game, b.x, b.y, nx, ny)
    const onShip = sweep(b.x, b.y, nx, ny, ship)
    if (wall && (onShip === null || wall.at < onShip)) {
      erode(game, wall.shield, wall.row, wall.col, random)
      return false
    }
    if (onShip !== null) { struck = true; return false }
    b.x = nx
    b.y = ny
    return ny < HEIGHT && nx > -10 && nx < WIDTH + 10
  })
  if (struck) hitShip(game, events)
}

export function step(game: Game, input: Input, dt: number, random: Random): GameEvent[] {
  const events: GameEvent[] = []
  if (game.over) return events
  game.blasts = game.blasts.filter(b => (b.age += dt) < 0.45)
  game.invulnerable = Math.max(0, game.invulnerable - dt)
  moveShip(game, input, dt)
  if (game.banner > 0) {
    game.banner = Math.max(0, game.banner - dt)
    return events
  }
  game.cooldown = Math.max(0, game.cooldown - dt)
  game.triple = Math.max(0, game.triple - dt)
  game.rapid = Math.max(0, game.rapid - dt)
  fire(game, input, events)

  moveFormation(game, dt)
  press(game, events)
  if (game.over) return events
  if (game.boss) bossAct(game, game.boss, dt)
  else {
    launch(game, dt, random)
    bomb(game, dt, random)
    for (const alien of game.aliens) {
      const dive = alien.alive ? alien.dive : null
      if (!dive) continue
      dive.t += dt / DIVE_TIME
      if (dive.t >= 1) { alien.dive = null; continue }
      const at = alienPosition(game, alien)
      if (!dive.bombed && dive.t > 0.25) {
        dive.bombed = true
        addBomb(game, at.x + ALIEN_W / 2, at.y + ALIEN_H, 0, bombSpeed(game.wave))
      }
      const ship = shipBox(game)
      if (game.invulnerable === 0 && at.x + ALIEN_W - 6 > ship.x && at.x + 6 < ship.x + ship.w && at.y + ALIEN_H - 5 > ship.y && at.y < ship.y + ship.h) {
        alien.alive = false
        blast(game, at.x + ALIEN_W / 2, at.y + ALIEN_H / 2, alien.kind)
        hitShip(game, events)
        if (game.over) return events
      }
    }
  }

  if (game.courier) {
    game.courier.x += game.courier.dir * 95 * dt
    if (game.courier.x < -COURIER_W || game.courier.x > WIDTH) game.courier = null
  } else if (!game.boss && (game.courierIn -= dt) <= 0) {
    const dir = random() < 0.5 ? 1 : -1
    game.courier = { x: dir > 0 ? -COURIER_W : WIDTH, dir }
    game.courierIn = 14 + random() * 10
  }

  moveShots(game, dt, random, events)
  moveBombs(game, dt, random, events)
  if (game.over) return events

  game.drops = game.drops.filter(d => {
    d.y += 110 * dt
    if (Math.abs(d.x - game.x) < SHIP_W / 2 + 10 && d.y + 10 > SHIP_Y && d.y - 10 < SHIP_Y + SHIP_H) {
      if (d.kind === 'shield') game.guard = true
      else game[d.kind] = POWER_TIME
      events.push('power')
      return false
    }
    return d.y < HEIGHT
  })

  if (!game.boss && !game.aliens.some(a => a.alive)) {
    award(game, 100 * game.wave + 50 * game.lives, events)
    setWave(game, game.wave + 1)
    game.banner = BANNER_TIME
    events.push('wave')
  }
  return events
}

export const accuracy = (game: Game) => game.fired ? Math.round(100 * game.hits / game.fired) : 0
