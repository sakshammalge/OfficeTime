import { describe, expect, it } from 'vitest'
import {
  ALIEN_H, ALIEN_W, BANNER_TIME, BOSS_H, BOSS_W, COLS, DROP, EXTRA_LIFE_AT, MARGIN, CELL_W, ROWS, SHIELD_XS, SHIELD_Y, SHIP_Y, WIDTH,
  alienPosition, bombCap, bossBombCap, diverCap, erode, formationSpeed, hitShip, newGame, setWave, shotCap, slot, step, sweep,
} from './engine'
import type { Game, GameEvent, Input } from './engine'

const STILL: Input = { left: false, right: false, fire: false, target: null }
const FIRE: Input = { ...STILL, fire: true }
const none = () => 0.99
const DT = 1 / 120

// A wave with nothing random going on, so each test sees only what it sets up.
function quiet(wave = 1) {
  const game = newGame()
  setWave(game, wave)
  game.bombIn = game.diveIn = game.courierIn = 1e9
  return game
}
function run(game: Game, seconds: number, input = STILL, random = none) {
  const events: GameEvent[] = []
  for (let i = 0; i < Math.round(seconds / DT); i++) events.push(...step(game, input, DT, random))
  return events
}
const only = (game: Game, ...indexes: number[]) => game.aliens.forEach((a, i) => { a.alive = indexes.includes(i) })
const bare = (game: Game) => { game.shields = [] }

describe('formation', () => {
  it('turns around at the edge and drops one row', () => {
    const game = quiet()
    const y = game.form.y
    game.form.x = WIDTH - MARGIN - ((COLS - 1) * CELL_W + ALIEN_W) - 0.01
    step(game, STILL, DT, none)
    expect([game.form.dir, game.form.y]).toEqual([-1, y + DROP])
    game.form.x = MARGIN + 0.01
    step(game, STILL, DT, none)
    expect([game.form.dir, game.form.y]).toEqual([1, y + DROP * 2])
  })

  it('speeds up as it thins out and with each wave', () => {
    const total = COLS * ROWS
    expect(formationSpeed(1, total)).toBe(20)
    expect(formationSpeed(1, total / 2)).toBeGreaterThan(formationSpeed(1, total))
    expect(formationSpeed(1, 1)).toBeGreaterThan(80)
    expect(formationSpeed(5, total)).toBeGreaterThan(formationSpeed(1, total))
    expect(formationSpeed(40, 1)).toBeLessThanOrEqual(180)
  })

  it('ends the run when it reaches the ship line', () => {
    const game = quiet()
    game.form.y = SHIP_Y - ALIEN_H - (ROWS - 1) * 36 + 1
    expect(step(game, STILL, DT, none)).toContain('over')
    expect(game.over).toBe('landed')
    expect(step(game, FIRE, DT, none)).toEqual([])
  })
})

describe('shots and shields', () => {
  it('cannot tunnel through a target however long the step is', () => {
    expect(sweep(50, 500, 50, -500, { x: 40, y: 200, w: 20, h: 1 })).toBeCloseTo(0.299)
    expect(sweep(10, 500, 10, -500, { x: 40, y: 200, w: 20, h: 1 })).toBeNull()
    const game = quiet()
    bare(game)
    game.shots = [{ x: game.form.x + 30, y: SHIP_Y, vx: 0, vy: -540 }]
    step(game, STILL, 1, none)
    // The bottom creature of the column takes it, not one further up.
    expect(game.aliens.filter(a => !a.alive).map(a => [a.col, a.row])).toEqual([[0, ROWS - 1]])
    expect(game.score).toBe(10)
    expect(game.shots).toEqual([])
  })

  it('pays more for higher rows', () => {
    const game = quiet()
    bare(game)
    only(game, 0, COLS)
    game.shots = [{ x: game.form.x + 18, y: game.form.y + ALIEN_H + 1, vx: 0, vy: -540 }]
    step(game, STILL, DT, none)
    expect(game.score).toBe(50)
  })

  it('erodes a divider where it is hit, from either side', () => {
    const game = quiet()
    const solid = () => game.shields[0].flat().filter(Boolean).length
    const x = SHIELD_XS[0] + 15
    const before = solid()
    game.bombs = [{ x, y: SHIELD_Y - 5, vx: 0, vy: 200 }]
    run(game, 0.3)
    expect(game.shields[0][0][2]).toBe(false)
    expect(solid()).toBeLessThan(before)
    expect(game.bombs).toEqual([])
    const after = solid()
    game.shots = [{ x, y: SHIP_Y, vx: 0, vy: -540 }]
    run(game, 0.3)
    expect(solid()).toBeLessThan(after)
    expect(game.shots).toEqual([])
    erode(game, 1, 2, 5, () => 0)
    expect([game.shields[1][2][5], game.shields[1][2][4], game.shields[1][3][5]]).toEqual([false, false, false])
  })

  it('caps shots in the air, and triple and rapid raise the cap', () => {
    const game = quiet()
    bare(game)
    only(game)
    game.aliens[0].alive = true
    game.x = 400
    let most = 0
    for (let i = 0; i < 600; i++) {
      game.form.x = MARGIN // parked well away from the line of fire
      step(game, FIRE, DT, none)
      most = Math.max(most, game.shots.length)
    }
    expect(most).toBeLessThanOrEqual(3)
    game.triple = 10
    expect(shotCap(game)).toBe(9)
    game.shots = []
    game.cooldown = 0
    step(game, FIRE, DT, none)
    expect(game.shots.map(s => Math.sign(s.vx))).toEqual([-1, 0, 1])
  })

  it('caps enemy shots by wave', () => {
    for (const wave of [1, 3, 9]) {
      const game = quiet(wave)
      bare(game)
      game.invulnerable = 1e9
      let most = 0
      for (let i = 0; i < 1200; i++) {
        game.bombIn = 0
        step(game, STILL, DT, Math.random)
        game.form.y = 60
        most = Math.max(most, game.bombs.length)
      }
      expect(most).toBe(bombCap(wave))
    }
    expect(bombCap(1)).toBeLessThan(bombCap(9))
  })
})

describe('divers and the boss', () => {
  it('starts diving in wave 2 and returns to its slot', () => {
    expect([diverCap(1), diverCap(2), diverCap(20)]).toEqual([0, 1, 3])
    const game = quiet(2)
    game.invulnerable = 1e9
    game.diveIn = 0
    step(game, STILL, DT, () => 0.5)
    const diver = game.aliens.find(a => a.dive)!
    game.diveIn = 1e9
    run(game, 1.7)
    expect(alienPosition(game, diver).y - slot(game, diver).y).toBeGreaterThan(150)
    run(game, 1.69)
    const gap = alienPosition(game, diver)
    expect(Math.abs(gap.x - slot(game, diver).x)).toBeLessThan(6)
    expect(Math.abs(gap.y - slot(game, diver).y)).toBeLessThan(6)
    run(game, 0.05)
    expect(diver.dive).toBeNull()
    expect(diver.alive).toBe(true)
  })

  it('brings a boss every fourth wave that alternates attacks and can be beaten', () => {
    expect([3, 4, 8].map(w => !!quiet(w).boss)).toEqual([false, true, true])
    expect(quiet(8).boss!.max).toBeGreaterThan(quiet(4).boss!.max)
    const game = quiet(4)
    bare(game)
    game.invulnerable = 1e9
    const boss = game.boss!
    const patterns = new Set<string>()
    let most = 0
    for (let i = 0; i < 1800; i++) {
      step(game, STILL, DT, none)
      patterns.add(boss.pattern)
      most = Math.max(most, game.bombs.length)
    }
    expect([...patterns].sort()).toEqual(['burst', 'fan'])
    expect(most).toBeGreaterThan(3)
    expect(most).toBeLessThanOrEqual(bossBombCap)
    const shoot = () => { game.shots = [{ x: boss.x + BOSS_W / 2, y: boss.y + BOSS_H, vx: 0, vy: -540 }]; return run(game, 0.1) }
    shoot()
    expect(boss.hp).toBe(boss.max - 1)
    boss.hp = 1
    const events = shoot()
    expect(events).toEqual(expect.arrayContaining(['bossdown', 'wave']))
    expect([game.boss, game.wave]).toEqual([null, 5])
    expect(game.banner).toBeGreaterThan(BANNER_TIME - 0.2)
  })
})

describe('lives, power-ups and waves', () => {
  const catchDrop = (game: Game, kind: 'triple' | 'rapid' | 'shield') => {
    game.drops = [{ x: game.x, y: SHIP_Y, kind }]
    return step(game, STILL, DT, none)
  }

  it('collects timed and single-use power-ups', () => {
    const game = quiet()
    expect(catchDrop(game, 'rapid')).toContain('power')
    catchDrop(game, 'triple')
    expect(shotCap(game)).toBe(15)
    run(game, 10.1)
    expect([game.rapid, game.triple, shotCap(game)]).toEqual([0, 0, 3])
    catchDrop(game, 'shield')
    const events: GameEvent[] = []
    hitShip(game, events)
    expect([events, game.lives, game.guard]).toEqual([['shieldlost'], 3, false])
  })

  it('gives a moment of safety after a hit and ends on the last life', () => {
    const game = quiet()
    bare(game)
    const bomb = () => { game.bombs = [{ x: game.x, y: SHIP_Y, vx: 0, vy: 200 }]; return run(game, 0.2) }
    expect(bomb()).toContain('hurt')
    expect(bomb()).not.toContain('hurt')
    expect(game.lives).toBe(2)
    run(game, 2)
    bomb()
    run(game, 2)
    expect(bomb()).toContain('over')
    expect([game.lives, game.over]).toEqual([0, 'shot'])
  })

  it('grants the extra life once', () => {
    const game = quiet()
    bare(game)
    game.score = EXTRA_LIFE_AT - 10
    const shoot = () => { game.shots = [{ x: game.form.x + 18, y: SHIP_Y, vx: 0, vy: -540 }]; return run(game, 0.8) }
    expect(shoot()).toContain('extra')
    game.score = EXTRA_LIFE_AT - 10
    expect(shoot()).not.toContain('extra')
    expect(game.lives).toBe(4)
  })

  it('pays a wave bonus and holds fire during the banner', () => {
    const game = quiet()
    only(game)
    expect(step(game, STILL, DT, none)).toEqual(['wave'])
    expect([game.wave, game.score]).toEqual([2, 100 + 150])
    bare(game)
    run(game, BANNER_TIME - 0.1, FIRE)
    expect(game.shots).toEqual([])
    run(game, 0.2, FIRE)
    expect(game.shots.length).toBe(1)
  })
})

function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function think(game: Game): Input {
  const danger = (x: number) => game.bombs.reduce((worst, b) => {
    const time = (SHIP_Y + 8 - b.y) / b.vy
    if (time < -0.1 || time > 0.7) return worst
    return Math.abs(b.x + b.vx * time - x) < 26 ? Math.max(worst, 1 - time) : worst
  }, 0) + game.aliens.reduce((sum, a) => {
    if (!a.alive || !a.dive) return sum
    const at = alienPosition(game, a)
    return at.y > SHIP_Y - 110 && Math.abs(at.x + ALIEN_W / 2 - x) < 44 ? sum + 2 : sum
  }, 0)
  let want = game.boss ? game.boss.x + BOSS_W / 2 : game.x
  const targets = game.aliens.filter(a => a.alive).map(a => alienPosition(game, a))
  if (targets.length) {
    const low = targets.reduce((a, b) => b.y - Math.abs(b.x - game.x) / 8 > a.y - Math.abs(a.x - game.x) / 8 ? b : a)
    want = low.x + ALIEN_W / 2 + game.form.dir * 14
  }
  if (game.drops.length) want = game.drops[0].x
  let best = game.x
  let cost = Infinity
  for (let x = 24; x <= WIDTH - 24; x += 8) {
    let path = danger(x)
    // Crossing under a falling bomb on the way counts too.
    for (let p = Math.min(x, game.x); p < Math.max(x, game.x); p += 20) path += danger(p) * 0.4
    const total = path * 10000 + Math.abs(x - want) + Math.abs(x - game.x) * 0.2
    if (total < cost) { cost = total; best = x }
  }
  return { left: false, right: false, fire: true, target: best }
}

function play(seed: number, seconds: number, idle = false) {
  const game = newGame()
  const random = seeded(seed)
  const cleared: number[] = []
  let time = 0
  // The bot steers at keyboard speed and reacts ten times a second, about what a person can do.
  let input: Input = { left: false, right: false, fire: false, target: null }
  for (let i = 0; i < seconds * 120 && !game.over; i++) {
    if (!idle && i % 12 === 0) input = think(game)
    const target = input.target
    const keyed = target === null ? input : { ...input, target: null, left: target < game.x - 3, right: target > game.x + 3 }
    if (step(game, keyed, 1 / 120, random).includes('wave')) cleared.push(Math.round(time))
    time = (i + 1) / 120
  }
  return { wave: game.wave, score: game.score, lives: game.lives, over: game.over, time: Math.round(time), cleared }
}

describe('balance', () => {
  it('lets a decent player get past wave 4 and ends an idle run in reasonable time', () => {
    const seeds = [1, 2, 3, 4, 5, 6]
    const bots = seeds.map(seed => play(seed, 420))
    const idle = seeds.map(seed => play(seed, 420, true))
    console.info('bot', JSON.stringify(bots), '\nidle', JSON.stringify(idle))
    expect(bots.filter(r => r.wave > 4).length).toBeGreaterThanOrEqual(5)
    expect(bots.every(r => r.over)).toBe(true)
    for (const r of idle) {
      expect(r.over).not.toBeNull()
      expect(r.time).toBeGreaterThan(20)
      expect(r.time).toBeLessThan(150)
    }
  })
})
