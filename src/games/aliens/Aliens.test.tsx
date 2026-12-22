// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { GameProps } from '../shared'
import { Aliens } from './Aliens'

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  // Fixed rolls: the gremlins drop on the parked ship the same way every time.
  vi.spyOn(Math, 'random').mockReturnValue(0.2)
})
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks() })

function setup() {
  const props = { bests: {}, onRecord: vi.fn(), onActive: vi.fn(), onComplete: vi.fn(), onActivity: vi.fn(), onReplay: vi.fn(), onExit: vi.fn() } satisfies GameProps
  const view = render(<Aliens {...props} />)
  const board = screen.getByRole('group', { name: /Alien Waves playfield/ })
  const actions = () => props.onActivity.mock.calls.map(call => call[0].action)
  return { props, view, board, actions }
}
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
const phase = (board: HTMLElement) => board.getAttribute('data-phase')
const score = () => Number(screen.getAllByText('Score')[0].nextElementSibling!.textContent)

it('starts and fires from the keyboard, pauses when the window loses focus and resumes', () => {
  const { props, board, actions } = setup()
  expect(phase(board)).toBe('ready')
  fireEvent.keyDown(board, { key: ' ' })
  fireEvent.keyUp(board, { key: ' ' })
  expect(phase(board)).toBe('running')
  expect(props.onActive).toHaveBeenLastCalledWith(true)
  // Step out from under the middle divider, then keep firing.
  fireEvent.keyDown(board, { key: 'a' })
  wait(280)
  fireEvent.keyUp(board, { key: 'a' })
  fireEvent.keyDown(board, { key: ' ' })
  wait(3000)
  expect(score()).toBeGreaterThan(0)
  fireEvent.blur(window)
  expect(phase(board)).toBe('paused')
  expect(screen.getByRole('status').textContent).toBe('Paused while you were away.')
  const frozen = score()
  wait(2000)
  expect(score()).toBe(frozen)
  fireEvent.keyDown(board, { key: 'p' })
  expect(phase(board)).toBe('running')
  expect(actions()).toEqual(['start', 'pause', 'resume'])
})

it('records a finished run exactly once and lets the page know it is over', () => {
  const { props, view, board } = setup()
  fireEvent.click(screen.getByRole('button', { name: '▶ Start' }))
  for (let i = 0; i < 40 && phase(board) !== 'over'; i++) wait(5000)
  expect(phase(board)).toBe('over')
  wait(5000)
  expect(props.onRecord).toHaveBeenCalledExactlyOnceWith('aliensScore', score(), 'max')
  expect(props.onComplete).toHaveBeenCalledExactlyOnceWith('loss')
  expect(props.onActive).toHaveBeenLastCalledWith(false)
  expect(screen.getByText('Accuracy')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Play again' }))
  expect(props.onReplay).toHaveBeenCalledOnce()
  view.unmount()
  expect(props.onRecord).toHaveBeenCalledOnce()
})

it('releases the page on unmount mid-run', () => {
  const { props, view } = setup()
  fireEvent.click(screen.getByRole('button', { name: '▶ Start' }))
  view.unmount()
  expect(props.onActive).toHaveBeenLastCalledWith(false)
  expect(props.onComplete).not.toHaveBeenCalled()
})
