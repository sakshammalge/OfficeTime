// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { OnlineDots } from './OnlineDots'
import { dots, room } from './test-rooms'

afterEach(cleanup)

const line = (edge: number) => document.querySelector(`[data-edge="${edge}"]`)!
const draw = (edge: number) => act(() => { fireEvent.click(line(edge)) })
const status = () => screen.getByRole('status').textContent
const base = { room: room({ game: 'dots', match: 3 }), busy: false, live: true }
const slots = [{ seat: 0, name: 'Alex', boxes: 0 }, { seat: 1, name: 'Sam', boxes: 0 }]

describe('OnlineDots', () => {
  it('sends a line with the match and sequence, only when it may', () => {
    const send = vi.fn(() => true)
    const view = dots({ seq: 7 })
    const { rerender } = render(<OnlineDots {...base} view={view} send={send} />)
    draw(2)
    expect(send.mock.calls).toEqual([[{ type: 'line', match: 3, seq: 7, edge: 2 }]])
    rerender(<OnlineDots {...base} busy view={view} send={send} />)
    draw(3)
    rerender(<OnlineDots {...base} live={false} view={view} send={send} />)
    draw(3)
    rerender(<OnlineDots {...base} view={{ ...view, turn: 1 }} send={send} />)
    draw(3)
    expect(send).toHaveBeenCalledTimes(1)
    expect(status()).toBe('Waiting for Sam to draw.')
  })

  it('gives a watcher a read-only board', () => {
    const send = vi.fn(() => true)
    render(<OnlineDots {...base} room={room({ game: 'dots', you: 4 })} view={dots()} send={send} />)
    expect(screen.getByText('You joined mid-match, so you are watching. You will play in the next one.')).toBeTruthy()
    draw(0)
    expect(send).not.toHaveBeenCalled()
  })

  it('keeps the boxes of someone who left, and says when the player to move is away', () => {
    const gone = [...slots, { seat: null, name: 'Kit', boxes: 2 }]
    const away = room({ game: 'dots', players: [base.room.players[0], { ...base.room.players[1], connected: false }] })
    const { rerender } = render(<OnlineDots {...base} room={away} view={dots({ slots: gone, turn: 1 })} send={vi.fn()} />)
    const list = screen.getByRole('list', { name: 'Players' }).textContent
    expect(list).toContain('KitLeft the game2 boxes')
    expect(status()).toBe('Sam is away. The host can remove them to carry on.')
    rerender(<OnlineDots {...base} view={dots({ slots: gone, stage: 'over', turn: null })} send={vi.fn()} />)
    const ranking = screen.getAllByRole('listitem').map(item => item.textContent)
    expect(ranking[2]).toBe('leftKit2 boxes')
    expect(ranking[0]).toBe('1st (tie)Alex (you)0 boxes')
  })
})
