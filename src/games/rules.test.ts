import { describe, expect, it } from 'vitest'
import {
  canFlipCard, computerMove, freeFood, mergeLine, movePuzzle, puzzleOver,
  queueSnakeDirection, spawnTile, sprintRemaining, stepSnake, ticOutcome, typingScore,
  normalizeHangmanWord, hangmanProgress, battleshipFleet, shipFootprint, placeShip, fleetReady, fireShot,
} from './rules'
import type { Mark, ShipPlacement } from './rules'

describe('memory selection', () => {
  it('blocks a third flip during a mismatch, repeat flips, and matched cards', () => {
    expect(canFlipCard(2, [0, 1], [], true)).toBe(false)
    expect(canFlipCard(0, [0], [], false)).toBe(false)
    expect(canFlipCard(0, [], [0, 1], false)).toBe(false)
    expect(canFlipCard(2, [0], [3, 4], false)).toBe(true)
  })

  describe('Hangman rules', () => {
    it('normalizes custom phrases and rejects unsupported or out-of-range answers', () => {
      expect(normalizeHangmanWord('  Spider-man   returns  ')).toEqual({ word: 'SPIDER-MAN RETURNS' })
      for (const word of ['', 'a', ' -- ', 'café', 'hello!', 'a'.repeat(51), 'two\nwords']) {
        expect(normalizeHangmanWord(word).error).toContain('2-50 English letters')
      }
      expect(normalizeHangmanWord('a'.repeat(50)).word).toHaveLength(50)
    })
    it('reveals every matching letter and separators without penalizing repeated guesses', () => {
      expect(hangmanProgress('BANANA-BOAT', ['a', 'A', 'Z', 'Z'])).toEqual({
        mask: [...'_A_A_A-__A_'], wrong: ['Z'], outcome: 'playing',
      })
      expect(hangmanProgress('HI THERE', ['H', 'I', 'T', 'E', 'R']).outcome).toBe('solved')
    })
    it('ends at six distinct mistakes or when the final missing letter is found', () => {
      expect(hangmanProgress('CAT', ['B', 'D', 'E', 'F', 'G']).outcome).toBe('playing')
      expect(hangmanProgress('CAT', ['B', 'D', 'E', 'F', 'G', 'H']).outcome).toBe('lost')
      expect(hangmanProgress('CAT', ['C', 'A', 'T']).outcome).toBe('solved')
    })
  })

  describe('Battleship rules', () => {
    const fleet: ShipPlacement[] = battleshipFleet.map((ship, row) => ({
      id: ship.id, cells: shipFootprint(row * 10, ship.length, false).cells,
    }))
    it('fits edge squares, rejects overflow and overlap, and permits touching and repositioning', () => {
      expect(shipFootprint(95, 5, false).cells).toEqual([95, 96, 97, 98, 99])
      expect(shipFootprint(59, 5, true).cells).toEqual([59, 69, 79, 89, 99])
      expect(placeShip([], 'carrier', 96, false).error).toContain('inside')
      expect(placeShip([], 'carrier', 69, true).error).toContain('inside')
      expect(placeShip(fleet, 'destroyer', 0, false).error).toContain('overlap')
      expect(fleetReady(fleet)).toBe(true)
      const moved = placeShip(fleet, 'destroyer', 98, false)
      expect(moved.error).toBe('')
      expect(fleetReady(moved.fleet)).toBe(true)
      expect(fleetReady(fleet.slice(0, 4))).toBe(false)
      expect(fleetReady([...fleet.slice(0, 4), fleet[2]])).toBe(false)
    })
    it('distinguishes misses, hits, the two length-three ships, and final victory', () => {
      expect(fireShot(fleet, [], 99)).toMatchObject({ hit: false, won: false, error: '' })
      expect(fireShot(fleet, [], 0)).toMatchObject({ hit: true, sunk: null, won: false })
      expect(fireShot(fleet, [20, 21], 22)).toMatchObject({ sunk: 'cruiser', won: false })
      expect(fireShot(fleet, [30, 31], 32)).toMatchObject({ sunk: 'submarine', won: false })
      const occupied = fleet.flatMap(ship => ship.cells)
      expect(fireShot(fleet, occupied.slice(0, -1), occupied.at(-1)!)).toMatchObject({ won: true, sunk: 'destroyer' })
    })
    it('rejects repeat or invalid shots and incomplete fleets without changing shot history', () => {
      expect(fireShot(fleet, [0], 0)).toMatchObject({ shots: [0], error: expect.stringContaining('already fired') })
      expect(fireShot(fleet, [], 100).error).toContain('inside')
      expect(fireShot([], [], 0).error).toContain('completely placed')
    })
  })
})

describe('snake', () => {
  it('rejects reversal and buffers only one legal turn per tick', () => {
    expect(queueSnakeDirection('right', null, 'left')).toBeNull()
    const queued = queueSnakeDirection('right', null, 'up')
    expect(queueSnakeDirection('right', queued, 'left')).toBe('up')
  })
  it('allows moving into a vacated tail but detects body and wall collisions', () => {
    const body = [{ x: 1, y: 1 }, { x: 1, y: 2 }, { x: 0, y: 2 }, { x: 0, y: 1 }]
    expect(stepSnake(body, 'left', { x: 3, y: 3 }, 4).dead).toBe(false)
    expect(stepSnake(body, 'down', { x: 3, y: 3 }, 4).dead).toBe(true)
    expect(stepSnake([{ x: 0, y: 0 }], 'up', { x: 3, y: 3 }, 4).dead).toBe(true)
  })
  it('grows on food and finds the last free square or a full-board win', () => {
    const result = stepSnake([{ x: 0, y: 0 }], 'right', { x: 1, y: 0 }, 2)
    expect(result.ate).toBe(true)
    expect(result.body).toHaveLength(2)
    const body = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }]
    expect(freeFood(body, 2, () => .999)).toEqual({ x: 1, y: 1 })
    expect(freeFood([...body, { x: 1, y: 1 }], 2)).toBeNull()
  })
})

describe('number puzzle', () => {
  it('merges each tile once without chain-merging a newly created tile', () => {
    expect(mergeLine([2, 2, 2, 2])).toEqual({ line: [4, 4, 0, 0], score: 8 })
    expect(mergeLine([4, 4, 8, 0])).toEqual({ line: [8, 8, 0, 0], score: 8 })
    expect(mergeLine([0, 2, 0, 2])).toEqual({ line: [4, 0, 0, 0], score: 4 })
  })
  it('moves in both axes and reports unchanged moves', () => {
    const board = [2, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    const up = movePuzzle(board, 'up')
    expect(up.board).toEqual([4, 0, 0, 0, ...Array<number>(12).fill(0)])
    expect(up.score).toBe(4)
    expect(movePuzzle(board, 'left').changed).toBe(false)
    expect(movePuzzle(board, 'down').board[12]).toBe(4)
    expect(movePuzzle(board, 'right').board[3]).toBe(2)
    expect(board[0]).toBe(2)
  })
  it('spawns only on a free cell and distinguishes full from stuck boards', () => {
    const stuck = [2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2]
    expect(puzzleOver(stuck)).toBe(true)
    expect(spawnTile(stuck)).toBe(stuck)
    expect(puzzleOver([4, ...stuck.slice(1)])).toBe(false)
    expect(spawnTile([0, ...stuck.slice(1)], () => 0)[0]).toBe(2)
    expect(puzzleOver([2048, ...Array<number>(15).fill(0)])).toBe(false)
  })
})

describe('typing sprint', () => {
  it('uses correct characters for WPM and all current characters for accuracy', () => {
    expect(typingScore('hello world', 'hello x', 30000)).toEqual({ wpm: 2, accuracy: 86, correct: 6 })
    expect(typingScore('hello', 'hello', 30000)).toEqual({ wpm: 2, accuracy: 100, correct: 5 })
    expect(typingScore('hello', '', 0)).toEqual({ wpm: 0, accuracy: 100, correct: 0 })
  })
  it('clamps a fixed deadline after sleep rather than counting interval ticks', () => {
    expect(sprintRemaining(40000, 10000)).toBe(30000)
    expect(sprintRemaining(40000, 39999)).toBe(1)
    expect(sprintRemaining(40000, 100000)).toBe(0)
  })
})

describe('tic-tac-toe', () => {
  it('recognizes wins and draws and refuses terminal moves', () => {
    const win: Mark[] = ['X', null, 'O', null, 'X', 'O', null, null, 'X']
    expect(ticOutcome(win)).toBe('X')
    expect(computerMove(win)).toBe(-1)
    expect(ticOutcome(['X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', 'X'])).toBe('draw')
    expect(ticOutcome(Array<Mark>(9).fill(null))).toBeNull()
  })
  it('takes a win and blocks an immediate threat', () => {
    expect(computerMove(['O', 'O', null, 'X', 'X', null, 'X', null, null])).toBe(2)
    expect(computerMove(['X', 'X', null, null, 'O', null, null, null, null])).toBe(2)
  })
  it('cannot lose against any sequence of legal player moves', () => {
    function explore(board: Mark[]) {
      expect(ticOutcome(board)).not.toBe('X')
      if (ticOutcome(board)) return
      for (let i = 0; i < board.length; i++) {
        if (board[i]) continue
        const next = [...board]
        next[i] = 'X'
        expect(ticOutcome(next)).not.toBe('X')
        if (ticOutcome(next)) continue
        const reply = computerMove(next)
        expect(next[reply]).toBeNull()
        next[reply] = 'O'
        explore(next)
      }
    }
    explore(Array<Mark>(9).fill(null))
  })
})
