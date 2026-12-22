// Fabricated room views for the board tests.
import type { BattleshipView, DotsView, FourRowView, HangmanView, RoomView, WhodunitView } from './protocol'

export const room = (extra: Partial<RoomView> = {}): RoomView => ({
  code: 'ABC234', game: 'battleship', phase: 'playing', match: 1, you: 0, isHost: true, canStart: false,
  players: [{ seat: 0, name: 'Alex', connected: true, isHost: true, wins: 0 }, { seat: 1, name: 'Sam', connected: true, isHost: false, wins: 0 }],
  settings: {}, ready: [], board: null, result: null, ...extra,
})
export const battleship = (extra: Partial<BattleshipView> = {}): BattleshipView => ({
  kind: 'battleship', stage: 'placing', seq: 1, turn: null, locked: [], yourFleet: null, yourShots: [], yourHits: [], theirShots: [],
  enemySunk: [], enemyFleet: null, log: [], ...extra,
})
export const hangman = (extra: Partial<HangmanView> = {}): HangmanView => ({
  kind: 'hangman', stage: 'guessing', seq: 1, turn: 1, turns: 2, setter: 1, setterName: 'Sam', mask: ['_', '_', '_'], guesses: [], wrong: [], word: null,
  progress: [{ seat: 0, status: 'playing', wrong: 0 }], scores: [{ seat: 0, name: 'Alex', points: 0 }, { seat: 1, name: 'Sam', points: 1 }],
  recap: [], nextMs: null, ...extra,
})
export const whodunit = (extra: Partial<WhodunitView> = {}): WhodunitView => ({
  kind: 'whodunit', stage: 'picking', seq: 1, category: 'sitcoms', seed: 42, turn: null, picked: [], yourSecret: null, question: null,
  history: [], guess: null, secrets: null, ...extra,
})
export const fourrow = (extra: Partial<FourRowView> = {}): FourRowView => ({
  kind: 'fourrow', stage: 'playing', seq: 1, turn: 0, first: 0, cells: Array(42).fill(null), last: null, line: [], ...extra,
})
export const dots = (extra: Partial<DotsView> = {}): DotsView => ({
  kind: 'dots', stage: 'playing', seq: 1, size: 'small', turn: 0, slots: [{ seat: 0, name: 'Alex', boxes: 0 }, { seat: 1, name: 'Sam', boxes: 0 }],
  edges: Array(24).fill(null), boxes: Array(9).fill(null), last: null, ...extra,
})
