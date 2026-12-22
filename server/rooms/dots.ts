import { DOTS_SIZES, dotsOver, dotsScores, drawLine, dropSlot, newDots } from '../../src/games/dots-rules.ts'
import type { DotsSize, DotsState } from '../../src/games/dots-rules.ts'
import type { DotsView, RoomGameMessage } from '../../src/games/online/protocol.ts'
import { accept, notYourTurn, over, refuse, stale, wrongGame } from './match.ts'
import type { Move, Player } from './match.ts'

// Slots are fixed when the match starts, so a newcomer who takes a freed seat number inherits nothing.
export type DotsMatch = {
  size: DotsSize; slots: { seat: number | null; name: string }[]; board: DotsState
  stage: DotsView['stage']; seq: number; last: number | null; winners: number[] | null
}

export function create(players: Player[], size: DotsSize, first: number): DotsMatch {
  return {
    size, slots: players.map(p => ({ seat: p.seat, name: p.name })), board: newDots(DOTS_SIZES[size], players.length, first),
    stage: 'playing', seq: 0, last: null, winners: null,
  }
}

function leaders(s: DotsMatch) {
  const scores = dotsScores(s.board)
  const best = Math.max(...scores.filter((_, slot) => s.board.active[slot]))
  return s.slots.flatMap(({ seat }, slot) => seat !== null && s.board.active[slot] && scores[slot] === best ? [seat] : [])
}

export function apply(s: DotsMatch, seat: number, message: RoomGameMessage): Move<DotsMatch> {
  if (message.type !== 'line') return wrongGame()
  if (s.stage === 'over') return over()
  const slot = s.slots.findIndex(one => one.seat === seat)
  if (slot < 0) return refuse('illegalAction', 'You are watching this match.')
  if (message.seq !== s.seq) return stale()
  if (s.board.turn !== slot) return notYourTurn()
  const board = drawLine(s.board, message.edge)
  if (!board) return refuse('illegalAction', 'Choose a line that has not been drawn.')
  const next: DotsMatch = { ...s, board, seq: s.seq + 1, last: message.edge }
  return accept(dotsOver(board) ? { ...next, stage: 'over', winners: leaders(next) } : next)
}

export function leave(s: DotsMatch, seat: number): DotsMatch {
  const slot = s.slots.findIndex(one => one.seat === seat)
  if (slot < 0) return s
  const slots = s.slots.map((one, i) => i === slot ? { ...one, seat: null } : one)
  if (s.stage === 'over') return { ...s, slots }
  const next: DotsMatch = { ...s, slots, board: dropSlot(s.board, slot), seq: s.seq + 1 }
  // The last one still playing wins, whatever the box count.
  if (next.board.active.filter(Boolean).length >= 2) return next
  return { ...next, stage: 'over', winners: slots.flatMap((one, i) => next.board.active[i] && one.seat !== null ? [one.seat] : []) }
}

export function viewFor(s: DotsMatch): DotsView {
  const scores = dotsScores(s.board)
  return {
    kind: 'dots', stage: s.stage, seq: s.seq, size: s.size, turn: s.stage === 'over' ? null : s.board.turn,
    slots: s.slots.map((one, slot) => ({ seat: one.seat, name: one.name, boxes: scores[slot] })),
    edges: [...s.board.edges], boxes: [...s.board.boxes], last: s.last,
  }
}
