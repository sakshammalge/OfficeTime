// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react'
import { useRef } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HoldButton } from './HoldButton'
import { RetroGame } from './RetroGame'
import type { RetroGameProps } from './RetroGame'
import { SOUND_KEY, useRetroSound } from './sound'
import { retroPalette, useThemeName } from './theme'
import { STEP, useCanvasLoop } from './useCanvasLoop'

beforeEach(() => {
  localStorage.clear()
  delete document.documentElement.dataset.theme
  vi.useFakeTimers()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
})
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

describe('useCanvasLoop', () => {
  function Loop({ running, step, draw = () => {} }: { running: boolean; step: (dt: number) => void; draw?: () => void }) {
    const canvas = useRef<HTMLCanvasElement>(null)
    useCanvasLoop(canvas, { width: 100, height: 50, running, step, draw })
    return <canvas ref={canvas} />
  }

  it('takes fixed steps across re-renders and none while paused', () => {
    const first = vi.fn()
    const second = vi.fn()
    const request = vi.spyOn(window, 'requestAnimationFrame')
    const view = render(<Loop running={false} step={first} />)
    act(() => vi.advanceTimersByTime(500))
    expect(request).not.toHaveBeenCalled()
    view.rerender(<Loop running step={first} />)
    act(() => vi.advanceTimersByTime(500))
    view.rerender(<Loop running step={second} />)
    act(() => vi.advanceTimersByTime(500))
    // One second of frames, less the first frame that only sets the clock.
    const steps = first.mock.calls.length + second.mock.calls.length
    expect(steps).toBeGreaterThan(110)
    expect(steps).toBeLessThanOrEqual(120)
    expect(second.mock.calls.length).toBeGreaterThan(50)
    expect(second).toHaveBeenLastCalledWith(STEP)
    view.rerender(<Loop running={false} step={second} />)
    second.mockClear()
    act(() => vi.advanceTimersByTime(500))
    expect(second).not.toHaveBeenCalled()
  })

  it('clamps a stall so the game never jumps', () => {
    let frame: FrameRequestCallback = () => {}
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => { frame = callback; return 1 })
    const step = vi.fn()
    render(<Loop running step={step} />)
    frame(0)
    frame(5000)
    expect(step).toHaveBeenCalledTimes(12)
  })

  it('scales the backing store and draws a still board on each render', () => {
    const setTransform = vi.fn()
    vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue({ setTransform } as unknown as CanvasRenderingContext2D)
    vi.stubGlobal('devicePixelRatio', 3)
    const draw = vi.fn()
    const view = render(<Loop running={false} step={() => {}} draw={draw} />)
    const canvas = view.container.querySelector('canvas')!
    expect([canvas.width, canvas.height]).toEqual([200, 100])
    expect(setTransform).toHaveBeenLastCalledWith(2, 0, 0, 2, 0, 0)
    const next = vi.fn()
    view.rerender(<Loop running={false} step={() => {}} draw={next} />)
    expect(next).toHaveBeenCalledOnce()
  })
})

describe('useRetroSound', () => {
  function fakeAudio() {
    const oscillator = vi.fn(() => ({ frequency: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, start() {}, stop() {} }))
    const close = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('AudioContext', class {
      state = 'running'
      currentTime = 0
      destination = {}
      resume = () => Promise.resolve()
      close = close
      createGain = () => ({ gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} })
      createOscillator = oscillator
    })
    return { oscillator, close }
  }

  it('is off until toggled, remembers the choice, rate limits and closes', () => {
    const { oscillator, close } = fakeAudio()
    const hook = renderHook(useRetroSound)
    const { play } = hook.result.current
    play('hit')
    expect(oscillator).not.toHaveBeenCalled()
    act(() => hook.result.current.toggle())
    expect(hook.result.current.play).toBe(play)
    expect(localStorage.getItem(SOUND_KEY)).toBe('on')
    play('hit')
    play('hit')
    expect(oscillator).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(40)
    play('hit')
    expect(oscillator).toHaveBeenCalledTimes(2)
    hook.unmount()
    expect(close).toHaveBeenCalledOnce()
    expect(renderHook(useRetroSound).result.current.on).toBe(true)
  })

  it('tolerates blocked storage and missing audio', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    vi.stubGlobal('AudioContext', undefined)
    const hook = renderHook(useRetroSound)
    expect(hook.result.current.on).toBe(false)
    act(() => hook.result.current.toggle())
    expect(hook.result.current.on).toBe(true)
    expect(() => hook.result.current.play('win')).not.toThrow()
  })
})

describe('RetroGame', () => {
  function shell(props: Partial<RetroGameProps> = {}) {
    return <RetroGame metrics={[{ label: 'Score', value: 7 }]} status="Ready when you are." phase="ready" overlay={{ title: 'GET SET', hint: 'Tap to start' }}
      canvas={{ width: 300, height: 400, ref: null, label: 'Playfield' }} sound={{ on: false, toggle: () => {} }} onToggle={() => {}}
      controls={<span>pad</span>} result={<span>summary</span>} {...props} />
  }

  it('focuses the board and offers start, pause and sound', () => {
    const onToggle = vi.fn()
    const onKeyDown = vi.fn()
    const view = render(shell({ onToggle, stage: { onKeyDown } }))
    const board = screen.getByRole('group', { name: 'Playfield' })
    expect(document.activeElement).toBe(board)
    expect(screen.getByRole('status').textContent).toBe('Ready when you are.')
    expect(screen.getByRole('button', { name: 'Sound off' }).getAttribute('aria-pressed')).toBe('false')
    const overlay = screen.getByRole('button', { name: /GET SET/ })
    fireEvent.keyDown(overlay, { key: ' ' })
    expect(onKeyDown).not.toHaveBeenCalled()
    fireEvent.keyDown(board, { key: ' ' })
    expect(onKeyDown).toHaveBeenCalledOnce()
    fireEvent.click(overlay)
    fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    expect(onToggle).toHaveBeenCalledTimes(2)
    view.rerender(shell({ phase: 'running' }))
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /GET SET/ })).toBeNull()
    expect(screen.queryByText('summary')).toBeNull()
    view.rerender(shell({ phase: 'over' }))
    // The last moment of the run is seen before the results take over.
    act(() => { vi.advanceTimersByTime(900) })
    expect(screen.getByText('summary')).toBeTruthy()
    expect(screen.queryByText('pad')).toBeNull()
  })

  it('reports one press and one release from a hold button', () => {
    const onPress = vi.fn()
    const onRelease = vi.fn()
    const view = render(<HoldButton label="Left" onPress={onPress} onRelease={onRelease}>←</HoldButton>)
    const left = screen.getByRole('button', { name: 'Left' })
    fireEvent.pointerDown(left)
    fireEvent.pointerUp(left)
    fireEvent.lostPointerCapture(left)
    fireEvent.keyDown(left, { key: ' ' })
    fireEvent.keyDown(left, { key: ' ', repeat: true })
    fireEvent.blur(left)
    expect([onPress.mock.calls.length, onRelease.mock.calls.length]).toEqual([2, 2])
    fireEvent.pointerDown(left)
    view.unmount()
    expect(onRelease).toHaveBeenCalledTimes(3)
  })
})

it('follows the page theme', async () => {
  const hook = renderHook(useThemeName)
  expect(hook.result.current).toBe('anime')
  await act(async () => { document.documentElement.dataset.theme = 'office' })
  expect(hook.result.current).toBe('office')
  expect(retroPalette(hook.result.current).glow).toBe(false)
})
