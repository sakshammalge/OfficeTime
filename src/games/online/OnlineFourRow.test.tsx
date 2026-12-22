// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { OnlineFourRow } from './OnlineFourRow'
import { fourrow, room } from './test-rooms'

afterEach(cleanup)

const column = (n: number) => screen.getByRole('button', { name: new RegExp(`^Column ${n},`) })
const drop = (n: number) => act(() => { fireEvent.click(column(n)) })
const base = { room: room({ game: 'fourrow', match: 3 }), busy: false, live: true }
const cells = (filled: Record<number, number>) => Array.from({ length: 42 }, (_, i) => filled[i] ?? null)

describe('OnlineFourRow', () => {
  it('sends the drop with the match and seq, and stays quiet when you may not play', () => {
    const send = vi.fn(() => true)
    const view = fourrow({ seq: 4 })
    const { rerender } = render(<OnlineFourRow {...base} view={view} send={send} />)
    expect(screen.getByRole('heading').textContent).toBe('Your turn')
    drop(5)
    expect(send.mock.calls).toEqual([[{ type: 'drop', match: 3, seq: 4, column: 4 }]])
    for (const props of [{ view: { ...view, turn: 1 } }, { view, busy: true }, { view, live: false }]) {
      rerender(<OnlineFourRow {...base} {...props} send={send} />)
      drop(5)
      act(() => { fireEvent.keyDown(column(5), { key: '2' }) })
      expect(column(5).getAttribute('aria-disabled')).toBe('true')
    }
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('gives the starter the first disc, and reads out the friend\'s move', () => {
    render(<OnlineFourRow {...base} view={fourrow({ first: 1, turn: 0, cells: cells({ 38: 1 }), last: 38 })} send={vi.fn()} />)
    expect(screen.getByRole('status').textContent).toBe('Sam dropped in column 4. Your move.')
    expect(document.querySelector('[data-cell="38"] .fr-disc-0')).toBeTruthy()
    expect(document.querySelector('[data-cell="31"] .fr-disc-1')).toBeTruthy() // your ghost
  })

  it('shows the winning line at the end, and none after a forfeit', () => {
    const send = vi.fn()
    const won = cells({ 35: 0, 36: 0, 37: 0, 38: 0 })
    const { rerender } = render(<OnlineFourRow {...base} view={fourrow({ stage: 'over', turn: null, cells: won, last: 38, line: [35, 36, 37, 38] })} send={send} />)
    expect(document.querySelectorAll('.is-won')).toHaveLength(4)
    expect(screen.getByRole('status').textContent).toBe('You dropped in column 4. Four in a row.')
    drop(1)
    expect(send).not.toHaveBeenCalled()
    rerender(<OnlineFourRow {...base} view={fourrow({ stage: 'over', turn: null, cells: cells({ 35: 0 }), last: 35 })} send={send} />)
    expect(document.querySelectorAll('.is-won')).toHaveLength(0)
    expect(screen.getByRole('status').textContent).toContain('The match ended early.')
  })
})
