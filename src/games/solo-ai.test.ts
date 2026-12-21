import { describe, expect, it } from 'vitest'
import { fireShot, fleetReady, normalizeHangmanWord } from './rules'
import { computerTarget, pickHangmanWords, randomFleet } from './solo-ai'
import { hangmanThemes } from './hangman-words'

function seeded(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 2 ** 32
  }
}

describe('randomFleet', () => {
  it('always produces a ready fleet', () => {
    for (let seed = 1; seed <= 200; seed++) expect(fleetReady(randomFleet(seeded(seed)))).toBe(true)
  })
})

describe('computerTarget', () => {
  it('never repeats a shot over a whole game', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const random = seeded(seed)
      const fleet = randomFleet(random)
      let shots: number[] = []
      let won = false
      while (!won) {
        const hits = shots.filter(cell => fleet.some(ship => ship.cells.includes(cell)))
        const sunk = fleet.filter(ship => ship.cells.every(cell => shots.includes(cell))).flatMap(ship => ship.cells)
        const cell = computerTarget(shots, hits, sunk, random)
        expect(cell).toBeGreaterThanOrEqual(0)
        expect(cell).toBeLessThan(100)
        expect(shots).not.toContain(cell)
        const result = fireShot(fleet, shots, cell)
        expect(result.error).toBe('')
        shots = result.shots
        won = result.won
      }
      expect(shots.length).toBeLessThanOrEqual(100)
    }
  })

  it('targets orthogonal neighbours after a hit', () => {
    for (let seed = 1; seed <= 30; seed++) {
      expect([34, 54, 43, 45]).toContain(computerTarget([44], [44], [], seeded(seed)))
    }
    for (let seed = 1; seed <= 30; seed++) expect([1, 10]).toContain(computerTarget([0], [0], [], seeded(seed)))
  })

  it('extends along a line after two aligned hits', () => {
    for (let seed = 1; seed <= 30; seed++) {
      expect([33, 36]).toContain(computerTarget([34, 35], [34, 35], [], seeded(seed)))
      expect([24, 54]).toContain(computerTarget([34, 44], [34, 44], [], seeded(seed)))
    }
  })

  it('ignores hits that belong to sunk ships and hunts on parity', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const cell = computerTarget([5, 6], [5, 6], [5, 6], seeded(seed))
      expect((Math.floor(cell / 10) + cell % 10) % 2).toBe(0)
      const first = computerTarget([], [], [], seeded(seed))
      expect((Math.floor(first / 10) + first % 10) % 2).toBe(0)
    }
  })

  it('falls back to any untried cell when parity cells are exhausted', () => {
    const shots = Array.from({ length: 100 }, (_, cell) => cell).filter(cell => (Math.floor(cell / 10) + cell % 10) % 2 === 0 || cell > 5)
    expect([1, 3, 5]).toContain(computerTarget(shots, [], [], seeded(1)))
  })
})

describe('hangman words', () => {
  it('pickHangmanWords returns distinct entries', () => {
    const list = hangmanThemes[0].words
    for (let seed = 1; seed <= 20; seed++) {
      const picked = pickHangmanWords(list, 10, seeded(seed))
      expect(picked).toHaveLength(10)
      expect(new Set(picked).size).toBe(10)
      picked.forEach(word => expect(list).toContain(word))
    }
  })

  it('has valid themes with enough words', () => {
    expect(hangmanThemes.map(theme => theme.id)).toEqual(['screen', 'animals', 'office', 'food', 'travel', 'sports', 'science'])
    for (const theme of hangmanThemes) {
      expect(theme.words.length).toBeGreaterThanOrEqual(30)
      expect(new Set(theme.words.map(word => word.toUpperCase())).size).toBe(theme.words.length)
      for (const word of theme.words) expect(normalizeHangmanWord(word).error, word).toBeUndefined()
    }
  })
})
