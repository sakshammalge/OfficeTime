import { describe, expect, it } from 'vitest'
import type { Mark } from './rules'
import { boardString, ticMoment } from './tictactoe-moments'

const b = (text: string): Mark[] => [...text].map(c => c === '-' ? null : c as Mark)

describe('ticMoment', () => {
  it('detects a player block', () => {
    expect(ticMoment(b('OO-X-----'), b('OOXX-----'), 'X')).toBe('player-block')
  })
  it('detects a computer block', () => {
    expect(ticMoment(b('XX-O-----'), b('XXOO-----'), 'O')).toBe('computer-block')
  })
  it('detects a single threat', () => {
    expect(ticMoment(b('X--------'), b('XX-------'), 'X')).toBe('player-threat')
    expect(ticMoment(b('X---O----'), b('X--OO----'), 'O')).toBe('computer-threat')
  })
  it('detects a fork', () => {
    expect(ticMoment(b('X--O-XO--'), b('X-XO-XO--'), 'X')).toBe('player-fork')
  })
  it('prefers block over a single threat', () => {
    expect(ticMoment(b('OO----X--'), b('OOX---X--'), 'X')).toBe('player-block')
  })
  it('reports a computer double threat as a threat', () => {
    expect(ticMoment(b('O--X-OX--'), b('O-OX-OX--'), 'O')).toBe('computer-threat')
  })
  it('returns null for quiet moves and no-op boards', () => {
    expect(ticMoment(b('---------'), b('----X----'), 'X')).toBeNull()
    expect(ticMoment(b('X--------'), b('X--------'), 'X')).toBeNull()
  })
})

describe('boardString', () => {
  it('renders nine characters', () => {
    expect(boardString(b('XO-OX---X'))).toBe('XO-OX---X')
    expect(boardString(Array<Mark>(9).fill(null))).toBe('---------')
  })
})
