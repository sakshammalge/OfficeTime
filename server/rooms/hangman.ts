import { hangmanProgress, normalizeHangmanWord } from '../../src/games/rules.ts'
import type { HangmanStatus, HangmanView, RoomGameMessage } from '../../src/games/online/protocol.ts'
import { accept, notYourTurn, over, refuse, stale, wrongGame } from './match.ts'
import type { Move, Player } from './match.ts'

type Member = { name: string; points: number }
type Guesser = { letters: string[]; status: HangmanStatus }
export type HangmanState = {
  members: Map<number, Member>; order: number[]; index: number; stage: HangmanView['stage']; seq: number
  setter: number | null; setterName: string; word: string | null; guessers: Map<number, Guesser>
  recap: HangmanView['recap']; winners: number[] | null
}

// Every seat at match start sets one word per round. Someone who joins later only guesses.
export function create(players: Player[], rounds: number): HangmanState {
  const members = new Map(players.map(p => [p.seat, { name: p.name, points: 0 }]))
  const order = Array.from({ length: rounds }, () => players.map(p => p.seat)).flat()
  return { members, order, index: 0, stage: 'setting', seq: 0, setter: order[0], setterName: members.get(order[0])!.name, word: null, guessers: new Map(), recap: [], winners: null }
}

const clone = (s: HangmanState): HangmanState => ({
  ...s, members: new Map([...s.members].map(([seat, m]) => [seat, { ...m }])), order: [...s.order],
  guessers: new Map([...s.guessers].map(([seat, g]) => [seat, { letters: [...g.letters], status: g.status }])), recap: [...s.recap],
})

function finish(s: HangmanState) {
  const best = Math.max(0, ...[...s.members.values()].map(m => m.points))
  s.stage = 'over'
  s.winners = [...s.members].filter(([, m]) => m.points === best).map(([seat]) => seat)
}

function advance(s: HangmanState) {
  s.seq++
  if (s.index + 1 >= s.order.length) return finish(s)
  s.index++
  s.stage = 'setting'
  s.setter = s.order[s.index]
  s.setterName = s.members.get(s.setter)!.name
  s.word = null
  s.guessers = new Map()
}

function reveal(s: HangmanState) {
  const solvedBy = [...s.guessers].flatMap(([seat, g]) => g.status === 'solved' ? [s.members.get(seat)!.name] : [])
  s.recap.push({ word: s.word!, setterName: s.setterName, solvedBy })
  s.stage = 'reveal'
  s.seq++
}

const allDone = (s: HangmanState) => [...s.guessers.values()].every(g => g.status !== 'playing')

export function apply(state: HangmanState, seat: number, message: RoomGameMessage): Move<HangmanState> {
  if (message.type !== 'word' && message.type !== 'letter' && message.type !== 'skip') return wrongGame()
  if (state.stage === 'over') return over()
  if (!state.members.has(seat)) return refuse('illegalAction', 'You are not in this match.')
  const s = clone(state)
  if (message.type === 'letter') {
    if (message.turn !== s.index + 1) return stale()
    const guesser = s.guessers.get(seat)
    if (s.stage !== 'guessing' || !guesser || guesser.status !== 'playing') return refuse('illegalAction', 'You cannot guess a letter right now.')
    const letter = message.letter.toUpperCase()
    if (!/^[A-Z]$/.test(letter)) return refuse('illegalAction', 'Guess one letter from A to Z.')
    if (guesser.letters.includes(letter)) return accept(state)
    guesser.letters.push(letter)
    const { outcome } = hangmanProgress(s.word!, guesser.letters)
    if (outcome === 'solved') { guesser.status = 'solved'; s.members.get(seat)!.points++ }
    else if (outcome === 'lost') guesser.status = 'out'
    // Letters leave seq alone so several people can guess at once without making the host's skip stale.
    if (allDone(s)) reveal(s)
    return accept(s)
  }
  if (message.seq !== s.seq) return stale()
  if (message.type === 'word') {
    if (s.stage !== 'setting') return refuse('illegalAction', 'The word for this turn is already set.')
    if (seat !== s.setter) return notYourTurn()
    const result = normalizeHangmanWord(message.word)
    if (result.word === undefined) return refuse('illegalAction', result.error)
    s.word = result.word
    s.stage = 'guessing'
    s.seq++
    s.guessers = new Map([...s.members.keys()].filter(one => one !== seat).map(one => [one, { letters: [], status: 'playing' }]))
    return accept(s)
  }
  // skip: the caller has already checked that this is the host
  if (s.stage === 'setting') advance(s)
  else if (s.stage === 'guessing') {
    for (const g of s.guessers.values()) if (g.status === 'playing') g.status = 'out'
    reveal(s)
  } else return refuse('illegalAction', 'The word is already out.')
  return accept(s)
}

/** Moves on from 'reveal'; the caller owns the clock. */
export function next(state: HangmanState): HangmanState {
  if (state.stage !== 'reveal') return state
  const s = clone(state)
  advance(s)
  return s
}

export function join(state: HangmanState, player: Player): HangmanState {
  if (state.stage === 'over') return state
  const s = clone(state)
  s.members.set(player.seat, { name: player.name, points: 0 })
  if (s.stage !== 'setting') s.guessers.set(player.seat, { letters: [], status: 'waiting' })
  s.seq++
  return s
}

export function leave(state: HangmanState, seat: number): HangmanState {
  if (!state.members.has(seat)) return state
  const s = clone(state)
  const solved = s.guessers.get(seat)?.status
  s.members.delete(seat)
  s.guessers.delete(seat)
  // Their later turns go with them; the turns already played keep their numbers.
  s.order = s.order.filter((one, i) => i <= s.index || one !== seat)
  const wasSetter = s.setter === seat
  if (wasSetter) s.setter = null
  if (s.stage === 'over') return s
  s.seq++
  // A word whose setter walked off is dropped, along with the points it gave.
  if (wasSetter && s.stage !== 'reveal') {
    for (const [one, g] of s.guessers) if (g.status === 'solved') s.members.get(one)!.points--
    s.word = null
    s.guessers = new Map()
    if (s.members.size >= 2) advance(s)
    else finish(s)
  } else if (s.members.size < 2) finish(s)
  else if (s.stage === 'guessing' && solved !== undefined && allDone(s)) reveal(s)
  return s
}

export function viewFor(s: HangmanState, seat: number, nextMs: number | null = null): HangmanView {
  const mine = s.guessers.get(seat)
  const open = s.stage === 'reveal' || s.stage === 'over'
  const setter = s.setter === seat
  const word = s.word
  const progress = word === null
    ? (s.stage === 'setting' ? [...s.members.keys()].filter(one => one !== s.setter).map(one => ({ seat: one, status: 'playing' as const, wrong: 0 })) : [])
    : [...s.guessers].map(([one, g]) => ({ seat: one, status: g.status, wrong: hangmanProgress(word, g.letters).wrong.length }))
  return {
    kind: 'hangman', stage: s.stage, seq: s.seq, turn: s.index + 1, turns: s.order.length, setter: s.setter, setterName: s.setterName,
    mask: word === null ? [] : setter ? [...word] : hangmanProgress(word, mine?.letters ?? []).mask,
    guesses: [...(mine?.letters ?? [])],
    wrong: word === null ? [] : hangmanProgress(word, mine?.letters ?? []).wrong,
    word: word !== null && (setter || open) ? word : null,
    progress: progress.sort((a, b) => a.seat - b.seat),
    scores: [...s.members].map(([one, m]) => ({ seat: one, name: m.name, points: m.points })).sort((a, b) => a.seat - b.seat),
    recap: [...s.recap],
    nextMs: s.stage === 'reveal' ? nextMs : null,
  }
}
