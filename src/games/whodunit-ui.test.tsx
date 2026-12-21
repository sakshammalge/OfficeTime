// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { Bollywood } from './Bollywood'
import rosters from './whodunit-rosters.json'
import { questionsFor } from './whodunit-questions'
import type { WhodunitCategoryId } from '../companion/dialogue'

beforeAll(() => { HTMLElement.prototype.scrollIntoView = vi.fn() })
beforeEach(() => { vi.spyOn(Math, 'random').mockReturnValue(0) })
afterEach(() => { cleanup(); vi.restoreAllMocks() })

const button = (name: string | RegExp) => screen.getByRole('button', { name }) as HTMLButtonElement
const click = (name: string | RegExp) => act(() => { fireEvent.click(button(name)) })
const props = () => ({ bests: {}, onRecord: vi.fn(), onActive: vi.fn(), onReplay: vi.fn(), onExit: vi.fn() })
function solo(category = 'Sitcom Characters') {
  const p = props()
  const view = render(<Bollywood {...p} mode="solo" />)
  click(new RegExp(category))
  return { ...p, ...view }
}

describe('Whodunit questions', () => {
  it.each(rosters.map(category => category.id as WhodunitCategoryId))('%s: at least 85% of candidates can be told apart', id => {
    const names = rosters.find(category => category.id === id)!.entries.map(entry => entry[0]!)
    const answers = names.map(name => questionsFor(id).map(question => +question.answer(name)).join(''))
    const unique = answers.filter(answer => answers.indexOf(answer) === answers.lastIndexOf(answer))
    expect(unique.length / names.length).toBeGreaterThanOrEqual(.85)
  })
})

describe('Whodunit screens', () => {
  it('marks questions that can no longer split the board and groups the rest', () => {
    solo()
    expect(screen.getByRole('group', { name: 'About them' })).toBeTruthy()
    expect(screen.getByRole('group', { name: 'About the name' })).toBeTruthy()
    click('Is the character from Friends?')
    expect(button(/from The Office.*No longer helps/).disabled).toBe(true)
    expect(screen.getByText(/6 candidates left, 1 in 6 chance/)).toBeTruthy()
  })

  it('starts a final guess from a card, then shows stars and replay', () => {
    const { onReplay, container } = solo()
    click('Rachel Green')
    expect(button('Guess Rachel Green').getAttribute('aria-pressed')).toBe('true')
    click('Confirm final guess')
    expect(container.querySelector('.game-result')!.textContent).toContain('3 of 3 stars')
    expect(container.querySelector('.game-result img')!.getAttribute('src')).toContain('rachel-green')
    expect(screen.getByText('New personal best')).toBeTruthy()
    click('Play again')
    expect(onReplay).toHaveBeenCalled()
  })

  it('offers the last category again', () => {
    solo('Cricketers')
    cleanup()
    render(<Bollywood {...props()} mode="solo" />)
    expect(screen.getByText('Play again: Cricketers')).toBeTruthy()
  })

  it('undoes the last elimination in pass and play', () => {
    render(<Bollywood {...props()} mode="duo" />)
    click(/Sitcom Characters/)
    for (const [player, name] of [[1, 'Penny'], [2, 'Ted Mosby']] as const) {
      click(`I am Player ${player} - ready`)
      click(`Select ${name}`)
      click('Lock in my secret star')
    }
    click('I am Player 1 - ready')
    expect(button('Undo last').disabled).toBe(true)
    click('Eliminate Penny')
    expect(screen.getByText('39 candidates left')).toBeTruthy()
    click('Undo last')
    expect(screen.getByText('40 candidates left')).toBeTruthy()
  })
})
