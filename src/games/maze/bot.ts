// A simple player for the tests: heads for the nearest crumb and keeps clear of villains.
import { DIRECTIONS, distance, exits, key, STEPS, steer, villainPosition, type MazeGame } from './engine'
import { wrapX } from './mazes'
import type { Direction } from '../rules'

export function botSteer(game: MazeGame) {
  const hero = game.hero
  const threats = game.villains.filter(v => v.mode === 'out' && !v.flustered).map(villainPosition)
  const risk = (x: number, y: number) => Math.min(99, ...threats.map(t => distance({ x, y }, t)))
  // Plan from the nearer of the two tiles the hero is between.
  const [dx, dy] = hero.dir && hero.p > 0.5 ? STEPS[hero.dir] : [0, 0]
  const from = { x: wrapX(hero.tx + dx), y: hero.ty + dy }
  const seen = new Set([key(from.x, from.y)])
  const queue: { x: number; y: number; first: Direction; far: number }[] = []
  const add = (x: number, y: number, first: Direction | null, far: number) => {
    for (const dir of exits(game.layout, x, y)) {
      const nx = wrapX(x + STEPS[dir][0]), ny = y + STEPS[dir][1]
      // A tile is safe when the hero gets there well before any villain could.
      if (seen.has(key(nx, ny)) || risk(nx, ny) < 1.5 + (far < 4 ? 0.8 : 0)) continue
      seen.add(key(nx, ny))
      queue.push({ x: nx, y: ny, first: first ?? dir, far: far + 1 })
    }
  }
  add(from.x, from.y, null, 0)
  for (let i = 0; i < queue.length; i++) {
    const { x, y, first, far } = queue[i]
    if (game.crumbs.has(key(x, y)) || game.powers.has(key(x, y))) { steer(game, first); return }
    add(x, y, first, far)
  }
  const open = exits(game.layout, from.x, from.y)
  const gap = (d: Direction) => risk(wrapX(from.x + STEPS[d][0]), from.y + STEPS[d][1])
  steer(game, DIRECTIONS.filter(d => open.includes(d)).reduce((a, b) => gap(b) > gap(a) ? b : a))
}
