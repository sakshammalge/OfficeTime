import { battleshipFleet, fleetReady, placeShip, shuffled, type ShipPlacement } from './rules'

export function randomFleet(random = Math.random): ShipPlacement[] {
  for (;;) {
    let fleet: ShipPlacement[] = []
    let failed = false
    for (const ship of battleshipFleet) {
      let placed = false
      for (let attempt = 0; attempt < 200 && !placed; attempt++) {
        const result = placeShip(fleet, ship.id, Math.floor(random() * 100), random() < 0.5)
        if (!result.error) { fleet = result.fleet; placed = true }
      }
      if (!placed) { failed = true; break }
    }
    if (!failed && fleetReady(fleet)) return fleet
  }
}

function pick<T>(items: readonly T[], random: () => number): T {
  return items[Math.min(items.length - 1, Math.floor(random() * items.length))]
}

// Chooses the computer's next shot from its own shot history only.
export function computerTarget(shots: readonly number[], hits: readonly number[], sunkCells: readonly number[], random = Math.random): number {
  const tried = new Set(shots)
  const open = (cell: number) => cell >= 0 && cell < 100 && !tried.has(cell)
  const live = hits.filter(cell => !sunkCells.includes(cell))
  const liveSet = new Set(live)
  const sameRow = (a: number, b: number) => Math.floor(a / 10) === Math.floor(b / 10)

  const line: number[] = []
  for (const cell of live) {
    // Horizontal run: only consider its left-most hit so each run is handled once.
    if (liveSet.has(cell + 1) && sameRow(cell, cell + 1) && !(liveSet.has(cell - 1) && sameRow(cell, cell - 1))) {
      let end = cell
      while (liveSet.has(end + 1) && sameRow(end, end + 1)) end++
      if (cell % 10 > 0 && open(cell - 1)) line.push(cell - 1)
      if (end % 10 < 9 && open(end + 1)) line.push(end + 1)
    }
    if (liveSet.has(cell + 10) && !liveSet.has(cell - 10)) {
      let end = cell
      while (liveSet.has(end + 10)) end += 10
      if (open(cell - 10)) line.push(cell - 10)
      if (open(end + 10)) line.push(end + 10)
    }
  }
  if (line.length) return pick(line, random)

  const neighbours: number[] = []
  for (const cell of live) {
    if (open(cell - 10)) neighbours.push(cell - 10)
    if (open(cell + 10)) neighbours.push(cell + 10)
    if (cell % 10 > 0 && open(cell - 1)) neighbours.push(cell - 1)
    if (cell % 10 < 9 && open(cell + 1)) neighbours.push(cell + 1)
  }
  if (neighbours.length) return pick(neighbours, random)

  const untried = Array.from({ length: 100 }, (_, cell) => cell).filter(open)
  const parity = untried.filter(cell => (Math.floor(cell / 10) + cell % 10) % 2 === 0)
  return pick(parity.length ? parity : untried, random)
}

export function pickHangmanWords(list: readonly string[], rounds: number, random = Math.random): string[] {
  return shuffled([...new Set(list)], random).slice(0, Math.max(0, rounds))
}
