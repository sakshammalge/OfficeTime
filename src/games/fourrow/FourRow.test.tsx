// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FourRow } from './FourRow'

// The computer always takes the rightmost open column here, so games are scripted.
vi.mock('./ai', () => ({
  chooseColumn: (cells: (number | null)[]) => [6, 5, 4, 3, 2, 1, 0].find(column => cells[column] === null) ?? -1,
}))

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { cleanup(); vi.useRealTimers() })

const column = (n: number) => screen.getByRole('button', { name: new RegExp(`^Column ${n},`) })
const drop = (n: number) => act(() => { fireEvent.click(column(n)) })
const think = () => act(() => { vi.advanceTimersByTime(500) })
const status = () => screen.getByRole('status').textContent
const key = (name: string, extra = {}) => act(() => { fireEvent.keyDown(document.activeElement!, { key: name, ...extra }) })
const props = () => ({ bests: {}, onRecord: vi.fn(), onActive: vi.fn(), onComplete: vi.fn(), onReplay: vi.fn(), onExit: vi.fn() })

describe('FourRow against the computer', () => {
  it('records a win exactly once and lets the computer start the replay', () => {
    const spies = props()
    const view = render(<FourRow {...spies} mode="solo" />)
    for (let i = 0; i < 4; i++) { drop(1); think() }
    expect(status()).toBe('Four in a row! You beat Clever.')
    view.rerender(<FourRow {...spies} mode="solo" onComplete={spies.onComplete} />)
    // The result takes the board's place, so no more discs can be dropped.
    expect(screen.queryByRole('button', { name: /^Column / })).toBeNull()
    think()
    expect(spies.onRecord.mock.calls).toEqual([['fourWinsClever', 1, 'add']])
    expect(spies.onComplete.mock.calls).toEqual([['win']])
    expect(spies.onActive).toHaveBeenLastCalledWith(false)
    act(() => { fireEvent.click(screen.getByRole('button', { name: 'Play again' })) })
    expect(spies.onReplay).toHaveBeenCalledOnce()
    view.unmount()
    render(<FourRow {...spies} mode="solo" />)
    expect(status()).toBe('The computer starts this one.')
    think()
    expect(column(7).getAttribute('aria-label')).toBe('Column 7, 1 disc')
    expect(spies.onActive).toHaveBeenLastCalledWith(false)
  })

  it('undoes your move with the reply, three times at most, and never on Expert', () => {
    render(<FourRow {...props()} mode="solo" />)
    // The previous test left the computer to start.
    think()
    const undo = () => screen.getByRole('button', { name: /undo/i }) as HTMLButtonElement
    expect(undo().disabled).toBe(true)
    for (let left = 3; left > 0; left--) {
      drop(1)
      // The level is chosen on the setup screen, so it cannot change during a game.
      expect(screen.queryByRole('button', { name: 'Expert' })).toBeNull()
      think()
      expect(undo().textContent).toBe(`Undo (${left} left)`)
      act(() => { fireEvent.click(undo()) })
      expect(column(1).getAttribute('aria-label')).toBe('Column 1, 0 discs')
      expect(column(7).getAttribute('aria-label')).toBe('Column 7, 1 disc')
    }
    drop(1)
    think()
    expect(undo().disabled).toBe(true)
  })

  it('has no undo on Expert', () => {
    const spies = { ...props(), onChooseMode: vi.fn() }
    const view = render(<FourRow {...spies} />)
    act(() => { fireEvent.click(screen.getByRole('button', { name: 'Expert' })) })
    act(() => { fireEvent.click(screen.getByRole('button', { name: 'Start game' })) })
    expect(spies.onChooseMode).toHaveBeenCalledExactlyOnceWith('solo')
    view.rerender(<FourRow {...spies} mode="solo" />)
    think()
    drop(1)
    think()
    expect((screen.getByRole('button', { name: 'No undo on Expert' }) as HTMLButtonElement).disabled).toBe(true)
  })
})

describe('FourRow pass and play', () => {
  it('plays from the keyboard and ignores held keys and shortcuts', () => {
    render(<FourRow {...props()} mode="duo" />)
    act(() => column(4).focus())
    key('ArrowLeft')
    expect(document.activeElement).toBe(column(3))
    key('ArrowDown')
    expect(column(3).getAttribute('aria-label')).toBe('Column 3, 1 disc')
    key('ArrowDown', { repeat: true })
    key('5', { ctrlKey: true })
    expect(column(3).getAttribute('aria-label')).toBe('Column 3, 1 disc')
    for (let i = 0; i < 5; i++) key('3')
    expect(column(3).getAttribute('aria-label')).toBe('Column 3, full')
    key('3')
    key('7')
    expect(status()).toBe('Player 1 dropped in column 7. Player 2 to move.')
  })

  it('uses the names, keeps a tally and lets the loser start', () => {
    const spies = props()
    const view = render(<FourRow {...spies} mode="duo" />)
    act(() => { fireEvent.change(screen.getByLabelText('Player 2 name'), { target: { value: 'Sam' } }) })
    for (const n of [1, 2, 1, 2, 1, 2, 1]) drop(n)
    expect(status()).toBe('Player 1 lines up four.')
    expect(screen.queryByRole('button', { name: /^Column / })).toBeNull()
    expect(spies.onComplete.mock.calls).toEqual([['player-1-win']])
    expect(spies.onRecord).not.toHaveBeenCalled()
    expect(screen.getByText('Sam starts the next game.')).toBeTruthy()
    view.unmount()
    render(<FourRow {...spies} mode="duo" />)
    expect(status()).toBe('Sam to move.')
    expect(screen.getAllByTitle('Games won').map(item => item.textContent)).toEqual(['1', '0'])
  })
})
