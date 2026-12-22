import { COLUMNS, HUES, levelAt } from './levels'

export const WIDTH = 480
export const HEIGHT = 560
export const RADIUS = 7
export const PADDLE_Y = 516
export const PADDLE_H = 14
export const PADDLE_W = 80
export const WIDE_W = 124
export const BRICK_W = 38
export const BRICK_H = 20
export const LEFT = (WIDTH - COLUMNS * BRICK_W) / 2
export const TOP = 50
export const MAX_BOUNCE = Math.PI / 3 // 60 degrees from vertical
export const MAX_SPEED = 540
export const MAX_BALLS = 9
export const MAX_LIVES = 5
export const DROP_CHANCE = 1 / 7
export const STALL_SECONDS = 15
const SUBSTEP = 3 // shorter than the radius, so nothing can be skipped over
const KEY_SPEED = 620
const KEY_ACCEL = 3600
const DROP_SPEED = 130

export type Power = 'wide' | 'multi' | 'slow' | 'sticky' | 'life'
export type Timed = 'wide' | 'slow' | 'sticky'
export const DURATION: Record<Timed, number> = { wide: 16, slow: 10, sticky: 14 }
export const POWERS: Record<Power, { letter: string; label: string; hue: number }> = {
  wide: { letter: 'W', label: 'Wide desk', hue: 4 },
  multi: { letter: 'E', label: 'Extra balls', hue: 0 },
  slow: { letter: 'S', label: 'Slow time', hue: 3 },
  sticky: { letter: 'N', label: 'Sticky notes', hue: 1 },
  life: { letter: 'L', label: 'Extra life', hue: 2 },
}

export type Brick = { x: number; y: number; kind: 'normal' | 'tough' | 'steel'; hp: number; hue: number }
// dx and dy are a unit direction; the speed is shared. stuck is the offset from the paddle's middle.
export type Ball = { x: number; y: number; dx: number; dy: number; stuck: number | null }
export type Drop = { x: number; y: number; power: Power }
export type Game = {
  level: number
  score: number
  lives: number
  over: boolean
  paddle: { x: number; vx: number; width: number }
  balls: Ball[]
  bricks: Brick[]
  drops: Drop[]
  effects: Record<Timed, number>
  combo: number
  hits: number
  idle: number
  banner: number
}
export type Input = { left: boolean; right: boolean; pointer: number | null }
export type GameEvent =
  | { type: 'wall' | 'paddle' | 'launch' | 'lost' | 'over' | 'nudge' }
  | { type: 'hit'; x: number; y: number; hue: number }
  | { type: 'break'; x: number; y: number; hue: number; points: number }
  | { type: 'power'; x: number; y: number; power: Power }
  | { type: 'level'; cleared: number; bonus: number }

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

export function buildBricks(level: number): Brick[] {
  return levelAt(level).rows.flatMap((row, r) => [...row].flatMap((char, c): Brick[] => {
    if (char === '.') return []
    const kind = char === 'S' ? 'steel' : char === 'T' ? 'tough' : 'normal'
    return [{ x: LEFT + c * BRICK_W, y: TOP + r * BRICK_H, kind, hp: kind === 'steel' ? Infinity : kind === 'tough' ? 2 : 1, hue: Math.max(0, HUES.indexOf(char)) }]
  }))
}

const waitingBall = (paddleX: number): Ball => ({ x: paddleX, y: PADDLE_Y - RADIUS, dx: 0, dy: -1, stuck: 0 })

export function createGame(level = 1): Game {
  return {
    level, score: 0, lives: 3, over: false,
    paddle: { x: WIDTH / 2, vx: 0, width: PADDLE_W },
    balls: [waitingBall(WIDTH / 2)],
    bricks: buildBricks(level), drops: [],
    effects: { wide: 0, slow: 0, sticky: 0 },
    combo: 0, hits: 0, idle: 0, banner: 1.8,
  }
}

export function ballSpeed(game: Game) {
  const speed = Math.min(MAX_SPEED, 290 + (game.level - 1) * 20 + Math.min(110, game.hits * 2.5))
  return game.effects.slow > 0 ? speed * .65 : speed
}

export const waiting = (game: Game) => game.balls.some(ball => ball.stuck !== null)

// The angle is measured from straight up and never beyond MAX_BOUNCE, so a ball cannot go flat.
function aim(ball: Ball, angle: number, down = false) {
  const a = clamp(angle, -MAX_BOUNCE, MAX_BOUNCE)
  ball.dx = Math.sin(a)
  ball.dy = (down ? 1 : -1) * Math.cos(a)
}
export const bounceAngle = (offset: number, width: number) => clamp(offset / (width / 2), -1, 1) * MAX_BOUNCE

export function launch(game: Game, random: () => number): GameEvent[] {
  if (game.over || !waiting(game)) return []
  for (const ball of game.balls) {
    if (ball.stuck === null) continue
    // A dead-centre launch would go straight up and down for ever.
    const angle = Math.abs(ball.stuck) > 4 ? bounceAngle(ball.stuck, game.paddle.width)
      : (random() < .5 ? -1 : 1) * (.18 + random() * .3)
    aim(ball, angle)
    ball.stuck = null
  }
  game.banner = 0
  return [{ type: 'launch' }]
}

export function touches(ball: { x: number; y: number }, brick: { x: number; y: number }) {
  const dx = ball.x - clamp(ball.x, brick.x, brick.x + BRICK_W)
  const dy = ball.y - clamp(ball.y, brick.y, brick.y + BRICK_H)
  return dx * dx + dy * dy < RADIUS * RADIUS - 1e-9
}

function pickPower(roll: number): Power {
  return roll < .28 ? 'wide' : roll < .52 ? 'multi' : roll < .74 ? 'slow' : roll < .95 ? 'sticky' : 'life'
}

function damage(game: Game, brick: Brick, random: () => number, events: GameEvent[]) {
  const x = brick.x + BRICK_W / 2
  const y = brick.y + BRICK_H / 2
  if (brick.kind === 'steel') { events.push({ type: 'hit', x, y, hue: -1 }); return }
  game.idle = 0
  game.hits++
  if (--brick.hp > 0) {
    game.score += 5
    events.push({ type: 'hit', x, y, hue: brick.hue })
    return
  }
  game.bricks.splice(game.bricks.indexOf(brick), 1)
  const multiplier = 1 + Math.min(4, Math.floor(game.combo / 4)) * .5
  const points = Math.round((brick.kind === 'tough' ? 25 : 10) * multiplier)
  game.combo++
  game.score += points
  events.push({ type: 'break', x, y, hue: brick.kind === 'tough' ? 5 : brick.hue, points })
  if (random() < DROP_CHANCE) game.drops.push({ x, y, power: pickPower(random()) })
}

// One axis at a time: a blocked move is undone, so the ball is never left inside anything.
function move(game: Game, ball: Ball, axis: 'x' | 'y', distance: number, random: () => number, events: GameEvent[]) {
  const before = ball[axis]
  ball[axis] += distance
  const direction = axis === 'x' ? 'dx' : 'dy'
  const low = RADIUS
  const high = axis === 'x' ? WIDTH - RADIUS : Infinity
  if (ball[axis] < low || ball[axis] > high) {
    ball[axis] = clamp(ball[axis], low, high)
    ball[direction] = -ball[direction]
    events.push({ type: 'wall' })
    return
  }
  let hit: Brick | undefined
  let nearest = Infinity
  for (const brick of game.bricks) {
    if (!touches(ball, brick)) continue
    const away = Math.hypot(ball.x - brick.x - BRICK_W / 2, ball.y - brick.y - BRICK_H / 2)
    if (away < nearest) { nearest = away; hit = brick }
  }
  if (!hit) return
  ball[axis] = before
  ball[direction] = -ball[direction]
  damage(game, hit, random, events)
}

function catchBall(game: Game, ball: Ball, events: GameEvent[]) {
  const { x, width } = game.paddle
  const offset = ball.x - x
  if (ball.dy <= 0 || ball.y + RADIUS < PADDLE_Y || ball.y > PADDLE_Y + PADDLE_H / 2 || Math.abs(offset) > width / 2 + RADIUS) return
  ball.y = PADDLE_Y - RADIUS
  game.combo = 0
  if (game.effects.sticky > 0) ball.stuck = clamp(offset, -width / 2, width / 2)
  else aim(ball, bounceAngle(offset, width))
  events.push({ type: 'paddle' })
}

function moveBall(game: Game, ball: Ball, dt: number, random: () => number, events: GameEvent[]) {
  const distance = ballSpeed(game) * dt
  const parts = Math.max(1, Math.ceil(distance / SUBSTEP))
  for (let i = 0; i < parts && ball.stuck === null; i++) {
    move(game, ball, 'x', ball.dx * distance / parts, random, events)
    move(game, ball, 'y', ball.dy * distance / parts, random, events)
    catchBall(game, ball, events)
  }
}

function movePaddle(game: Game, dt: number, input: Input) {
  const paddle = game.paddle
  const half = paddle.width / 2
  const direction = Number(input.right) - Number(input.left)
  if (input.pointer !== null && !direction) {
    paddle.x = input.pointer
    paddle.vx = 0
  } else {
    const target = direction * KEY_SPEED
    const change = KEY_ACCEL * (direction ? 1 : 2) * dt
    paddle.vx += clamp(target - paddle.vx, -change, change)
    paddle.x += paddle.vx * dt
  }
  const x = clamp(paddle.x, half, WIDTH - half)
  if (x !== paddle.x) paddle.vx = 0
  paddle.x = x
  for (const ball of game.balls) {
    if (ball.stuck === null) continue
    ball.x = clamp(paddle.x + clamp(ball.stuck, -half, half), RADIUS, WIDTH - RADIUS)
    ball.y = PADDLE_Y - RADIUS
  }
}

function apply(game: Game, power: Power, random: () => number, events: GameEvent[]) {
  if (power === 'life') game.lives = Math.min(MAX_LIVES, game.lives + 1)
  else if (power === 'multi') {
    events.push(...launch(game, random))
    for (const ball of game.balls.slice()) {
      const angle = Math.atan2(ball.dx, Math.abs(ball.dy))
      for (const turn of [-.4, .4]) {
        if (game.balls.length >= MAX_BALLS) return
        const copy = { ...ball }
        aim(copy, angle + turn, ball.dy > 0)
        game.balls.push(copy)
      }
    }
  } else game.effects[power] = DURATION[power]
}

export function breakable(game: Game) {
  return game.bricks.filter(brick => brick.kind !== 'steel').length
}

function resetField(game: Game) {
  game.effects = { wide: 0, slow: 0, sticky: 0 }
  game.paddle.width = PADDLE_W
  game.balls = [waitingBall(game.paddle.x)]
  game.drops = []
  game.combo = 0
  game.idle = 0
}

export function step(game: Game, dt: number, input: Input, random: () => number): GameEvent[] {
  const events: GameEvent[] = []
  if (game.over) return events
  game.banner = Math.max(0, game.banner - dt)
  for (const key of ['wide', 'slow', 'sticky'] as const) game.effects[key] = Math.max(0, game.effects[key] - dt)
  game.paddle.width = game.effects.wide > 0 ? WIDE_W : PADDLE_W
  movePaddle(game, dt, input)

  const flying = game.balls.filter(ball => ball.stuck === null)
  for (const ball of flying) moveBall(game, ball, dt, random, events)

  for (const drop of game.drops.slice()) {
    drop.y += DROP_SPEED * dt
    const caught = drop.y + 9 >= PADDLE_Y && drop.y - 9 <= PADDLE_Y + PADDLE_H && Math.abs(drop.x - game.paddle.x) <= game.paddle.width / 2 + 17
    if (!caught && drop.y < HEIGHT + 10) continue
    game.drops.splice(game.drops.indexOf(drop), 1)
    if (!caught) continue
    events.push({ type: 'power', x: drop.x, y: PADDLE_Y - 14, power: drop.power })
    apply(game, drop.power, random, events)
  }

  if (!breakable(game)) {
    const cleared = game.level
    const bonus = 200 + 50 * cleared + 50 * game.lives
    game.score += bonus
    game.level++
    game.hits = 0
    game.bricks = buildBricks(game.level)
    resetField(game)
    game.banner = 1.8
    events.push({ type: 'level', cleared, bonus })
    return events
  }

  game.balls = game.balls.filter(ball => ball.y - RADIUS <= HEIGHT)
  if (!game.balls.length) {
    game.lives--
    resetField(game)
    events.push({ type: 'lost' })
    if (game.lives <= 0) {
      game.over = true
      game.balls = []
      events.push({ type: 'over' })
    }
    return events
  }

  if (game.balls.some(ball => ball.stuck === null)) game.idle += dt
  if (game.idle >= STALL_SECONDS) {
    game.idle = STALL_SECONDS - 5 // keeps trying every few seconds until something gives
    for (const ball of game.balls) {
      if (ball.stuck !== null) continue
      const angle = Math.atan2(ball.dx, Math.abs(ball.dy))
      const turn = .2 + random() * .3
      aim(ball, angle + turn > MAX_BOUNCE || (angle - turn >= -MAX_BOUNCE && random() < .5) ? angle - turn : angle + turn, ball.dy > 0)
    }
    events.push({ type: 'nudge' })
  }
  return events
}
