// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Bricks } from './Bricks'

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  vi.spyOn(Math, 'random').mockReturnValue(.9)
})
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks() })

function setup() {
  const props = { bests: {}, onRecord: vi.fn(), onActive: vi.fn(), onComplete: vi.fn(), onActivity: vi.fn() }
  render(<Bricks {...props} />)
  return props
}
const board = () => screen.getByRole('group', { name: /Brick Breaker board/ })
const status = () => screen.getByRole('status').textContent
const space = () => fireEvent.keyDown(board(), { key: ' ', code: 'Space' })
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
const actions = (props: ReturnType<typeof setup>) => props.onActivity.mock.calls.map(([event]) => event.action)

describe('Bricks', () => {
  it('starts, launches with Space or a click, and pauses without a click doing so', () => {
    const props = setup()
    space()
    expect(props.onActive).toHaveBeenLastCalledWith(true)
    expect(status()).toContain('to launch')
    // A click serves the waiting ball.
    fireEvent.pointerDown(board(), { pointerId: 1, button: 0 })
    fireEvent.pointerUp(board(), { pointerId: 1 })
    expect(status()).toContain('Keep the ball in play')
    fireEvent.pointerDown(board(), { pointerId: 2, button: 0 })
    fireEvent.pointerUp(board(), { pointerId: 2 })
    expect(board().dataset.phase).toBe('running')
    space()
    expect(board().dataset.phase).toBe('paused')
    fireEvent.keyDown(board(), { key: 'p', code: 'KeyP' })
    expect(board().dataset.phase).toBe('running')
    expect(actions(props)).toEqual(['start', 'pause', 'resume'])
  })

  it('pauses when the window loses focus', () => {
    setup()
    space()
    space()
    fireEvent.blur(window)
    expect(board().dataset.phase).toBe('paused')
    expect(status()).toContain('Paused')
  })

  it('records and completes exactly once when the last ball is lost', () => {
    const props = setup()
    space()
    for (let i = 0; i < 40 && board().dataset.phase !== 'over'; i++) {
      // Serve, then run the paddle into the corner and let the ball drop.
      if (status()!.includes('to launch')) space()
      fireEvent.keyDown(board(), { key: 'ArrowLeft' })
      wait(5000)
    }
    expect(board().dataset.phase).toBe('over')
    wait(2000)
    expect(props.onRecord).toHaveBeenCalledExactlyOnceWith('bricksScore', expect.any(Number), 'max')
    expect(props.onComplete).toHaveBeenCalledExactlyOnceWith('loss')
    expect(props.onActive).toHaveBeenLastCalledWith(false)
    expect(screen.getByRole('heading', { name: 'Out of balls' })).toBeTruthy()
  })
})
