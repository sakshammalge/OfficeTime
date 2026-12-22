import { describe, expect, it } from 'vitest'
import { botSteer } from './bot'
import {
  BONUS_TIME, createGame, DIRECTIONS, distance, exits, EXTRA_LIFE, flusterTime, key, position, step, STEPS, steer, villainPosition,
  type MazeEvent, type MazeGame, type Random,
} from './engine'
import { BONUS_SPOT, COLS, isOpen, LAYOUTS, LIFT_DOOR, LIFT_EXIT, LIFT_FLOOR, ROWS, START, tileAt, wrapX } from './mazes'

const DT = 1 / 120
function seeded(seed: number): Random {
  return () => {
    let t = seed += 0x6d2b79f5
    t = Math.imul(t ^ t >>> 15, t | 1)
    t ^= t + Math.imul(t ^ t >>> 7, t | 61)
    return ((t ^ t >>> 14) >>> 0) / 4294967296
  }
}
function run(game: MazeGame, seconds: number, random = seeded(1)) {
  const events: MazeEvent[] = []
  for (let i = 0; i < Math.round(seconds / DT); i++) events.push(...step(game, DT, random))
  return events
}
// A game in play with every villain held in the lift unless a test lets one out.
function quiet() {
  const game = createGame()
  game.mode = 'play'
  for (const v of game.villains) v.wait = 1e9
  return game
}
function place(game: MazeGame, i: number, tx: number, ty: number) {
  return Object.assign(game.villains[i], { mode: 'out', tx, ty, p: 0, dir: null, wait: 0 })
}

describe.each(LAYOUTS.map((rows, i) => [i + 1, rows, i] as const))('layout %i', (_, rows, layout) => {
  const open = rows.flatMap((row, y) => [...row].map((__, x) => ({ x, y }))).filter(c => isOpen(layout, c.x, c.y))

  it('is 17 by 19, enclosed and mirrored, with side tunnels that line up', () => {
    expect(rows).toHaveLength(ROWS)
    for (const row of rows) {
      expect(row).toHaveLength(COLS)
      expect([...row].reverse().join('')).toBe(row)
    }
    expect(rows[0] + rows[ROWS - 1]).toBe('#'.repeat(COLS * 2))
    const tunnels = rows.map((_row, y) => y).filter(y => isOpen(layout, 0, y))
    expect(tunnels.length).toBeGreaterThan(0)
    for (const y of tunnels) expect(isOpen(layout, COLS - 1, y)).toBe(true)
  })

  it('is one connected space with no dead ends or wide open squares', () => {
    const seen = new Set([key(START.x, START.y)])
    const queue = [{ x: START.x, y: START.y }]
    for (let i = 0; i < queue.length; i++) for (const dir of exits(layout, queue[i].x, queue[i].y)) {
      const next = { x: wrapX(queue[i].x + STEPS[dir][0]), y: queue[i].y + STEPS[dir][1] }
      if (!seen.has(key(next.x, next.y))) { seen.add(key(next.x, next.y)); queue.push(next) }
    }
    expect(seen.size).toBe(open.length)
    for (const c of open) {
      expect(exits(layout, c.x, c.y).length, `${c.x},${c.y}`).toBeGreaterThan(1)
      expect([[0, 0], [1, 0], [0, 1], [1, 1]].every(([dx, dy]) => isOpen(layout, c.x + dx, c.y + dy) && c.x + dx < COLS), `${c.x},${c.y}`).toBe(false)
    }
  })

  it('has a lift with a way out, four power items and plenty of crumbs', () => {
    expect(tileAt(layout, LIFT_DOOR.x, LIFT_DOOR.y)).toBe('=')
    for (const x of [7, 8, 9]) expect(tileAt(layout, x, LIFT_FLOOR)).toBe('L')
    for (let y = LIFT_EXIT.y; y < LIFT_DOOR.y; y++) expect(isOpen(layout, LIFT_EXIT.x, y)).toBe(true)
    expect(isOpen(layout, BONUS_SPOT.x, BONUS_SPOT.y)).toBe(true)
    const game = createGame(layout + 1)
    expect(game.powers.size).toBe(4)
    expect(game.crumbs.size).toBeGreaterThan(120)
    expect(game.crumbs.has(key(START.x, START.y))).toBe(false)
  })
})

describe('movement', () => {
  it('takes a turn pressed early at the next opening', () => {
    const game = quiet()
    steer(game, 'left')
    run(game, 0.1)
    steer(game, 'up') // nothing above until column 6
    run(game, 0.1)
    expect(game.hero.dir).toBe('left')
    run(game, 0.4)
    expect(game.hero.dir).toBe('up')
    expect(game.hero.tx).toBe(6)
  })

  it('reverses between tiles and forgives a slightly late corner without a jump', () => {
    const game = quiet()
    steer(game, 'left')
    run(game, 0.11)
    const x = position(game.hero).x
    steer(game, 'right')
    expect(position(game.hero).x).toBeCloseTo(x)
    expect(game.hero.dir).toBe('right')

    Object.assign(game.hero, { tx: 4, ty: 13, p: 0.2, dir: 'left', want: 'left' })
    steer(game, 'up')
    expect(game.hero.dir).toBe('up')
    expect(position(game.hero).x).toBe(4)
    expect(position(game.hero).x + game.hero.slideX).toBeCloseTo(3.8)
    run(game, 0.5)
    expect(Math.abs(game.hero.slideX)).toBeLessThan(0.01)
  })

  it('wraps through a side tunnel', () => {
    const game = quiet()
    Object.assign(game.hero, { tx: 1, ty: 9 })
    steer(game, 'left')
    run(game, 0.4)
    expect(game.hero.tx).toBeGreaterThan(13)
    expect(game.hero.dir).toBe('left')
  })

  it('stops at a wall and never enters the lift', () => {
    const game = quiet()
    Object.assign(game.hero, { tx: LIFT_EXIT.x, ty: LIFT_EXIT.y })
    steer(game, 'down')
    run(game, 0.5)
    expect([game.hero.tx, game.hero.ty, game.hero.dir]).toEqual([8, 7, null])
  })
})

describe('villains', () => {
  it('all leave the lift in turn and stay on open floor through long random play', () => {
    for (const level of [1, 2, 3]) {
      const random = seeded(level)
      const game = createGame(level)
      const left = new Set<number>()
      let outOfBounds = 0
      for (let i = 0; i < 120 * 120; i++) {
        if (i % 40 === 0) steer(game, DIRECTIONS[Math.floor(random() * 4)])
        game.lives = 3
        if (i % 1800 === 900) for (const v of game.villains) if (v.mode === 'out') { v.flustered = true; game.fluster = 3 }
        step(game, DT, random)
        game.villains.forEach((v, n) => {
          if (v.mode !== 'out' && v.mode !== 'back') return
          left.add(n)
          const { x, y } = villainPosition(v)
          if (!isOpen(game.layout, Math.floor(x), Math.floor(y)) || !isOpen(game.layout, Math.ceil(x), Math.ceil(y))) outOfBounds++
        })
      }
      expect(outOfBounds).toBe(0)
      expect(left.size).toBe(4)
    }
  })

  it('come out one at a time', () => {
    const game = createGame()
    game.mode = 'play'
    // Parked inside the lift, the hero cannot be caught while the others are released.
    Object.assign(game.hero, { tx: 8, ty: LIFT_FLOOR })
    // Looked at 2, 6, 11 and 16 seconds in.
    const counts = [2, 4, 5, 5].map(seconds => {
      run(game, seconds)
      return game.villains.filter(v => v.mode !== 'home').length
    })
    expect(counts).toEqual([1, 2, 3, 4])
  })

  it('turns round when the chase changes between roaming and hunting', () => {
    const game = quiet()
    const v = place(game, 0, 3, 1)
    Object.assign(v, { dir: 'right' })
    game.phaseTime = 7
    step(game, DT, () => 0.99)
    expect(game.phase).toBe(1)
    expect(v.dir).toBe('left')
  })
})

describe('scoring and lives', () => {
  it('pays 200, 400, 800 and 1600 for flustered villains and sends them home', () => {
    const game = quiet()
    Object.assign(game.hero, { tx: 1, ty: 2 })
    steer(game, 'up') // the power item sits at 1,1
    expect(run(game, 0.3)).toContain('power')
    expect(game.fluster).toBeGreaterThan(flusterTime(1) - 1)
    const before = game.score
    const paid: number[] = []
    for (let i = 0; i < 4; i++) {
      const last = game.score
      Object.assign(place(game, i, game.hero.tx, game.hero.ty), { flustered: true })
      expect(step(game, DT, () => 0.99)).toContain('bump')
      paid.push(game.score - last)
      expect(game.villains[i].mode).toBe('back')
    }
    expect(paid).toEqual([200, 400, 800, 1600])
    expect([game.score - before, game.bumped, game.mode]).toEqual([3000, 4, 'play'])
    for (const v of game.villains) v.wait = 1e9
    const arrived = new Set<number>()
    for (let i = 0; i < 6 * 120; i++) {
      step(game, DT, () => 0.99)
      game.villains.forEach((v, n) => { if (v.mode === 'home') arrived.add(n) })
    }
    expect(arrived.size).toBe(4)
  })

  it('loses a life, resets positions and keeps the crumbs, then ends the run', () => {
    const game = quiet()
    steer(game, 'left')
    run(game, 0.6)
    const left = game.crumbs.size
    place(game, 0, game.hero.tx, game.hero.ty)
    expect(run(game, DT)).toContain('hurt')
    run(game, 1.6)
    expect([game.lives, game.mode, game.hero.tx, game.hero.ty, game.crumbs.size]).toEqual([2, 'getset', START.x, START.y, left])
    expect(game.villains.every(v => v.mode === 'home')).toBe(true)
    game.lives = 1
    game.mode = 'dying'
    game.timer = DT
    expect(run(game, 0.1)).toEqual(['over'])
    expect(game.mode).toBe('over')
  })

  it('clears the maze into the next layout, faster, with a shorter fluster', () => {
    const game = quiet()
    game.powers.clear()
    game.crumbs = new Set([key(7, 13)])
    steer(game, 'left')
    expect(run(game, 0.3)).toContain('level')
    expect(game.mode).toBe('clear')
    run(game, 2.3)
    expect([game.level, game.layout, game.mode, game.crumbs.size > 120]).toEqual([2, 1, 'getset', true])
    expect(flusterTime(2)).toBeLessThan(flusterTime(1))
    expect(flusterTime(30)).toBe(2.5)
  })

  it('gives one extra life and shows the bonus item twice', () => {
    const game = quiet()
    game.score = EXTRA_LIFE - 10
    steer(game, 'left')
    expect(run(game, 0.3)).toContain('extra')
    game.score = EXTRA_LIFE * 3
    run(game, 0.2)
    expect(game.lives).toBe(4)

    let shown = 0
    for (const eaten of [0.3, 0.65, 0.9]) {
      game.bonus = 0
      game.eaten = Math.ceil(game.total * eaten)
      game.crumbs.add(key(game.hero.tx - 1, game.hero.ty))
      Object.assign(game.hero, { p: 0.99, dir: 'left', want: 'left' })
      step(game, DT, () => 0.5)
      if (game.bonus > BONUS_TIME - 1) shown++
    }
    expect(shown).toBe(2)
    game.bonus = 5
    Object.assign(game.hero, { tx: BONUS_SPOT.x, ty: BONUS_SPOT.y, p: 0, dir: null, want: null })
    expect(step(game, DT, () => 0.5)).toContain('bonus')
    expect(game.bonus).toBe(0)
  })

  it('measures gaps through the tunnels', () => {
    expect(distance({ x: 0, y: 9 }, { x: 16, y: 9 })).toBe(1)
  })
})

it('lets a simple bot clear level 1 often enough to call it fair', () => {
  const runs = 40
  let cleared = 0
  let lost = 0
  for (let seed = 1; seed <= runs; seed++) {
    const random = seeded(seed * 977)
    const game = createGame()
    for (let i = 0; i < 240 * 120 && game.mode !== 'clear' && game.mode !== 'over'; i++) {
      if (i % 4 === 0 && game.mode !== 'dying') botSteer(game)
      step(game, DT, random)
    }
    if (game.mode === 'clear') cleared++
    lost += 3 - game.lives
  }
  console.log(`bot cleared level 1 in ${cleared}/${runs} runs, ${(lost / runs).toFixed(2)} lives lost on average`)
  expect(cleared / runs).toBeGreaterThan(0.5)
})
