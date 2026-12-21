import { describe, expect, it } from 'vitest'
import * as battleship from './battleship.ts'
import * as hangman from './hangman.ts'
import * as whodunit from './whodunit.ts'
import type { Move } from './match.ts'
import { fleetA, fleetB } from './test-utils.ts'
import type { RoomGameMessage } from '../../src/games/online/protocol.ts'

function ok<S>(move: Move<S>): S {
  if (!move.ok) throw new Error(`${move.code}: ${move.message}`)
  return move.state
}
const code = <S>(move: Move<S>) => move.ok ? 'ok' : move.code

describe('battleship', () => {
  const placed = () => {
    let s = battleship.create([0, 1], 1)
    s = ok(battleship.apply(s, 0, { type: 'place', match: 1, fleet: fleetA }))
    return ok(battleship.apply(s, 1, { type: 'place', match: 1, fleet: fleetB }))
  }
  const fire = (s: battleship.BattleshipState, seat: number, cell: number, seq = s.seq) => battleship.apply(s, seat, { type: 'fire', match: 1, seq, cell })

  it('refuses malformed fleets and a second lock', () => {
    const s = battleship.create([0, 1], 0)
    const swap = (i: number, cells: number[]) => fleetA.map((ship, j) => j === i ? { id: ship.id, cells } : ship)
    const bad = [
      swap(1, [0, 1, 2, 3]),                 // overlaps the carrier
      swap(4, [9, 10]),                      // wraps to the next row
      swap(4, [99, 100]),                    // off the board
      swap(4, [81, 80]), swap(4, [80, 82]), swap(4, [80]),
      [...fleetA.slice(0, 4), { id: 'carrier' as const, cells: [80, 81, 82, 83, 84] }], // the same ship twice
      fleetA.slice(0, 4), [],
    ]
    for (const fleet of bad) expect(code(battleship.apply(s, 0, { type: 'place', match: 1, fleet }))).toBe('illegalAction')
    const locked = ok(battleship.apply(s, 0, { type: 'place', match: 1, fleet: fleetA }))
    expect(code(battleship.apply(locked, 0, { type: 'place', match: 1, fleet: fleetB }))).toBe('illegalAction')
    expect(code(fire(locked, 0, 1))).toBe('illegalAction')
    expect(battleship.viewFor(locked, 1)).toMatchObject({ stage: 'placing', locked: [0], yourFleet: null, enemyFleet: null })
  })

  it('takes one shot per turn, rejects stale, repeated and out-of-turn shots, and ends on the last ship', () => {
    let s = placed()
    expect(s).toMatchObject({ stage: 'battle', turn: 1 })
    expect(code(fire(s, 0, 1))).toBe('notYourTurn')
    expect(code(fire(s, 1, 0, s.seq - 1))).toBe('stale')
    s = ok(fire(s, 1, 0))
    expect(s.turn).toBe(0) // also after a hit
    s = ok(fire(s, 0, 50))
    expect(code(fire(s, 1, 0))).toBe('illegalAction')
    const targets = fleetA.flatMap(ship => ship.cells).filter(cell => cell !== 0)
    const misses = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 16, 18, 26, 28, 30, 31]
    for (const [i, cell] of targets.entries()) {
      s = ok(fire(s, 1, cell))
      if (s.stage === 'over') break
      expect(battleship.viewFor(s, 1).enemyFleet).toBeNull()
      s = ok(fire(s, 0, misses[i]))
    }
    expect(s).toMatchObject({ stage: 'over', winners: [1], turn: null })
    expect(battleship.viewFor(s, 1).enemySunk).toHaveLength(5)
    expect(battleship.viewFor(s, 0).enemyFleet).toEqual(fleetB)
    expect(battleship.viewFor(s, 0).log).toHaveLength(6)
    expect(code(fire(s, 0, 90))).toBe('illegalAction')
    expect(code(battleship.apply(s, 0, { type: 'letter', match: 1, turn: 1, letter: 'A' }))).toBe('illegalAction')
  })

  it('gives the match to whoever stays', () => {
    expect(battleship.leave(placed(), 0)).toMatchObject({ stage: 'over', winners: [1] })
  })
})

describe('hangman', () => {
  const players = [{ seat: 0, name: 'Ann' }, { seat: 1, name: 'Bo' }, { seat: 2, name: 'Cy' }]
  const word = (s: hangman.HangmanState, text: string, seat = s.setter!) => hangman.apply(s, seat, { type: 'word', match: 1, seq: s.seq, word: text })
  const letters = (s: hangman.HangmanState, seat: number, text: string) => {
    for (const letter of text) s = ok(hangman.apply(s, seat, { type: 'letter', match: 1, turn: s.index + 1, letter }))
    return s
  }
  const skip = (s: hangman.HangmanState, seq = s.seq) => hangman.apply(s, 0, { type: 'skip', match: 1, seq })

  it('runs setters in seat order for every round and keeps each board separate', () => {
    let s = hangman.create(players, 2)
    expect(hangman.viewFor(s, 0)).toMatchObject({ stage: 'setting', turn: 1, turns: 6, setter: 0, mask: [], word: null })
    expect(code(word(s, 'cat', 1))).toBe('notYourTurn')
    expect(code(word(s, 'c4t'))).toBe('illegalAction')
    s = ok(word(s, ' ice  cream '))
    expect(code(word(s, 'dog'))).toBe('illegalAction')
    expect(code(hangman.apply(s, 0, { type: 'letter', match: 1, turn: 1, letter: 'A' }))).toBe('illegalAction')
    expect(code(hangman.apply(s, 1, { type: 'letter', match: 1, turn: 2, letter: 'A' }))).toBe('stale')
    const seq = s.seq
    s = letters(s, 1, 'CCZ')
    expect(s.seq).toBe(seq)
    expect(hangman.viewFor(s, 1)).toMatchObject({ guesses: ['C', 'Z'], wrong: ['Z'], word: null, mask: ['_', 'C', '_', ' ', 'C', '_', '_', '_', '_'] })
    expect(hangman.viewFor(s, 2)).toMatchObject({ guesses: [], wrong: [], mask: ['_', '_', '_', ' ', '_', '_', '_', '_', '_'] })
    expect(hangman.viewFor(s, 0)).toMatchObject({ word: 'ICE CREAM', mask: [...'ICE CREAM'], progress: [{ seat: 1, status: 'playing', wrong: 1 }, { seat: 2, status: 'playing', wrong: 0 }] })
    s = letters(s, 1, 'IEREAM')
    s = letters(s, 2, 'ZQXJKV')
    expect(s.stage).toBe('reveal')
    expect(hangman.viewFor(s, 2, 500)).toMatchObject({ word: 'ICE CREAM', nextMs: 500, recap: [{ word: 'ICE CREAM', setterName: 'Ann', solvedBy: ['Bo'] }] })
    s = hangman.next(s)
    expect(s).toMatchObject({ stage: 'setting', setter: 1, index: 1 })
  })

  it('lets the host pass over a setter or cut a word short, and ties the winners', () => {
    let s = hangman.create(players, 1)
    s = ok(skip(s))
    expect(s).toMatchObject({ setter: 1, stage: 'setting' })
    s = ok(word(s, 'dog'))
    expect(code(skip(s, s.seq - 1))).toBe('stale')
    s = ok(skip(s))
    expect(s.stage).toBe('reveal')
    expect(hangman.viewFor(s, 0).progress.map(p => p.status)).toEqual(['out', 'out'])
    expect(code(skip(s))).toBe('illegalAction')
    s = ok(skip(hangman.next(s)))
    expect(s).toMatchObject({ stage: 'over', winners: [0, 1, 2] })
    expect(code(skip(s))).toBe('illegalAction')
  })

  it('has late joiners wait for the next word, outside the setter order', () => {
    let s = ok(word(hangman.create(players, 1), 'dog'))
    s = hangman.join(s, { seat: 3, name: 'Di' })
    expect(s.order).toEqual([0, 1, 2])
    expect(hangman.viewFor(s, 3)).toMatchObject({ mask: ['_', '_', '_'], word: null })
    expect(hangman.viewFor(s, 3).progress[2]).toMatchObject({ seat: 3, status: 'waiting' })
    expect(code(hangman.apply(s, 3, { type: 'letter', match: 1, turn: 1, letter: 'D' }))).toBe('illegalAction')
    s = letters(letters(s, 1, 'DOG'), 2, 'DOG')
    expect(s.stage).toBe('reveal')
    s = ok(word(hangman.next(s), 'cat'))
    expect(hangman.viewFor(s, 3).progress.find(p => p.seat === 3)!.status).toBe('playing')
  })

  it('drops a word whose setter leaves, with its points, and finishes under two players', () => {
    let s = ok(word(hangman.create(players, 2), 'dog'))
    s = letters(s, 1, 'DOG')
    s = hangman.leave(s, 0)
    expect(s).toMatchObject({ stage: 'setting', setter: 1, order: [0, 1, 2, 1, 2] })
    expect(s.recap).toEqual([])
    expect(hangman.viewFor(s, 1)).toMatchObject({ turns: 5, word: null, scores: [{ seat: 1, name: 'Bo', points: 0 }, { seat: 2, name: 'Cy', points: 0 }] })
    s = hangman.leave(s, 2)
    expect(s).toMatchObject({ stage: 'over', winners: [1], word: null })
  })

  it('reveals the word when the last unfinished guesser leaves', () => {
    let s = ok(word(hangman.create(players, 1), 'dog'))
    s = hangman.leave(letters(s, 1, 'DOG'), 2)
    expect(s).toMatchObject({ stage: 'reveal' })
    expect(s.recap[0].solvedBy).toEqual(['Bo'])
  })
})

describe('whodunit', () => {
  const apply = (s: whodunit.WhodunitState, seat: number, message: Partial<RoomGameMessage> & { type: string }) =>
    whodunit.apply(s, seat, { match: 1, seq: s.seq, ...message } as RoomGameMessage)
  const picked = () => {
    const s = ok(apply(whodunit.create([0, 1], 0, 'bollywood', 7), 0, { type: 'pick', candidate: 'Rekha' }))
    return ok(apply(s, 1, { type: 'pick', candidate: 'Kajol' }))
  }

  it('checks names against the roster, including prototype keys', () => {
    const s = whodunit.create([0, 1], 0, 'bollywood', 7)
    for (const candidate of ['Nobody', '__proto__', 'constructor', 'toString', 'Virat Kohli', 'rekha', '']) expect(code(apply(s, 0, { type: 'pick', candidate }))).toBe('illegalAction')
    const one = ok(apply(s, 0, { type: 'pick', candidate: 'Rekha' }))
    expect(code(apply(one, 0, { type: 'pick', candidate: 'Kajol' }))).toBe('illegalAction')
    expect(code(apply(one, 0, { type: 'ask', question: 'Tall?' }))).toBe('illegalAction')
    expect(whodunit.viewFor(one, 1)).toMatchObject({ picked: [0], yourSecret: null, secrets: null })
    expect(code(apply(picked(), 0, { type: 'guess', candidate: '__proto__' }))).toBe('illegalAction')
  })

  it('passes the turn on yes or no and keeps it on unsure', () => {
    let s = picked()
    expect(code(apply(s, 1, { type: 'ask', question: 'Tall?' }))).toBe('notYourTurn')
    expect(code(apply(s, 1, { type: 'answer', answer: 'yes' }))).toBe('illegalAction')
    s = ok(apply(s, 0, { type: 'ask', question: 'Tall?' }))
    expect(code(apply(s, 0, { type: 'answer', answer: 'yes' }))).toBe('notYourTurn')
    expect(code(apply(s, 0, { type: 'guess', candidate: 'Kajol' }))).toBe('illegalAction')
    expect(code(apply(s, 1, { type: 'answer', answer: 'yes', seq: s.seq - 1 } as never))).toBe('stale')
    s = ok(apply(s, 1, { type: 'answer', answer: 'unsure' }))
    expect(s).toMatchObject({ turn: 0, stage: 'asking', question: null })
    s = ok(apply(ok(apply(s, 0, { type: 'ask', question: 'A singer?' })), 1, { type: 'answer', answer: 'no' }))
    expect(s).toMatchObject({ turn: 1, history: [{ seat: 0, question: 'Tall?', answer: 'unsure' }, { seat: 0, question: 'A singer?', answer: 'no' }] })
    for (let i = 0; i < 90; i++) s = ok(apply(ok(apply(s, s.turn!, { type: 'ask', question: `Q${i}` })), 1 - s.turn!, { type: 'answer', answer: 'no' }))
    expect(s.history).toHaveLength(80)
    expect(s.history.at(-1)!.question).toBe('Q89')
  })

  it('wins on a right guess, loses on a wrong one, and only then shows the secrets', () => {
    const right = ok(apply(picked(), 0, { type: 'guess', candidate: 'Kajol' }))
    expect(right).toMatchObject({ stage: 'over', winners: [0], guess: { seat: 0, candidate: 'Kajol', correct: true } })
    const wrong = ok(apply(picked(), 0, { type: 'guess', candidate: 'Rekha' }))
    expect(wrong.winners).toEqual([1])
    expect(whodunit.viewFor(wrong, 0).secrets).toEqual([{ seat: 0, candidate: 'Rekha' }, { seat: 1, candidate: 'Kajol' }])
    expect(code(apply(wrong, 1, { type: 'ask', question: 'Hm?' }))).toBe('illegalAction')
    expect(whodunit.leave(picked(), 1)).toMatchObject({ stage: 'over', winners: [0] })
  })
})
