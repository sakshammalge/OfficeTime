// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Memory } from './Memory'
import { Puzzle } from './Puzzle'
import { Snake } from './Snake'
import {
  BONUS_POINTS, BONUS_TICKS, advanceSnake, memorySizes, memoryStars, movePuzzle,
  movePuzzleTiles, queueTurns, snakeSpeeds,
} from './rules'
import type { Direction, SnakeRun } from './rules'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let container: HTMLDivElement
let root: Root
beforeEach(() => {
  vi.useFakeTimers()
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})
afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.useRealTimers()
  vi.restoreAllMocks()
})
const props = () => ({ bests: {}, onRecord: vi.fn(), onActive: vi.fn(), onComplete: vi.fn(), onReplay: vi.fn() })
const click = (element: HTMLElement) => act(() => element.click())
const button = (text: string) => Array.from(container.querySelectorAll('button')).find(b => b.textContent?.includes(text))!
const key = (element: Element, name: string) => act(() => {
  element.dispatchEvent(new KeyboardEvent('keydown', { key: name, code: name === ' ' ? 'Space' : name, bubbles: true, cancelable: true }))
})

describe('snake rules', () => {
  const run = (extra: Partial<SnakeRun> = {}): SnakeRun =>
    ({ body: [{ x: 2, y: 2 }, { x: 1, y: 2 }], food: { x: 3, y: 2 }, bonus: null, score: 0, eaten: 0, ...extra })
  it('drops a bonus after every fifth snack, away from the snake and food', () => {
    expect(advanceSnake(run({ eaten: 3 }), 'right', 8).bonus).toBeNull()
    const next = advanceSnake(run({ eaten: 4 }), 'right', 8, () => 0)
    expect(next.bonus?.ticks).toBe(BONUS_TICKS)
    expect([...next.body, next.food]).not.toContainEqual({ x: next.bonus!.x, y: next.bonus!.y })
    expect(next.score).toBe(10)
  })
  it('scores the bonus without growing and lets it expire', () => {
    const got = advanceSnake(run({ food: { x: 7, y: 7 }, bonus: { x: 3, y: 2, ticks: 5 } }), 'right', 8)
    expect(got).toMatchObject({ gotBonus: true, score: BONUS_POINTS, bonus: null, eaten: 0 })
    expect(got.body).toHaveLength(2)
    let state = run({ food: { x: 7, y: 7 }, bonus: { x: 0, y: 0, ticks: 2 } })
    state = advanceSnake(state, 'right', 8)
    expect(state.bonus?.ticks).toBe(1)
    expect(advanceSnake(state, 'right', 8).bonus).toBeNull()
  })
  it('buffers two turns, checking each against the one before', () => {
    expect(queueTurns('right', [], 'left')).toEqual([])
    expect(queueTurns('right', [], 'up')).toEqual(['up'])
    expect(queueTurns('right', ['up'], 'down')).toEqual(['up'])
    expect(queueTurns('right', ['up'], 'left')).toEqual(['up', 'left'])
    expect(queueTurns('right', ['up', 'left'], 'down')).toEqual(['up', 'left'])
    expect(snakeSpeeds.classic).toEqual({ ms: 140, key: 'snakeScore' })
  })
})

describe('tile movements', () => {
  it('always agrees with movePuzzle', () => {
    let seed = 7
    const random = () => (seed = seed * 48271 % 2147483647) / 2147483647
    for (let n = 0; n < 500; n++) {
      const board = Array.from({ length: 16 }, () => [0, 0, 2, 2, 4, 8][Math.floor(random() * 6)])
      for (const direction of ['left', 'right', 'up', 'down'] as Direction[]) {
        const moves = movePuzzleTiles(board, direction)
        const result = Array<number>(16).fill(0)
        for (const move of moves) result[move.to] += move.value
        expect(result).toEqual(movePuzzle(board, direction).board)
        expect(moves.map(move => move.from).sort((a, b) => a - b)).toEqual(board.flatMap((v, i) => v ? [i] : []))
        expect(moves.filter(m => m.merged).reduce((sum, m) => sum + m.value * 2, 0)).toBe(movePuzzle(board, direction).score)
      }
    }
  })
})

describe('2048 undo', () => {
  it('restores board and score at most three times', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const callbacks = props()
    act(() => root.render(<Puzzle {...callbacks} />))
    const board = container.querySelector('.game-puzzle')!
    const values = () => Array.from(board.children).map(tile => tile.textContent).join()
    const score = () => container.querySelector('.stat-card-value')!.textContent
    expect(button('Undo (3 left)').disabled).toBe(true)
    const seen: string[] = []
    for (const name of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) {
      seen.push(`${values()}|${score()}`)
      key(board, name)
      expect(`${values()}|${score()}`).not.toBe(seen.at(-1))
    }
    for (let i = 3; i > 0; i--) {
      click(button('Undo'))
      expect(`${values()}|${score()}`).toBe(seen[i])
    }
    expect(button('Undo (0 left)').disabled).toBe(true)
    expect(callbacks.onRecord).toHaveBeenCalledWith('puzzleTile', expect.any(Number), 'max')
    expect(container.querySelectorAll('.boards-tile:not(.boards-tile-ghost)')).toHaveLength(values().split(',').filter(Boolean).length)
  })
})

describe('memory sizes', () => {
  it('uses separate record keys and keeps the classic ones', () => {
    expect(memorySizes.classic).toMatchObject({ pairs: 8, moves: 'memoryMoves', time: 'memoryTime' })
    expect([memoryStars(12, 8), memoryStars(18, 8), memoryStars(19, 8)]).toEqual([3, 2, 1])
  })
  it.each([['quick', 'Quick', 6], ['big', 'Big', 12]] as const)('plays a %s board', (size, label, pairs) => {
    vi.spyOn(Math, 'random').mockReturnValue(.999)
    const callbacks = props()
    act(() => root.render(<Memory {...callbacks} />))
    click(button(label))
    const cards = () => Array.from(container.querySelectorAll<HTMLButtonElement>('.game-memory-card'))
    expect(cards()).toHaveLength(pairs * 2)
    expect(container.querySelector('.game-memory')!.textContent).not.toContain('Starlight')
    for (let i = 0; i < pairs; i++) { click(cards()[i]); click(cards()[i + pairs]) }
    expect(container.querySelector('[role="status"]')!.textContent).toContain(`All ${pairs} pairs`)
    expect(callbacks.onRecord).toHaveBeenCalledWith(memorySizes[size].moves, pairs, 'min')
    expect(callbacks.onRecord).toHaveBeenCalledWith(memorySizes[size].time, expect.any(Number), 'max')
    // The last pair stays in view for a moment before the results.
    act(() => { vi.advanceTimersByTime(900) })
    expect(container.textContent).toContain('New personal best')
    expect(container.querySelector('[aria-label="3 of 3 stars"]')).not.toBeNull()
    click(button('Classic'))
    expect(callbacks.onReplay).toHaveBeenCalledOnce()
  })
})

describe('snake play', () => {
  it('starts from an arrow key, records per speed and replays with Enter', () => {
    const callbacks = props()
    act(() => root.render(<Snake {...callbacks} />))
    const board = container.querySelector('.game-snake')!
    expect(document.activeElement).toBe(board)
    click(button('Turbo'))
    const head = () => Array.from(board.querySelectorAll('.game-snake-cell')).indexOf(board.querySelector('.game-snake-head')!)
    key(board, 'ArrowUp')
    act(() => vi.advanceTimersByTime(95))
    expect(head()).toBe(7 * 16 + 7)
    act(() => vi.advanceTimersByTime(95 * 20))
    expect(callbacks.onComplete).toHaveBeenCalledExactlyOnceWith('loss')
    expect(callbacks.onRecord).toHaveBeenCalledWith('snakeScoreTurbo', expect.any(Number), 'max')
    key(board, 'Enter')
    expect(callbacks.onReplay).toHaveBeenCalledOnce()
  })
})
