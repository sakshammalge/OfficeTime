import { describe, expect, it } from 'vitest'
import { ballSpeed, BRICK_H, BRICK_W, breakable, buildBricks, createGame, DURATION, HEIGHT, launch, LEFT, MAX_BALLS, MAX_BOUNCE, MAX_SPEED, PADDLE_W, PADDLE_Y, RADIUS, STALL_SECONDS, step, TOP, touches, WIDE_W, WIDTH } from './engine'
import type { Brick, Game, GameEvent, Input, Power } from './engine'
import { COLUMNS, HUES, levels } from './levels'

const DT = 1 / 120
const idle: Input = { left: false, right: false, pointer: null }
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const never = () => .99 // no drops
const angleOf = (ball: { dx: number; dy: number }) => Math.atan2(ball.dx, Math.abs(ball.dy))
const brick = (x: number, y: number, kind: Brick['kind'] = 'normal'): Brick =>
  ({ x, y, kind, hue: 0, hp: kind === 'steel' ? Infinity : kind === 'tough' ? 2 : 1 })
const spare = () => brick(0, 0, 'normal')
// A game with one ball in flight and only the given bricks, plus a spare so the level does not end.
function flying(x: number, y: number, dx: number, dy: number, bricks: Brick[] = []) {
  const game = createGame()
  game.bricks = [...bricks, spare()]
  game.balls = [{ x, y, dx, dy, stuck: null }]
  return game
}
function run(game: Game, seconds: number, random = never, input = idle) {
  const events: GameEvent[] = []
  for (let t = 0; t < seconds - 1e-9; t += DT) events.push(...step(game, DT, input, random))
  return events
}

describe('collision', () => {
  it('never puts a ball inside a brick, wall or paddle at top speed, even with long frames', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const random = seeded(seed)
      const game = createGame(1 + seed % levels.length + levels.length * 4)
      game.hits = 1000
      expect(ballSpeed(game)).toBe(MAX_SPEED)
      launch(game, random)
      const dt = seed % 2 ? DT : .05
      for (let i = 0; i < 600 && !game.over; i++) {
        const low = game.balls.reduce((a, b) => b.y > a.y ? b : a, game.balls[0])
        step(game, dt, { ...idle, pointer: low.x + Math.sin(i / 7) * 30 }, random)
        launch(game, random)
        for (const ball of game.balls) {
          expect(ball.x).toBeGreaterThanOrEqual(RADIUS)
          expect(ball.x).toBeLessThanOrEqual(WIDTH - RADIUS)
          expect(ball.y).toBeGreaterThanOrEqual(RADIUS)
          expect(game.bricks.some(b => touches(ball, b))).toBe(false)
          expect(Math.abs(angleOf(ball))).toBeLessThanOrEqual(MAX_BOUNCE + 1e-9)
        }
      }
      // The paddle tracked every ball, so none got through it.
      expect(game.lives).toBeGreaterThanOrEqual(3)
    }
  })

  it('bounces off the near face of a brick even in one huge step', () => {
    const game = flying(100, 400, 0, -1, [brick(81, 200, 'steel')])
    step(game, .8, idle, never)
    expect(game.balls[0].dy).toBe(1)
    expect(game.balls[0].y).toBeGreaterThan(200 + BRICK_H)
  })
})

describe('paddle', () => {
  it('sends the ball further sideways nearer the ends, at most 60 degrees', () => {
    const angles = [-47, -20, 0, 20, 47].map(offset => {
      const game = flying(240 + offset, PADDLE_Y - 20, 0, 1)
      run(game, .1)
      expect(game.balls[0].dy).toBeLessThan(0)
      return angleOf(game.balls[0])
    })
    expect(angles).toEqual([...angles].sort((a, b) => a - b))
    expect(angles[0]).toBeCloseTo(-MAX_BOUNCE)
    expect(angles[2]).toBeCloseTo(0)
    expect(angles[4]).toBeCloseTo(MAX_BOUNCE)
  })

  it('moves smoothly with held keys, follows a pointer and stays on the board', () => {
    const game = createGame()
    step(game, DT, { ...idle, left: true }, never)
    const first = WIDTH / 2 - game.paddle.x
    step(game, DT, { ...idle, left: true }, never)
    expect(WIDTH / 2 - game.paddle.x - first).toBeGreaterThan(first)
    run(game, 2, never, { ...idle, left: true })
    expect(game.paddle.x).toBe(PADDLE_W / 2)
    expect(game.balls[0].x).toBe(PADDLE_W / 2)
    step(game, DT, { ...idle, pointer: 9999 }, never)
    expect(game.paddle.x).toBe(WIDTH - PADDLE_W / 2)
  })

  it('serves off to one side', () => {
    const game = createGame()
    expect(launch(game, () => .5)).toHaveLength(1)
    expect(Math.abs(angleOf(game.balls[0]))).toBeGreaterThan(.1)
    expect(launch(game, () => .5)).toEqual([])
  })
})

describe('bricks and scoring', () => {
  const below = (kind: Brick['kind']) => flying(100, 240, 0, -1, [brick(81, 200, kind)])

  it('breaks a normal brick at once, a tough one on the second hit and steel never', () => {
    const normal = below('normal')
    run(normal, .1)
    expect(normal.bricks).toHaveLength(1)
    expect(normal.score).toBe(10)
    const tough = below('tough')
    run(tough, .1)
    expect(tough.bricks).toHaveLength(2)
    expect(tough.bricks[0].hp).toBe(1)
    Object.assign(tough.balls[0], { y: 240, dy: -1 })
    run(tough, .1)
    expect(tough.bricks).toHaveLength(1)
    expect(tough.score).toBe(30)
    const steel = below('steel')
    run(steel, .1)
    expect(steel.bricks).toHaveLength(2)
    expect(steel.score).toBe(0)
    expect(steel.balls[0].dy).toBe(1)
  })

  it('pays more for a streak that ends at the paddle', () => {
    const game = below('normal')
    game.combo = 8
    run(game, .1)
    expect(game.score).toBe(20)
    Object.assign(game.balls[0], { x: 240, y: PADDLE_Y - 9, dy: 1 })
    run(game, .05)
    expect(game.combo).toBe(0)
  })

  it('moves to the next level with a bonus and a waiting ball once only steel is left', () => {
    const game = below('normal')
    game.bricks = [brick(81, 200), brick(300, 200, 'steel')]
    const events = run(game, .1)
    expect(events).toContainEqual({ type: 'level', cleared: 1, bonus: 400 })
    expect(game).toMatchObject({ level: 2, score: 410 })
    expect(game.balls).toHaveLength(1)
    expect(game.balls[0].stuck).toBe(0)
    expect(game.banner).toBeGreaterThan(0)
  })

  it('nudges a ball that has hit nothing for a while, keeping its angle legal', () => {
    const game = flying(100, 300, 0, -1)
    game.paddle.x = 100
    const events = run(game, STALL_SECONDS + 1, never, { ...idle, pointer: 100 })
    expect(events.some(e => e.type === 'nudge')).toBe(true)
    expect(Math.abs(game.balls[0].dx)).toBeGreaterThan(0)
    expect(Math.abs(angleOf(game.balls[0]))).toBeLessThanOrEqual(MAX_BOUNCE + 1e-9)
  })
})

describe('power-ups', () => {
  function catching(power: Power, game = flying(100, 300, 0, -1)) {
    game.drops = [{ x: game.paddle.x, y: PADDLE_Y - 10, power }]
    step(game, DT, idle, never)
    expect(game.drops).toHaveLength(0)
    return game
  }

  it('drops from some broken bricks and is lost if missed', () => {
    const game = flying(100, 240, 0, -1, [brick(81, 200)])
    const rolls = [0, .99]
    run(game, .1, () => rolls.shift() ?? .99)
    expect(game.drops).toMatchObject([{ power: 'life' }])
    game.balls = createGame().balls
    game.paddle.x = 400
    run(game, 4)
    expect(game.drops).toHaveLength(0)
    expect(game.lives).toBe(3)
  })

  it('widens the paddle and slows the ball for a while', () => {
    const wide = catching('wide')
    step(wide, DT, idle, never)
    expect(wide.paddle.width).toBe(WIDE_W)
    wide.balls = createGame().balls
    run(wide, DURATION.wide + .1)
    expect(wide.paddle.width).toBe(PADDLE_W)
    const slow = createGame()
    const before = ballSpeed(slow)
    expect(ballSpeed(catching('slow', slow))).toBeLessThan(before)
  })

  it('holds a ball on the paddle until it is launched', () => {
    const game = catching('sticky', flying(260, PADDLE_Y - 30, 0, 1))
    run(game, .2)
    expect(game.balls[0].stuck).toBeCloseTo(20)
    run(game, 1, never, { ...idle, pointer: 100 })
    expect(game.balls[0].x).toBeCloseTo(120)
    launch(game, never)
    expect(game.balls[0].dx).toBeGreaterThan(0)
  })

  it('splits into three, up to a limit, and only the last ball costs a life', () => {
    const game = catching('multi')
    expect(game.balls).toHaveLength(3)
    catching('multi', game)
    catching('multi', game)
    expect(game.balls).toHaveLength(MAX_BALLS)
    for (const ball of game.balls.slice(1)) Object.assign(ball, { y: HEIGHT + 20, dy: 1 })
    step(game, DT, idle, never)
    expect(game.balls).toHaveLength(1)
    expect(game.lives).toBe(3)
  })

  it('gives an extra life', () => {
    expect(catching('life').lives).toBe(4)
  })

  it('clears effects with a lost life and ends after the last one', () => {
    const game = catching('wide')
    for (let lives = 2; lives >= 0; lives--) {
      game.balls = [{ x: 20, y: HEIGHT + 20, dx: 0, dy: 1, stuck: null }]
      const events = step(game, DT, idle, never)
      expect(game.lives).toBe(lives)
      expect(events.map(e => e.type)).toEqual(lives ? ['lost'] : ['lost', 'over'])
      expect(game.effects.wide).toBe(0)
    }
    expect(game.over).toBe(true)
    expect(step(game, DT, idle, never)).toEqual([])
  })
})

describe('levels', () => {
  it('has well formed layouts with only a little steel', () => {
    expect(levels.length).toBeGreaterThanOrEqual(6)
    levels.forEach((level, i) => {
      for (const row of level.rows) expect(row).toMatch(new RegExp(`^[.TS${HUES}]{${COLUMNS}}$`))
      const bricks = buildBricks(i + 1)
      expect(bricks.filter(b => b.kind === 'steel').length).toBeLessThanOrEqual(4)
      expect(Math.max(...bricks.map(b => b.y))).toBeLessThan(HEIGHT / 2)
    })
  })

  it('leaves a way to every breakable brick around the steel', () => {
    levels.forEach(({ name, rows }, level) => {
      const reached = new Set<string>()
      // Flood in from a ring around the layout through everything that is not steel.
      const open = [[-1, -1]]
      while (open.length) {
        const [r, c] = open.pop()!
        if (r < -1 || r > rows.length || c < -1 || c > COLUMNS || rows[r]?.[c] === 'S' || reached.has(`${r},${c}`)) continue
        reached.add(`${r},${c}`)
        open.push([r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1])
      }
      for (const b of buildBricks(level + 1).filter(b => b.kind !== 'steel')) {
        expect(reached.has(`${(b.y - TOP) / BRICK_H},${(b.x - LEFT) / BRICK_W}`), name).toBe(true)
      }
    })
  })

  it('can each be cleared by a paddle that follows the lowest ball', () => {
    const minutes: number[] = []
    levels.forEach((level, i) => {
      const random = seeded(i + 11)
      const game = createGame(i + 1)
      let time = 0
      let aimAt = 0
      while (game.level === i + 1 && time < 600) {
        const low = game.balls.reduce((a, b) => b.y > a.y ? b : a, game.balls[0])
        const events = step(game, DT, { ...idle, pointer: low.x + aimAt }, random)
        // A new place to take the ball after each return, as a player would.
        if (events.some(e => e.type === 'paddle')) aimAt = (random() - .5) * 70
        launch(game, random)
        game.lives = 3
        time += DT
      }
      expect(game.level, `${level.name}: ${breakable(game)} left`).toBe(i + 2)
      minutes.push(Math.round(time / 6) / 10)
    })
    console.info(`bot minutes per level: ${minutes.join(', ')}`)
  }, 60000)
})
