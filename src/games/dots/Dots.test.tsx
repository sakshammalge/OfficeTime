// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { boxEdges } from '../dots-rules'
import type { GameProps } from '../shared'
import { Dots } from './Dots'
import { neighbour } from './lines'

beforeAll(() => { HTMLElement.prototype.scrollIntoView = vi.fn() })
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks() })

const props = () => ({ bests: {}, onRecord: vi.fn(), onActive: vi.fn(), onComplete: vi.fn(), onReplay: vi.fn(), onExit: vi.fn() }) satisfies GameProps
// What the panel does with the choice made on the setup.
function WithSetup(p: GameProps) {
  const [mode, setMode] = useState<GameProps['mode']>()
  return <Dots {...p} mode={mode} onChooseMode={next => setMode(next === 'online' || !next ? undefined : next)} />
}
const click = (name: string | RegExp) => act(() => { fireEvent.click(screen.getByRole('button', { name })) })
const line = (edge: number) => document.querySelector(`[data-edge="${edge}"]`)!
const draw = (edge: number) => act(() => { fireEvent.click(line(edge)) })
const status = () => screen.getByRole('status').textContent
const turnName = () => document.querySelector('.dots-players [aria-current]')!.querySelector('.dots-name')!.textContent
const press = (key: string) => act(() => { fireEvent.keyDown(document.activeElement!, { key }) })

describe('Dots & Boxes', () => {
  it('moves between neighbouring lines, reaching every one', () => {
    const seen = new Set([0])
    for (const edge of seen) for (const key of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) seen.add(neighbour(3, edge, key))
    expect(seen.size).toBe(24)
    expect(neighbour(3, 0, 'ArrowUp')).toBe(0)
    expect(neighbour(3, 0, 'ArrowDown')).toBe(boxEdges(3, 0)[2])
  })

  it('plays a four player pass and play game through, then replays with the next player starting', () => {
    const p = props()
    const view = render(<WithSetup {...p} />)
    click('Pass and play')
    click('4')
    act(() => { fireEvent.change(screen.getByLabelText('Player 1 name'), { target: { value: 'Asha' } }) })
    act(() => { fireEvent.change(screen.getByLabelText('Player 2 name'), { target: { value: '  ' } }) })
    click('Small 3 × 3')
    click('Start game')
    expect(turnName()).toBe('Asha')
    expect(p.onActive).not.toHaveBeenCalledWith(true)
    // Keyboard: Enter draws the focused line, arrows move.
    expect(document.activeElement).toBe(line(0))
    press('Enter')
    expect(line(0).getAttribute('aria-label')).toBe('Line above row 1, column 1, drawn by Asha, last line')
    expect(turnName()).toBe('Player 2')
    expect(p.onActive).toHaveBeenLastCalledWith(true)
    press('ArrowRight')
    expect(document.activeElement).toBe(line(1))
    press(' ')
    expect(turnName()).toBe('Player 3')
    draw(1) // already drawn
    expect(turnName()).toBe('Player 3')
    const [, bottom, left, right] = boxEdges(3, 0)
    draw(left)
    draw(right)
    expect(turnName()).toBe('Asha')
    draw(bottom)
    expect(status()).toBe('Asha closed a box and draws again.')
    expect(turnName()).toBe('Asha')
    expect(screen.getByRole('img', { name: 'Box row 1, column 1: Asha' })).toBeTruthy()
    for (let edge = 0; edge < 24; edge++) draw(edge)
    const ranking = screen.getByRole('list', { name: 'Final ranking' })
    const boxes = within(ranking).getAllByRole('listitem').map(item => Number.parseInt(item.lastElementChild!.textContent!))
    expect(boxes).toHaveLength(4)
    expect(boxes.reduce((sum, count) => sum + count)).toBe(9)
    expect(boxes).toEqual([...boxes].sort((a, b) => b - a))
    expect(p.onComplete.mock.calls).toEqual([['completed']])
    expect(p.onRecord).not.toHaveBeenCalled()
    expect(p.onActive).toHaveBeenLastCalledWith(false)
    click('Play again')
    expect(p.onReplay).toHaveBeenCalled()
    view.unmount()
    render(<Dots {...props()} mode="duo" onChooseMode={vi.fn()} />)
    expect(turnName()).toBe('Player 2')
    expect(screen.getByRole('list', { name: 'Players' }).textContent).toContain('Asha')
  })

  it('plays solo against the computer and records the result once', () => {
    vi.useFakeTimers()
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const p = props()
    const view = render(<WithSetup {...p} />)
    click('Against the computer')
    click('Small 3 × 3')
    click('Start game')
    for (let step = 0; step < 100 && !p.onComplete.mock.calls.length; step++) {
      const open = [...document.querySelectorAll('.dots-line[aria-disabled="false"]')]
      if (open.length) act(() => { fireEvent.click(open[open.length - 1]) })
      else act(() => { vi.advanceTimersByTime(700) })
    }
    view.rerender(<WithSetup {...p} />)
    expect(p.onComplete).toHaveBeenCalledTimes(1)
    const outcome = p.onComplete.mock.calls[0][0] as 'win' | 'loss' | 'draw'
    const key = { win: 'dotsWinsClever', draw: 'dotsDrawsClever', loss: 'dotsLossesClever' }[outcome]
    expect(p.onRecord.mock.calls).toEqual([[key, 1, 'add']])
    expect(screen.getByRole('list', { name: 'Final ranking' }).textContent).toContain('Computer')
  })

  it('previews a touch tap on the large board before drawing it', () => {
    render(<WithSetup {...props()} />)
    click('Pass and play')
    click('2')
    click('Large 7 × 7')
    click('Start game')
    const starter = turnName()
    const tap = () => act(() => {
      const down = new MouseEvent('pointerdown', { bubbles: true })
      Object.defineProperty(down, 'pointerType', { value: 'touch' })
      fireEvent(line(3), down)
      fireEvent.click(line(3))
    })
    tap()
    expect(line(3).getAttribute('aria-label')).toContain('tap again to draw')
    expect(turnName()).toBe(starter)
    tap()
    expect(turnName()).not.toBe(starter)
  })
})
