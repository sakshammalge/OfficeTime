// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Maze } from './Maze'

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  vi.spyOn(Math, 'random').mockReturnValue(0.99)
})
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks() })

function setup() {
  const props = { bests: { mazeScore: 5 }, onRecord: vi.fn(), onActive: vi.fn(), onComplete: vi.fn(), onActivity: vi.fn(), onReplay: vi.fn(), onExit: vi.fn() }
  const view = render(<Maze {...props} />)
  const board = screen.getByRole('group', { name: /Maze Chase playfield/ })
  const actions = () => props.onActivity.mock.calls.map(call => call[0].action)
  const score = () => Number(screen.getAllByText('Score')[0].nextElementSibling!.textContent)
  return { ...props, view, board, actions, score }
}
const wait = (seconds: number) => act(() => { vi.advanceTimersByTime(seconds * 1000) })

it('starts on a direction key, steers, and pauses when the board loses focus', () => {
  const game = setup()
  expect(game.onActive).toHaveBeenLastCalledWith(false)
  fireEvent.keyDown(game.board, { key: 'p' })
  expect(game.actions()).toEqual([])
  fireEvent.keyDown(game.board, { key: 'ArrowLeft' })
  expect(game.onActive).toHaveBeenLastCalledWith(true)
  wait(3)
  expect(game.score()).toBeGreaterThan(30)
  fireEvent.blur(game.board)
  const paused = game.score()
  wait(3)
  expect(game.score()).toBe(paused)
  expect(screen.getByRole('status').textContent).toMatch(/Paused/)
  fireEvent.keyDown(game.board, { key: ' ', code: 'Space' })
  fireEvent.keyDown(game.board, { key: 'p' })
  expect(game.actions()).toEqual(['start', 'pause', 'resume', 'pause'])
})

it('turns again during one drag without lifting', () => {
  const game = setup()
  const touch = { pointerId: 1, pointerType: 'touch' }
  fireEvent.pointerDown(game.board, { ...touch, clientX: 200, clientY: 200 })
  fireEvent.pointerMove(game.board, { ...touch, clientX: 170, clientY: 200 })
  wait(2.4)
  const first = game.score()
  expect(first).toBeGreaterThan(0)
  fireEvent.pointerMove(game.board, { ...touch, clientX: 170, clientY: 160 })
  wait(1.5)
  expect(game.score()).toBeGreaterThan(first)
  expect(game.actions()).toEqual(['start'])
})

it('records a finished run exactly once', () => {
  const game = setup()
  fireEvent.click(screen.getByRole('button', { name: 'Start' }))
  // Standing still, the villains find the hero three times over.
  for (let i = 0; i < 60 && !game.onComplete.mock.calls.length; i++) wait(5)
  wait(5)
  expect(game.onRecord).toHaveBeenCalledTimes(1)
  expect(game.onRecord).toHaveBeenCalledWith('mazeScore', game.score(), 'max')
  expect(game.onComplete.mock.calls).toEqual([['loss']])
  expect(game.onActive).toHaveBeenLastCalledWith(false)
  expect(screen.getByText('Villains bumped')).toBeTruthy()
  // The results have taken the board's place; Space on their focused heading still starts again.
  const heading = screen.getByRole('heading', { name: 'Run over' })
  expect(document.activeElement).toBe(heading)
  wait(1)
  fireEvent.keyDown(heading, { key: ' ', code: 'Space' })
  expect(game.onReplay).toHaveBeenCalledOnce()
})
