// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { randomFleet } from '../solo-ai'
import { OnlineBattleship } from './OnlineBattleship'
import { battleship, room } from './test-rooms'

beforeAll(() => { HTMLElement.prototype.scrollIntoView = vi.fn() })
afterEach(cleanup)

const button = (name: string | RegExp) => screen.getByRole('button', { name }) as HTMLButtonElement
const click = (name: string | RegExp) => act(() => { fireEvent.click(button(name)) })
const cell = (grid: string, index: number) => document.querySelector<HTMLButtonElement>(`[aria-label="${grid}"] [data-cell="${index}"]`)!
const press = (element: HTMLElement) => act(() => { fireEvent.click(element) })
const base = { room: room(), busy: false, live: true }
let state = 7
const fleet = randomFleet(() => (state = (state * 48271) % 2147483647) / 2147483647)

describe('OnlineBattleship', () => {
  it('locks a local draft and keeps it after a refused send, until the server has it', () => {
    const send = vi.fn(() => false)
    const { rerender } = render(<OnlineBattleship {...base} view={battleship()} send={send} />)
    expect(button('Lock fleet').disabled).toBe(true)
    click('Random layout')
    click('Lock fleet')
    expect(send).toHaveBeenCalledWith({ type: 'place', match: 1, fleet: expect.any(Array) })
    rerender(<OnlineBattleship {...base} view={battleship({ seq: 2, locked: [1] })} send={send} />)
    expect(screen.getByText(/5 \/ 5 ships placed/)).toBeTruthy()
    expect(screen.getByText(/Sam has locked a fleet/)).toBeTruthy()
    rerender(<OnlineBattleship {...base} live={false} view={battleship()} send={send} />)
    expect(document.querySelector('fieldset')!.disabled).toBe(true)
    rerender(<OnlineBattleship {...base} view={battleship({ locked: [0], yourFleet: fleet })} send={send} />)
    expect(screen.getByRole('status').textContent).toBe('Fleet locked. Waiting for Sam to place theirs.')
    rerender(<OnlineBattleship {...base} room={room({ match: 2 })} view={battleship()} send={send} />)
    expect(screen.getByText(/0 \/ 5 ships placed/)).toBeTruthy()
  })

  it('fires on the second select and keeps focus in the target grid between turns', () => {
    const send = vi.fn(() => true)
    const view = battleship({ stage: 'battle', turn: 0, yourFleet: fleet, seq: 5 })
    const { rerender } = render(<OnlineBattleship {...base} view={view} send={send} />)
    press(cell("Sam's fleet", 3))
    expect(send).not.toHaveBeenCalled()
    act(() => cell("Sam's fleet", 3).focus())
    click('Fire missile at A4')
    expect(send).toHaveBeenCalledWith({ type: 'fire', match: 1, seq: 5, cell: 3 })
    expect(document.activeElement).toBe(cell("Sam's fleet", 3))
    expect(cell("Sam's fleet", 3).getAttribute('aria-label')).toBe('A4: water')
    rerender(<OnlineBattleship {...base} view={{ ...view, seq: 6, turn: 1, yourShots: [3], log: [{ seat: 0, cell: 3, hit: false, sunk: null }] }} send={send} />)
    expect(screen.getByRole('status').textContent).toBe('Sam is taking aim.')
    expect(document.activeElement).toBe(cell("Sam's fleet", 3))
    expect(screen.getByText('You A4 miss')).toBeTruthy()
    press(cell("Sam's fleet", 4))
    press(cell("Sam's fleet", 4))
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('cannot fire while not live', () => {
    const send = vi.fn(() => true)
    render(<OnlineBattleship {...base} live={false} view={battleship({ stage: 'battle', turn: 0, yourFleet: fleet })} send={send} />)
    press(cell("Sam's fleet", 0))
    press(cell("Sam's fleet", 0))
    expect(cell("Sam's fleet", 0).getAttribute('aria-disabled')).toBe('true')
    expect(button('Fire missile').disabled).toBe(true)
    expect(send).not.toHaveBeenCalled()
  })

  it('reveals both fleets when over, and copes without them or an opponent', () => {
    const { rerender } = render(<OnlineBattleship {...base} view={battleship({ stage: 'over', yourFleet: fleet, enemyFleet: fleet, yourShots: [0, 1], yourHits: [0] })} send={vi.fn()} />)
    expect(screen.getByText('Both fleets revealed')).toBeTruthy()
    expect(screen.getByText('50%')).toBeTruthy()
    expect(screen.getByRole('group', { name: "Sam's fleet" }).querySelectorAll('.hull')).toHaveLength(17)
    expect(screen.queryByRole('button')).toBeNull()
    rerender(<OnlineBattleship {...base} room={room({ players: [] })} view={battleship({ stage: 'over' })} send={vi.fn()} />)
    expect(screen.getByRole('group', { name: "Your opponent's fleet" })).toBeTruthy()
  })
})
