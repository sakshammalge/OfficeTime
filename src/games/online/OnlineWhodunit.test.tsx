// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { OnlineWhodunit } from './OnlineWhodunit'
import { room, whodunit } from './test-rooms'

beforeAll(() => { HTMLElement.prototype.scrollIntoView = vi.fn() })
afterEach(() => { cleanup(); vi.restoreAllMocks(); window.sessionStorage.clear() })

const button = (name: string | RegExp) => screen.getByRole('button', { name }) as HTMLButtonElement
const click = (name: string | RegExp) => act(() => { fireEvent.click(button(name)) })
const base = { room: room({ game: 'whodunit' }), busy: false, live: true }
const field = () => screen.getByLabelText('Your question') as HTMLInputElement
const order = () => Array.from(document.querySelectorAll('.game-star strong'), item => item.textContent)
const asking = whodunit({ stage: 'asking', turn: 0, yourSecret: 'Penny', seq: 4 })

describe('OnlineWhodunit', () => {
  it('picks a secret on a board whose order comes from the seed', () => {
    const send = vi.fn(() => true)
    const first = render(<OnlineWhodunit {...base} view={whodunit()} send={send} />)
    const seen = order()
    expect(seen).toHaveLength(40)
    click('Select Penny')
    click('Lock in my secret star')
    expect(send).toHaveBeenCalledWith({ type: 'pick', match: 1, candidate: 'Penny' })
    first.rerender(<OnlineWhodunit {...base} view={whodunit({ yourSecret: 'Penny' })} send={send} />)
    expect(screen.getByRole('status').textContent).toBe('Waiting for Sam to pick.')
    expect(document.querySelector('.room-secret')!.textContent).toContain('Penny')
    first.unmount()
    const second = render(<OnlineWhodunit {...base} view={whodunit()} send={send} />)
    expect(order()).toEqual(seen)
    second.rerender(<OnlineWhodunit {...base} view={whodunit({ seed: 43 })} send={send} />)
    expect(order()).not.toEqual(seen)
  })

  it('keeps a typed question across renders and failed sends', () => {
    const send = vi.fn(() => false)
    const { rerender } = render(<OnlineWhodunit {...base} view={asking} send={send} />)
    click('Is the character from Friends?')
    expect(field().value).toBe('Is the character from Friends?')
    act(() => { fireEvent.change(field(), { target: { value: ' Do they cook? ' } }) })
    act(() => field().focus())
    click('Ask Sam')
    expect(send).toHaveBeenCalledWith({ type: 'ask', match: 1, seq: 4, question: 'Do they cook?' })
    rerender(<OnlineWhodunit {...base} live={false} view={{ ...asking }} send={send} />)
    expect(field().value).toBe(' Do they cook? ')
    expect(button('Ask Sam').disabled).toBe(true)
    rerender(<OnlineWhodunit {...base} view={{ ...asking, stage: 'answering', question: 'Do they cook?', seq: 5 }} send={send} />)
    expect(screen.getByRole('status').textContent).toBe('Waiting for Sam to answer.')
    rerender(<OnlineWhodunit {...base} view={{ ...asking, seq: 6 }} send={send} />)
    expect(field().value).toBe('')
  })

  it('answers the other player with their own secret in view', () => {
    const send = vi.fn(() => true)
    const view = whodunit({ stage: 'answering', turn: 1, yourSecret: 'Penny', question: 'Is it a woman?', seq: 7 })
    const { rerender } = render(<OnlineWhodunit {...base} view={view} send={send} />)
    expect(screen.getByText('Is it a woman?')).toBeTruthy()
    click('Yes')
    click("Can't say")
    expect(send.mock.calls).toEqual([[{ type: 'answer', match: 1, seq: 7, answer: 'yes' }], [{ type: 'answer', match: 1, seq: 7, answer: 'unsure' }]])
    rerender(<OnlineWhodunit {...base} busy view={view} send={send} />)
    expect(button('No').disabled).toBe(true)
  })

  it('confirms or cancels a final guess', () => {
    const send = vi.fn(() => true)
    render(<OnlineWhodunit {...base} view={asking} send={send} />)
    click('Make a final guess')
    click('Guess Ted Mosby')
    expect(screen.getByRole('status').textContent).toContain('A wrong final guess loses.')
    click('Cancel guess')
    expect(send).not.toHaveBeenCalled()
    click('Make a final guess')
    click('Guess Ted Mosby')
    click('Confirm final guess')
    expect(send).toHaveBeenCalledWith({ type: 'guess', match: 1, seq: 4, candidate: 'Ted Mosby' })
  })

  it('keeps ruled-out cards for this match only, through a remount and broken storage', () => {
    const view = { ...asking, turn: 1 }
    const first = render(<OnlineWhodunit {...base} view={view} send={vi.fn()} />)
    click('Eliminate Ted Mosby')
    click('Eliminate Penny')
    first.unmount()
    const second = render(<OnlineWhodunit {...base} view={view} send={vi.fn()} />)
    expect(screen.getByText('38 candidates left')).toBeTruthy()
    click('Undo last')
    expect(screen.getByText('39 candidates left')).toBeTruthy()
    click('Restore all cards')
    click('Eliminate Penny')
    second.rerender(<OnlineWhodunit {...base} room={room({ match: 2 })} view={view} send={vi.fn()} />)
    expect(screen.getByText('40 candidates left')).toBeTruthy()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full') })
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    second.rerender(<OnlineWhodunit {...base} room={room({ match: 3 })} view={view} send={vi.fn()} />)
    click('Eliminate Penny')
    expect(screen.getByText('39 candidates left')).toBeTruthy()
  })

  it('shows history, then both secrets and the final guess when over', () => {
    const history = [{ seat: 1, question: 'Is it a man?', answer: 'no' as const }]
    const { rerender } = render(<OnlineWhodunit {...base} view={{ ...asking, history }} send={vi.fn()} />)
    expect(screen.getByRole('list', { name: 'Question history' }).textContent).toBe('Sam: Is it a man? No')
    rerender(<OnlineWhodunit {...base} view={whodunit({ stage: 'over', history, guess: { seat: 0, candidate: 'Penny', correct: false },
      secrets: [{ seat: 0, candidate: 'Ted Mosby' }, { seat: 1, candidate: 'Rachel Green' }] })} send={vi.fn()} />)
    expect(screen.getByRole('status').textContent).toBe('You made a final guess: Penny. Wrong.')
    expect(document.querySelector('.wd-reveals')!.textContent).toContain('Sam chose Rachel Green')
    expect(document.querySelector('.wd-reveals')!.textContent).toContain('You chose Ted Mosby')
    expect(screen.queryByRole('button')).toBeNull()
  })
})
