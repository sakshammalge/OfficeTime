// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { OnlineHangman } from './OnlineHangman'
import { hangman, room } from './test-rooms'

beforeAll(() => { HTMLElement.prototype.scrollIntoView = vi.fn() })
afterEach(() => { cleanup(); vi.useRealTimers() })

const button = (name: string | RegExp) => screen.getByRole('button', { name }) as HTMLButtonElement
const click = (name: string | RegExp) => act(() => { fireEvent.click(button(name)) })
const type = (letter: string) => act(() => { fireEvent.keyDown(document.activeElement!, { key: letter }) })
const base = { room: room({ game: 'hangman' }), busy: false, live: true }
const letter = (value: string, turn = 1) => ({ type: 'letter', match: 1, turn, letter: value })
const input = () => screen.getByLabelText('Secret word or phrase') as HTMLInputElement

describe('OnlineHangman', () => {
  it('lets the setter enter a validated secret that survives a refused send', () => {
    const send = vi.fn(() => false)
    const view = hangman({ stage: 'setting', setter: 0, setterName: 'Alex', mask: [], progress: [{ seat: 1, status: 'playing', wrong: 0 }] })
    const { rerender } = render(<OnlineHangman {...base} view={view} send={send} />)
    expect(input().type).toBe('password')
    act(() => { fireEvent.change(input(), { target: { value: '7' } }) })
    click('Lock in secret')
    expect(screen.getByRole('alert').textContent).toContain('2-50 English letters')
    expect(send).not.toHaveBeenCalled()
    act(() => { fireEvent.change(input(), { target: { value: ' ice  cream ' } }) })
    click('Show secret')
    click('Lock in secret')
    expect(send).toHaveBeenCalledWith({ type: 'word', match: 1, seq: 1, word: 'ICE CREAM' })
    rerender(<OnlineHangman {...base} view={{ ...view, seq: 2 }} send={send} />)
    expect(input().value).toBe(' ice  cream ')
    rerender(<OnlineHangman {...base} live={false} view={view} send={send} />)
    expect(button('Lock in secret').disabled).toBe(true)
  })

  it('shows the setter progress without letters and confirms a skip', () => {
    const send = vi.fn(() => true)
    render(<OnlineHangman {...base} view={hangman({ setter: 0, word: 'CAT', progress: [{ seat: 1, status: 'playing', wrong: 2 }] })} send={send} />)
    expect(screen.getByRole('list', { name: 'Guesser progress' }).textContent).toBe('Sam2 of 6 wrong, playing')
    expect(screen.queryByRole('button', { name: /Guess/ })).toBeNull()
    click('Skip this word')
    expect(send).not.toHaveBeenCalled()
    click('Yes, skip it')
    expect(send).toHaveBeenCalledWith({ type: 'skip', match: 1, seq: 1 })
  })

  it('queues letters while busy, sends each once and in order, and drops them on a new turn', () => {
    const send = vi.fn(() => true)
    const view = hangman()
    const props = { ...base, send }
    const { rerender } = render(<OnlineHangman {...props} view={view} />)
    type('a')
    expect(send.mock.calls).toEqual([[letter('A')]])
    rerender(<OnlineHangman {...props} busy view={view} />)
    type('b')
    click('Guess C')
    type('a')
    expect(send).toHaveBeenCalledTimes(1)
    expect(button('Guess B').disabled).toBe(true)
    // Somebody else's move arrives while ours is still pending.
    rerender(<OnlineHangman {...props} busy view={{ ...view, seq: 2 }} />)
    expect(send).toHaveBeenCalledTimes(1)
    rerender(<OnlineHangman {...props} view={{ ...view, guesses: ['A'], wrong: ['A'] }} />)
    expect(send.mock.calls).toEqual([[letter('A')], [letter('B')]])
    rerender(<OnlineHangman {...props} busy view={{ ...view, guesses: ['A'], wrong: ['A'] }} />)
    rerender(<OnlineHangman {...props} view={{ ...view, turn: 2, guesses: [] }} />)
    expect(send).toHaveBeenCalledTimes(2)
    expect(button('Guess C').disabled).toBe(false)
  })

  it('keeps a letter whose send was refused, and returns one the server turned down', () => {
    const send = vi.fn(() => false)
    const view = hangman()
    const { rerender } = render(<OnlineHangman {...base} view={view} send={send} />)
    type('a')
    send.mockReturnValue(true)
    const next = { ...view }
    rerender(<OnlineHangman {...base} view={next} send={send} />)
    expect(send.mock.calls).toEqual([[letter('A')], [letter('A')]])
    rerender(<OnlineHangman {...base} busy view={next} send={send} />)
    // An error ends the wait and leaves the view as it was.
    rerender(<OnlineHangman {...base} view={next} send={send} />)
    expect(button('Guess A').disabled).toBe(false)
    expect(send).toHaveBeenCalledTimes(2)
    rerender(<OnlineHangman {...base} live={false} view={view} send={send} />)
    expect(button('Guess A').disabled).toBe(true)
  })

  it('does not give a letter back when somebody else moves first', () => {
    const send = vi.fn(() => true)
    const view = hangman()
    const { rerender } = render(<OnlineHangman {...base} view={view} send={send} />)
    type('a')
    rerender(<OnlineHangman {...base} busy view={view} send={send} />)
    type('b')
    const other = { ...view, seq: 2 }
    rerender(<OnlineHangman {...base} view={other} send={send} />)
    expect(button('Guess A').disabled).toBe(true)
    expect(send).toHaveBeenCalledTimes(1)
    rerender(<OnlineHangman {...base} view={{ ...other, guesses: ['A'] }} send={send} />)
    expect(send.mock.calls).toEqual([[letter('A')], [letter('B')]])
  })

  it('never needs the word to draw the board, lost or waiting', () => {
    const view = hangman({ mask: ['C', '_', '_'], guesses: ['C'], progress: [{ seat: 0, status: 'out', wrong: 6 }] })
    const { rerender, container } = render(<OnlineHangman {...base} view={view} send={vi.fn()} />)
    expect(screen.getByRole('heading', { name: 'Out of guesses' })).toBeTruthy()
    expect(container.textContent).not.toContain('Answer:')
    expect(screen.getAllByLabelText('Hidden letter')).toHaveLength(2)
    rerender(<OnlineHangman {...base} view={{ ...view, progress: [{ seat: 0, status: 'waiting', wrong: 0 }] }} send={vi.fn()} />)
    expect(screen.getByRole('status').textContent).toBe('You will guess from the next word.')
    rerender(<OnlineHangman {...base} view={hangman({ stage: 'setting', mask: [] })} send={vi.fn()} />)
    expect(screen.getByRole('status').textContent).toBe('Waiting for Sam to lock in a secret.')
  })

  it('reveals the word with a countdown, then recaps', () => {
    vi.useFakeTimers()
    const view = hangman({ stage: 'reveal', word: 'CAT', nextMs: 7000, progress: [{ seat: 0, status: 'solved', wrong: 1 }] })
    const { rerender } = render(<OnlineHangman {...base} view={view} send={vi.fn()} />)
    expect(screen.getByText('CAT')).toBeTruthy()
    expect(screen.getByRole('status').textContent).toBe('Solved by you.')
    expect(screen.getByText('Next word in 7 s')).toBeTruthy()
    act(() => { vi.advanceTimersByTime(3000) })
    expect(screen.getByText('Next word in 4 s')).toBeTruthy()
    rerender(<OnlineHangman {...base} view={hangman({ stage: 'over', recap: [{ word: 'CAT', setterName: 'Sam', solvedBy: ['Alex'] }] })} send={vi.fn()} />)
    expect(screen.getByText('solved by Alex')).toBeTruthy()
    expect(screen.getByText('1 point')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })
})
