import { battleshipFleet, fireShot, fleetReady } from '../../src/games/rules.ts'
import type { ShipPlacement } from '../../src/games/rules.ts'
import { LOG_MAX } from '../../src/games/online/protocol.ts'
import type { BattleshipView, RoomGameMessage } from '../../src/games/online/protocol.ts'
import { accept, notYourTurn, over, refuse, stale, wrongGame } from './match.ts'
import type { Move } from './match.ts'

export type BattleshipState = {
  seats: [number, number]; starter: number; stage: BattleshipView['stage']; seq: number; turn: number | null
  fleets: Record<number, ShipPlacement[]>; shots: Record<number, number[]>; log: BattleshipView['log']; winners: number[] | null
}

export function create(seats: [number, number], starter: number): BattleshipState {
  return { seats, starter, stage: 'placing', seq: 0, turn: null, fleets: {}, shots: { [seats[0]]: [], [seats[1]]: [] }, log: [], winners: null }
}

const otherSeat = (s: BattleshipState, seat: number) => s.seats[0] === seat ? s.seats[1] : s.seats[0]

export function apply(s: BattleshipState, seat: number, message: RoomGameMessage): Move<BattleshipState> {
  if (message.type !== 'place' && message.type !== 'fire') return wrongGame()
  if (s.stage === 'over') return over()
  if (message.type === 'place') {
    if (s.stage !== 'placing' || s.fleets[seat]) return refuse('illegalAction', 'Your fleet is already locked in.')
    if (!fleetReady(message.fleet)) return refuse('illegalAction', 'Place all five ships inside the board without overlapping.')
    const fleets = { ...s.fleets, [seat]: message.fleet.map(ship => ({ id: ship.id, cells: [...ship.cells] })) }
    const ready = s.seats.every(one => fleets[one])
    return accept({ ...s, fleets, seq: s.seq + 1, stage: ready ? 'battle' : 'placing', turn: ready ? s.starter : null })
  }
  if (s.stage !== 'battle') return refuse('illegalAction', 'Both fleets must be placed before firing.')
  if (message.seq !== s.seq) return stale()
  if (s.turn !== seat) return notYourTurn()
  const target = otherSeat(s, seat)
  const shot = fireShot(s.fleets[target], s.shots[seat], message.cell)
  if (shot.error) return refuse('illegalAction', shot.error)
  return accept({
    ...s, seq: s.seq + 1, shots: { ...s.shots, [seat]: shot.shots },
    log: [...s.log, { seat, cell: message.cell, hit: shot.hit, sunk: shot.sunk }].slice(-LOG_MAX),
    stage: shot.won ? 'over' : 'battle', turn: shot.won ? null : target, winners: shot.won ? [seat] : null,
  })
}

export function leave(s: BattleshipState, seat: number): BattleshipState {
  if (s.stage === 'over') return s
  return { ...s, stage: 'over', seq: s.seq + 1, turn: null, winners: [otherSeat(s, seat)] }
}

export function viewFor(s: BattleshipState, seat: number): BattleshipView {
  const enemy = otherSeat(s, seat)
  const mine = s.shots[seat] ?? []
  const theirFleet = s.fleets[enemy] ?? []
  const sunk = theirFleet.filter(ship => ship.cells.every(cell => mine.includes(cell)))
  return {
    kind: 'battleship', stage: s.stage, seq: s.seq, turn: s.turn,
    locked: s.seats.filter(one => s.fleets[one]),
    yourFleet: s.fleets[seat] ?? null,
    yourShots: [...mine],
    yourHits: mine.filter(cell => theirFleet.some(ship => ship.cells.includes(cell))),
    theirShots: [...(s.shots[enemy] ?? [])],
    // the battleshipFleet order, so the list says nothing about how the opponent placed them
    enemySunk: battleshipFleet.flatMap(ship => sunk.filter(one => one.id === ship.id)),
    enemyFleet: s.stage === 'over' ? s.fleets[enemy] ?? null : null,
    log: [...s.log],
  }
}
