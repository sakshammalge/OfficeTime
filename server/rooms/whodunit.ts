import rosters from '../../src/games/whodunit-rosters.json' with { type: 'json' }
import { HISTORY_MAX, normalizeQuestion } from '../../src/games/online/protocol.ts'
import type { RoomGameMessage, WhodunitCategoryId, WhodunitView } from '../../src/games/online/protocol.ts'
import { accept, notYourTurn, over, refuse, stale, wrongGame } from './match.ts'
import type { Move } from './match.ts'

const names = new Map<string, Set<string>>(rosters.map(roster => [roster.id, new Set(roster.entries.map(entry => entry[0]!))]))

export type WhodunitState = {
  seats: [number, number]; starter: number; category: WhodunitCategoryId; seed: number; stage: WhodunitView['stage']; seq: number
  turn: number | null; secrets: Map<number, string>; question: string | null; history: WhodunitView['history']
  guess: WhodunitView['guess']; winners: number[] | null
}

export function create(seats: [number, number], starter: number, category: WhodunitCategoryId, seed: number): WhodunitState {
  return { seats, starter, category, seed, stage: 'picking', seq: 0, turn: null, secrets: new Map(), question: null, history: [], guess: null, winners: null }
}

const otherSeat = (s: WhodunitState, seat: number) => s.seats[0] === seat ? s.seats[1] : s.seats[0]
const unknownName = () => refuse('illegalAction', 'Choose someone from the board.')

export function apply(s: WhodunitState, seat: number, message: RoomGameMessage): Move<WhodunitState> {
  if (message.type !== 'pick' && message.type !== 'ask' && message.type !== 'answer' && message.type !== 'guess') return wrongGame()
  if (s.stage === 'over') return over()
  if (message.type === 'pick') {
    if (s.secrets.has(seat)) return refuse('illegalAction', 'You have already chosen your secret.')
    if (!names.get(s.category)!.has(message.candidate)) return unknownName()
    const secrets = new Map(s.secrets).set(seat, message.candidate)
    const ready = s.seats.every(one => secrets.has(one))
    return accept({ ...s, secrets, seq: s.seq + 1, stage: ready ? 'asking' : 'picking', turn: ready ? s.starter : null })
  }
  if (s.stage === 'picking') return refuse('illegalAction', 'Both players must choose a secret first.')
  if (message.seq !== s.seq) return stale()
  if (message.type === 'answer') {
    if (s.stage !== 'answering') return refuse('illegalAction', 'There is no question to answer.')
    if (seat === s.turn) return notYourTurn()
    const history = [...s.history, { seat: s.turn!, question: s.question!, answer: message.answer }].slice(-HISTORY_MAX)
    // 'unsure' costs nothing: the same person asks again.
    return accept({ ...s, history, question: null, stage: 'asking', seq: s.seq + 1, turn: message.answer === 'unsure' ? s.turn : seat })
  }
  if (s.stage !== 'asking') return refuse('illegalAction', 'Wait for the answer first.')
  if (seat !== s.turn) return notYourTurn()
  if (message.type === 'ask') {
    const question = normalizeQuestion(message.question)
    return question === null ? refuse('illegalAction', 'Type a short question.') : accept({ ...s, question, stage: 'answering', seq: s.seq + 1 })
  }
  if (!names.get(s.category)!.has(message.candidate)) return unknownName()
  const correct = s.secrets.get(otherSeat(s, seat)) === message.candidate
  return accept({
    ...s, stage: 'over', seq: s.seq + 1, turn: null,
    guess: { seat, candidate: message.candidate, correct }, winners: [correct ? seat : otherSeat(s, seat)],
  })
}

export function leave(s: WhodunitState, seat: number): WhodunitState {
  if (s.stage === 'over') return s
  return { ...s, stage: 'over', seq: s.seq + 1, turn: null, question: null, winners: [otherSeat(s, seat)] }
}

export function viewFor(s: WhodunitState, seat: number): WhodunitView {
  return {
    kind: 'whodunit', stage: s.stage, seq: s.seq, category: s.category, seed: s.seed, turn: s.turn,
    picked: s.seats.filter(one => s.secrets.has(one)),
    yourSecret: s.secrets.get(seat) ?? null,
    question: s.question, history: [...s.history], guess: s.guess,
    secrets: s.stage === 'over' ? s.seats.flatMap(one => s.secrets.has(one) ? [{ seat: one, candidate: s.secrets.get(one)! }] : []) : null,
  }
}
