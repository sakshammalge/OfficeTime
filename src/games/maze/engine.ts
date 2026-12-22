import { BONUS_SPOT, COLS, isOpen, LAYOUTS, LIFT_EXIT, LIFT_FLOOR, ROWS, START, tileAt, wrapX } from './mazes.ts'
import type { Direction } from '../rules'

export type Random = () => number
export type Role = 'chaser' | 'ambusher' | 'flanker' | 'wanderer'
export const ROLES: readonly Role[] = ['chaser', 'ambusher', 'flanker', 'wanderer']

export const STEPS: Record<Direction, readonly [number, number]> = { up: [0, -1], left: [-1, 0], down: [0, 1], right: [1, 0] }
export const DIRECTIONS: readonly Direction[] = ['up', 'left', 'down', 'right']
const BACK: Record<Direction, Direction> = { up: 'down', down: 'up', left: 'right', right: 'left' }

// A walker sits on a tile and is p (0 to 1) of the way to the next one in dir.
export type Walker = { tx: number; ty: number; dir: Direction | null; p: number }
export type VillainMode = 'home' | 'exit' | 'out' | 'back' | 'enter'
export type Villain = Walker & {
  role: Role
  mode: VillainMode
  x: number // position while inside the lift
  y: number
  wait: number
  flustered: boolean
}
export type Mode = 'getset' | 'play' | 'dying' | 'clear' | 'over'
export type MazeEvent = 'crumb' | 'power' | 'bump' | 'bonus' | 'hurt' | 'level' | 'extra' | 'over'
export type Popup = { x: number; y: number; points: number; age: number }

export type MazeGame = {
  level: number
  layout: number
  score: number
  lives: number
  bumped: number
  mode: Mode
  timer: number // time left in getset, dying and clear
  hero: Walker & { want: Direction | null; face: Direction; slideX: number; slideY: number }
  villains: Villain[]
  crumbs: Set<number>
  powers: Set<number>
  total: number
  eaten: number
  phase: number
  phaseTime: number
  fluster: number
  chain: number
  bonus: number // seconds left on show, 0 when away
  bonusShown: number
  extraGiven: boolean
  popups: Popup[]
}

export const key = (x: number, y: number) => y * COLS + x
export const GETSET = 1.8
const DYING = 1.5
const CLEAR = 2.2
export const EXTRA_LIFE = 10000
export const BONUS_TIME = 9
export const FLUSTER_WARNING = 2
const CORNER = 0.34
const HIT = 0.68
const SLOTS = [7, 8, 9, 8.02] // where each villain waits inside the lift
const CORNERS = [{ x: 15, y: 1 }, { x: 1, y: 1 }, { x: 15, y: 17 }, { x: 1, y: 17 }]
// Seconds of roaming and hunting in turn; the last hunt never ends.
const PHASES = [7, 18, 7, 20, 5, Infinity]

export const heroSpeed = (level: number) => Math.min(7, 5.6 + (level - 1) * 0.22)
export const villainSpeed = (level: number) => Math.min(6.4, 4.1 + (level - 1) * 0.36)
export const flusterTime = (level: number) => Math.max(2.5, 7.5 - (level - 1) * 0.9)
export const bonusValue = (level: number) => Math.min(2000, 100 + (level - 1) * 200)
const releaseAt = (i: number, level: number) => [0, 4, 9, 14][i] * Math.max(0.4, 1 - (level - 1) * 0.12)
// Chance of a careless turn, so early levels forgive.
const sloppiness = (level: number) => Math.max(0.04, 0.3 - (level - 1) * 0.07)

export const hunting = (game: MazeGame) => game.phase % 2 === 1

export function position(w: Walker) {
  const [dx, dy] = w.dir ? STEPS[w.dir] : [0, 0]
  return { x: w.tx + dx * w.p, y: w.ty + dy * w.p }
}
export function villainPosition(v: Villain) {
  return v.mode === 'out' || v.mode === 'back' ? position(v) : { x: v.x, y: v.y }
}
export function distance(a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = Math.abs(a.x - b.x) % COLS
  return Math.hypot(Math.min(dx, COLS - dx), a.y - b.y)
}

const open = (layout: number, x: number, y: number, dir: Direction) => isOpen(layout, x + STEPS[dir][0], y + STEPS[dir][1])
export const exits = (layout: number, x: number, y: number) => DIRECTIONS.filter(dir => open(layout, x, y, dir))

function actors(level: number) {
  return {
    hero: { tx: START.x, ty: START.y, dir: null, p: 0, want: null, face: 'left' as Direction, slideX: 0, slideY: 0 },
    villains: ROLES.map((role, i): Villain => ({
      role, mode: 'home', x: SLOTS[i], y: LIFT_FLOOR, wait: releaseAt(i, level), flustered: false, tx: LIFT_EXIT.x, ty: LIFT_EXIT.y, dir: null, p: 0,
    })),
    phase: 0, phaseTime: 0, fluster: 0, chain: 0,
  }
}

function stock(layout: number) {
  const crumbs = new Set<number>()
  const powers = new Set<number>()
  LAYOUTS[layout].forEach((row, y) => [...row].forEach((tile, x) => {
    if (tile === '.' && !(x === START.x && y === START.y)) crumbs.add(key(x, y))
    if (tile === 'o') powers.add(key(x, y))
  }))
  return { crumbs, powers, total: crumbs.size + powers.size, eaten: 0, bonus: 0, bonusShown: 0 }
}

export function createGame(level = 1): MazeGame {
  const layout = (level - 1) % LAYOUTS.length
  return {
    level, layout, score: 0, lives: 3, bumped: 0, mode: 'getset', timer: GETSET, extraGiven: false, popups: [],
    ...actors(level), ...stock(layout),
  }
}

export function steer(game: MazeGame, dir: Direction) {
  const hero = game.hero
  hero.want = dir
  if (game.mode !== 'play' || !hero.dir || dir === hero.dir) return
  if (dir === BACK[hero.dir]) {
    // Turning round is allowed at any point between two tiles.
    if (hero.p > 0) {
      hero.tx = wrapX(hero.tx + STEPS[hero.dir][0])
      hero.ty += STEPS[hero.dir][1]
      hero.p = 1 - hero.p
    }
    hero.dir = dir
    hero.face = dir
  } else if (hero.p < CORNER && open(game.layout, hero.tx, hero.ty, dir)) {
    // A slightly late turn still counts: slide across to the new lane instead of jumping.
    const from = position(hero)
    hero.dir = dir
    hero.face = dir
    const to = position(hero)
    hero.slideX += from.x - to.x
    hero.slideY += from.y - to.y
  }
}

// Moves a walker, asking for a new direction at every tile centre.
function walk(w: Walker, dist: number, choose: () => Direction | null, arrive?: () => void) {
  while (dist > 1e-9) {
    if (w.p === 0) {
      w.dir = choose()
      if (!w.dir) return
    }
    const move = Math.min(dist, 1 - w.p)
    w.p += move
    dist -= move
    if (w.p >= 1 - 1e-9) {
      w.tx = wrapX(w.tx + STEPS[w.dir!][0])
      w.ty += STEPS[w.dir!][1]
      w.p = 0
      arrive?.()
    }
  }
}

function award(game: MazeGame, points: number, events: MazeEvent[]) {
  game.score += points
  if (!game.extraGiven && game.score >= EXTRA_LIFE) {
    game.extraGiven = true
    game.lives++
    events.push('extra')
  }
}

function collect(game: MazeGame, events: MazeEvent[]) {
  const at = key(game.hero.tx, game.hero.ty)
  if (game.crumbs.delete(at)) {
    game.eaten++
    events.push('crumb')
    award(game, 10, events)
  } else if (game.powers.delete(at)) {
    game.eaten++
    events.push('power')
    award(game, 50, events)
    game.fluster = flusterTime(game.level)
    game.chain = 0
    for (const v of game.villains) {
      if (v.mode === 'back' || v.mode === 'enter') continue
      v.flustered = true
      if (v.mode === 'out') reverse(v)
    }
  } else return
  if (game.bonusShown < 2 && game.eaten >= Math.floor(game.total * (game.bonusShown ? 0.65 : 0.3))) {
    game.bonusShown++
    game.bonus = BONUS_TIME
  }
}

function reverse(w: Walker) {
  if (!w.dir) return
  if (w.p > 0) {
    w.tx = wrapX(w.tx + STEPS[w.dir][0])
    w.ty += STEPS[w.dir][1]
    w.p = 1 - w.p
  }
  w.dir = BACK[w.dir]
}

export function target(game: MazeGame, v: Villain) {
  const i = ROLES.indexOf(v.role)
  if (!hunting(game)) return CORNERS[i]
  const hero = { x: game.hero.tx, y: game.hero.ty }
  const [fx, fy] = STEPS[game.hero.face]
  if (v.role === 'ambusher') return { x: hero.x + fx * 4, y: hero.y + fy * 4 }
  if (v.role === 'flanker') {
    const chaser = villainPosition(game.villains[0])
    return { x: (hero.x + fx * 2) * 2 - chaser.x, y: (hero.y + fy * 2) * 2 - chaser.y }
  }
  if (v.role === 'wanderer' && distance(position(v), hero) <= 6) return CORNERS[i]
  return hero
}

function turnFor(game: MazeGame, v: Villain, random: Random): Direction | null {
  const all = exits(game.layout, v.tx, v.ty)
  const ahead = all.filter(dir => !v.dir || dir !== BACK[v.dir])
  const choices = ahead.length ? ahead : all
  if (choices.length < 2) return choices[0] ?? null
  const gap = (dir: Direction, to: { x: number; y: number }) =>
    distance({ x: wrapX(v.tx + STEPS[dir][0]), y: v.ty + STEPS[dir][1] }, to)
  if (v.flustered) {
    if (random() < 0.3) return choices[Math.floor(random() * choices.length)]
    const hero = position(game.hero)
    return choices.reduce((best, dir) => gap(dir, hero) > gap(best, hero) ? dir : best)
  }
  if (random() < sloppiness(game.level)) return choices[Math.floor(random() * choices.length)]
  const to = target(game, v)
  return choices.reduce((best, dir) => gap(dir, to) < gap(best, to) ? dir : best)
}

// Distances from the lift exit, one table per layout, so bumped villains take the short way home.
const homeCache: number[][] = []
function homeDistances(layout: number) {
  if (homeCache[layout]) return homeCache[layout]
  const found = Array<number>(COLS * ROWS).fill(Infinity)
  found[key(LIFT_EXIT.x, LIFT_EXIT.y)] = 0
  const queue = [{ x: LIFT_EXIT.x, y: LIFT_EXIT.y }]
  for (let i = 0; i < queue.length; i++) {
    const { x, y } = queue[i]
    for (const dir of exits(layout, x, y)) {
      const next = { x: wrapX(x + STEPS[dir][0]), y: y + STEPS[dir][1] }
      if (found[key(next.x, next.y)] !== Infinity) continue
      found[key(next.x, next.y)] = found[key(x, y)] + 1
      queue.push(next)
    }
  }
  return homeCache[layout] = found
}

const atExit = (v: Villain) => v.p === 0 && v.tx === LIFT_EXIT.x && v.ty === LIFT_EXIT.y
function slide(value: number, to: number, by: number) {
  return Math.abs(to - value) <= by ? to : value + Math.sign(to - value) * by
}

function moveVillain(game: MazeGame, i: number, dt: number, random: Random) {
  const v = game.villains[i]
  if (v.mode === 'home') {
    v.wait -= dt
    if (v.wait <= 0) v.mode = 'exit'
  } else if (v.mode === 'exit') {
    const step = 4 * dt
    if (v.x !== LIFT_EXIT.x) v.x = slide(v.x, LIFT_EXIT.x, step)
    else v.y = slide(v.y, LIFT_EXIT.y, step)
    if (v.x === LIFT_EXIT.x && v.y === LIFT_EXIT.y) {
      Object.assign(v, { mode: 'out', tx: LIFT_EXIT.x, ty: LIFT_EXIT.y, p: 0, dir: random() < 0.5 ? 'left' : 'right' })
      // Just past the centre, so it keeps this heading to the next tile.
      v.p = 1e-6
    }
  } else if (v.mode === 'enter') {
    const step = 6 * dt
    if (v.y !== LIFT_FLOOR) v.y = slide(v.y, LIFT_FLOOR, step)
    else v.x = slide(v.x, SLOTS[i], step)
    if (v.x === SLOTS[i] && v.y === LIFT_FLOOR) { v.mode = 'home'; v.wait = 1.5 }
  } else if (v.mode === 'back') {
    const table = homeDistances(game.layout)
    let left = 10 * dt
    // Stop on the exit tile itself, then drop into the lift.
    while (left > 1e-9 && !atExit(v)) {
      const move = Math.min(left, v.p === 0 ? 1 : 1 - v.p)
      walk(v, move, () => exits(game.layout, v.tx, v.ty).reduce((best, dir) =>
        table[key(wrapX(v.tx + STEPS[dir][0]), v.ty + STEPS[dir][1])] < table[key(wrapX(v.tx + STEPS[best][0]), v.ty + STEPS[best][1])] ? dir : best))
      left -= move
    }
    if (atExit(v)) Object.assign(v, { mode: 'enter', x: LIFT_EXIT.x, y: LIFT_EXIT.y, dir: null })
  } else {
    const inTunnel = (v.tx < 3 || v.tx > COLS - 4) && tileAt(game.layout, 0, v.ty) !== '#'
    const speed = v.flustered ? 2.9 : villainSpeed(game.level) * (inTunnel ? 0.65 : 1)
    walk(v, speed * dt, () => turnFor(game, v, random))
  }
}

function meet(game: MazeGame, events: MazeEvent[]) {
  const hero = position(game.hero)
  for (const v of game.villains) {
    if (v.mode !== 'out' || distance(hero, position(v)) >= HIT) continue
    if (v.flustered) {
      const points = 200 * 2 ** Math.min(3, game.chain++)
      game.bumped++
      game.popups.push({ ...position(v), points, age: 0 })
      v.flustered = false
      v.mode = 'back'
      events.push('bump')
      award(game, points, events)
    } else {
      game.mode = 'dying'
      game.timer = DYING
      events.push('hurt')
      return
    }
  }
}

export function step(game: MazeGame, dt: number, random: Random): MazeEvent[] {
  const events: MazeEvent[] = []
  if (game.mode === 'over') return events
  for (const popup of game.popups) popup.age += dt
  game.popups = game.popups.filter(popup => popup.age < 1)
  if (game.mode !== 'play') {
    game.timer -= dt
    if (game.timer > 0) return events
    if (game.mode === 'getset') game.mode = 'play'
    else if (game.mode === 'dying') {
      game.lives--
      if (game.lives <= 0) {
        game.mode = 'over'
        events.push('over')
      } else Object.assign(game, actors(game.level), { mode: 'getset', timer: GETSET, bonus: 0 })
    } else {
      const level = game.level + 1
      const layout = (level - 1) % LAYOUTS.length
      Object.assign(game, actors(level), stock(layout), { level, layout, mode: 'getset', timer: GETSET, popups: [] })
    }
    return events
  }

  const hero = game.hero
  const fade = Math.exp(-dt * 18)
  hero.slideX *= fade
  hero.slideY *= fade
  walk(hero, heroSpeed(game.level) * dt, () => {
    const at = (dir: Direction | null) => dir && open(game.layout, hero.tx, hero.ty, dir) ? dir : null
    const next = at(hero.want) ?? at(hero.dir)
    if (next) hero.face = next
    return next
  }, () => collect(game, events))

  if (game.bonus > 0) {
    game.bonus = Math.max(0, game.bonus - dt)
    if (game.bonus && distance(position(hero), BONUS_SPOT) < 0.6) {
      game.bonus = 0
      const points = bonusValue(game.level)
      game.popups.push({ ...BONUS_SPOT, points, age: 0 })
      events.push('bonus')
      award(game, points, events)
    }
  }

  if (!game.crumbs.size && !game.powers.size) {
    game.mode = 'clear'
    game.timer = CLEAR
    events.push('level')
    return events
  }

  if (game.fluster > 0) {
    // Roam and hunt wait while everyone is flustered.
    game.fluster = Math.max(0, game.fluster - dt)
    if (!game.fluster) for (const v of game.villains) v.flustered = false
  } else if ((game.phaseTime += dt) >= PHASES[game.phase]) {
    game.phase++
    game.phaseTime = 0
    for (const v of game.villains) if (v.mode === 'out') reverse(v)
  }

  meet(game, events)
  if (game.mode !== 'play') return events
  game.villains.forEach((_, i) => moveVillain(game, i, dt, random))
  meet(game, events)
  return events
}
