// @vitest-environment jsdom
import { cleanup, createEvent, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useSwipe } from './controls'
import { GamePanel } from './GamePanel'
import { Choice, ResultCard } from './shared'
import type { GameProps } from './shared'

vi.mock('./Battleship', () => ({
  Battleship: ({ mode, onReplay, onActive, onChooseMode }: GameProps) => !mode ?
    <button type="button" onClick={() => onChooseMode?.('solo')}>Against the computer</button> :
    <div>Fleet in {mode} mode
      <button type="button" onClick={() => onActive(true)}>Make a move</button>
      <button type="button" onClick={onReplay}>Play again</button></div>,
}))

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

it('marks the chosen option, explains it with a hint, and reports a new pick', () => {
  const onChange = vi.fn()
  render(<Choice label="Level" value="easy" onChange={onChange}
    options={[{ id: 'easy', label: 'Easy' }, { id: 'clever', label: 'Clever', hint: 'Never blunders' }]} />)
  expect(screen.getByRole('group', { name: 'Level' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Easy' }).getAttribute('aria-pressed')).toBe('true')
  const clever = screen.getByRole('button', { name: 'Clever' })
  expect(clever.getAttribute('aria-pressed')).toBe('false')
  expect(clever.title).toBe('Never blunders')
  expect(clever.getAttribute('type')).toBe('button')
  fireEvent.click(clever)
  expect(onChange).toHaveBeenCalledExactlyOnceWith('clever')
})

it('shows a result with stats and only the actions it was given, without its own live region', () => {
  const onReplay = vi.fn()
  const onExit = vi.fn()
  const view = render(<ResultCard title="Solved" detail="Nicely done." stats={[{ label: 'Moves', value: 9 }]} newBest
    onReplay={onReplay} onExit={onExit}><p>Extra</p></ResultCard>)
  expect(screen.getByRole('heading', { name: 'Solved' })).toBeTruthy()
  expect(view.container.textContent).toContain('Moves9')
  expect(screen.getByText('New personal best')).toBeTruthy()
  expect(screen.getByText('Extra')).toBeTruthy()
  expect(screen.queryByRole('status')).toBeNull()
  expect(document.activeElement).toBe(document.body)
  fireEvent.click(screen.getByRole('button', { name: 'Play again' }))
  fireEvent.click(screen.getByRole('button', { name: 'Arcade' }))
  expect(onReplay).toHaveBeenCalledOnce()
  expect(onExit).toHaveBeenCalledOnce()
  view.rerender(<ResultCard title="Solved" />)
  expect(screen.queryByRole('button')).toBeNull()
  expect(screen.queryByText('New personal best')).toBeNull()
})

it('reads touch and pen swipes past the threshold on the dominant axis, and ignores the mouse', () => {
  const onSwipe = vi.fn()
  function Board() { return <div data-testid="board" className="game-swipe" {...useSwipe(onSwipe)} /> }
  render(<Board />)
  const board = screen.getByTestId('board')
  // jsdom has no PointerEvent, so the pointer fields are defined on a plain event.
  function pointer(type: 'pointerDown' | 'pointerUp' | 'pointerCancel', pointerType: string, x: number, y: number) {
    const event = createEvent[type](board)
    for (const [key, value] of Object.entries({ pointerType, pointerId: 1, clientX: x, clientY: y })) {
      Object.defineProperty(event, key, { value })
    }
    fireEvent(board, event)
  }
  function drag(pointerType: string, x: number, y: number) {
    pointer('pointerDown', pointerType, 100, 100)
    pointer('pointerUp', pointerType, 100 + x, 100 + y)
  }
  drag('mouse', 80, 0)
  drag('touch', 23, -23)
  expect(onSwipe).not.toHaveBeenCalled()
  drag('touch', 24, 10)
  drag('touch', -60, 30)
  drag('pen', 5, -40)
  drag('touch', -30, 50)
  expect(onSwipe.mock.calls).toEqual([['right'], ['left'], ['up'], ['down']])
  onSwipe.mockClear()
  pointer('pointerDown', 'touch', 0, 0)
  pointer('pointerCancel', 'touch', 0, 0)
  pointer('pointerUp', 'touch', 90, 0)
  expect(onSwipe).not.toHaveBeenCalled()
})

it('replays in the same mode without asking, reporting the mode again after the restart', () => {
  const calls: string[] = []
  const confirm = vi.spyOn(window, 'confirm')
  render(<GamePanel game="battleship" bests={{}} onRecord={vi.fn()} onBack={vi.fn()}
    onRestart={() => calls.push('restart')} onMode={mode => calls.push(`mode ${mode}`)} />)
  fireEvent.click(screen.getByRole('button', { name: 'Against the computer' }))
  fireEvent.click(screen.getByRole('button', { name: 'Make a move' }))
  calls.length = 0
  fireEvent.click(screen.getByRole('button', { name: 'Play again' }))
  expect(calls).toEqual(['restart', 'mode solo'])
  expect(screen.getByText('Fleet in solo mode')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Against the computer' })).toBeNull()
  expect(confirm).not.toHaveBeenCalled()
})
