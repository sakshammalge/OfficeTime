import { expect, it } from 'vitest'
import { CATALOG, fact, matches } from './catalog'
import { GAME_IDS } from './ids'

it('names all sixteen games and sorts each into one category', () => {
  expect(Object.keys(CATALOG)).toEqual(expect.arrayContaining([...GAME_IDS]))
  expect(new Set(GAME_IDS.map(id => CATALOG[id].name)).size).toBe(16)
  const count = (filter: 'quick' | 'puzzle' | 'versus' | 'online') => GAME_IDS.filter(id => matches(CATALOG[id], filter)).length
  expect([count('quick'), count('puzzle'), count('versus'), count('online')]).toEqual([7, 4, 5, 6])
})

it('states a short fact from the saved records', () => {
  expect(fact('bricks', { bricksScore: 3910 })).toBe('Best 3,910')
  expect(fact('bricks', {})).toBe('Not played yet')
  expect(fact('reaction', { reactionMs: 231 })).toBe('Best 231 ms')
  expect(fact('tictactoe', { tttWinsEasy: 2, tttWins: 1 })).toBe('3 wins')
  expect(fact('fourrow', { fourWinsClever: 2, fourWinsEasy: 1, fourLossesExpert: 1 })).toBe('3 wins, 1 loss')
  expect(fact('hangman', {})).toBe('2 to 8 players')
})
