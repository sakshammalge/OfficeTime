import { dropDisc, fourOutcome, newFourCells } from '../../src/games/four-rules.ts'
import type { FourCells } from '../../src/games/four-rules.ts'
import type { FourRowView, RoomGameMessage } from '../../src/games/online/protocol.ts'
import { accept, notYourTurn, over, refuse, stale, wrongGame } from './match.ts'
import type { Move } from './match.ts'

export type FourRowState = {
  seats: [number, number]; first: number; stage: FourRowView['stage']; seq: number; turn: number | null
  cells: FourCells /* player 0 is whoever started */; last: number | null; line: number[]; winners: number[] | null
}

export function create(seats: [number, number], starter: number): FourRowState {
  return { seats, first: starter, stage: 'playing', seq: 0, turn: starter, cells: newFourCells(), last: null, line: [], winners: null }
}

const otherSeat = (s: FourRowState, seat: number) => s.seats[0] === seat ? s.seats[1] : s.seats[0]

export function apply(s: FourRowState, seat: number, message: RoomGameMessage): Move<FourRowState> {
  if (message.type !== 'drop') return wrongGame()
  if (s.stage === 'over') return over()
  if (message.seq !== s.seq) return stale()
  if (s.turn !== seat) return notYourTurn()
  const move = dropDisc(s.cells, message.column, seat === s.first ? 0 : 1)
  if (!move) return refuse('illegalAction', 'That column is full.')
  const outcome = fourOutcome(move.cells)
  const next = { ...s, seq: s.seq + 1, cells: move.cells, last: move.cell }
  if (outcome === null) return accept({ ...next, turn: otherSeat(s, seat) })
  return accept({
    ...next, stage: 'over', turn: null,
    line: outcome === 'draw' ? [] : outcome.line, winners: outcome === 'draw' ? [...s.seats] : [seat],
  })
}

export function leave(s: FourRowState, seat: number): FourRowState {
  if (s.stage === 'over') return s
  return { ...s, stage: 'over', seq: s.seq + 1, turn: null, winners: [otherSeat(s, seat)] }
}

export function viewFor(s: FourRowState): FourRowView {
  const second = otherSeat(s, s.first)
  return {
    kind: 'fourrow', stage: s.stage, seq: s.seq, turn: s.turn, first: s.first,
    cells: s.cells.map(player => player === null ? null : player === 0 ? s.first : second),
    last: s.last, line: [...s.line],
  }
}
