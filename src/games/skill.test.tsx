// @vitest-environment jsdom
import { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Reaction } from './Reaction'
import { Typing } from './Typing'
import { TicTacToe } from './TicTacToe'
import { Stopwatch } from './Stopwatch'
import { computerMoveAt, ticOutcome } from './rules'
import type { Mark, TicLevel } from './rules'
import type { GameProps } from './shared'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let container: HTMLDivElement
let root: Root
let run = 0

beforeEach(() => {
  vi.useFakeTimers()
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})
afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function render(Game: (props: GameProps) => React.ReactNode, bests: Record<string, number> = {}) {
  const props = { bests, onRecord: vi.fn(), onActive: vi.fn(), onComplete: vi.fn(), onReplay: vi.fn(() => mount()) }
  const mount = () => root.render(<Game key={++run} {...props} />)
  act(mount)
  return props
}
const click = (element: HTMLElement) => act(() => element.click())
const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms))
const status = () => container.querySelector('[role="status"]')!.textContent
function button(text: string) {
  const result = [...container.querySelectorAll('button')].find(b => b.textContent?.includes(text))
  if (!result) throw new Error(`Missing button: ${text}`)
  return result
}
function type(value: string) {
  const input = container.querySelector('textarea')!
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!
  act(() => {
    setter.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

const board = (text: string): Mark[] => [...text].map(c => c === '-' ? null : c as Mark)

describe('computerMoveAt', () => {
  it('Clever wins before blocking, blocks, then takes centre, corner and side', () => {
    expect(computerMoveAt(board('XX-OO-X--'), 'clever')).toBe(5)
    expect(computerMoveAt(board('XX--O----'), 'clever')).toBe(2)
    expect(computerMoveAt(board('X--------'), 'clever')).toBe(4)
    expect(computerMoveAt(board('----X----'), 'clever', () => .99)).toBe(8)
  })
  it('Easy only sometimes takes a win', () => {
    expect(computerMoveAt(board('XX-OO-X--'), 'easy', () => 0)).toBe(5)
    expect(computerMoveAt(board('XX-OO-X--'), 'easy', () => .99)).toBe(8)
  })
  it('lets a scripted fork beat Clever', () => {
    const cells = board('---------')
    const turn = (x: number) => {
      cells[x] = 'X'
      if (!ticOutcome(cells)) cells[computerMoveAt(cells, 'clever', () => 0)] = 'O'
    }
    for (const x of [0, 8, 6]) turn(x)
    turn([3, 7].find(i => !cells[i])!)
    expect(ticOutcome(cells)).toBe('X')
  })
  it('never loses at Unbeatable over every X line', () => {
    let losses = 0
    const explore = (cells: Mark[]) => {
      for (let i = 0; i < 9; i++) {
        if (cells[i]) continue
        const next = [...cells]
        next[i] = 'X'
        if (ticOutcome(next) === 'X') losses++
        if (ticOutcome(next)) continue
        next[computerMoveAt(next, 'unbeatable')] = 'O'
        if (!ticOutcome(next)) explore(next)
      }
    }
    explore(board('---------'))
    expect(losses).toBe(0)
  }, 30000)
})

describe('tic-tac-toe levels', () => {
  const squares = () => [...container.querySelectorAll<HTMLButtonElement>('.game-ttt-cell')]
  // What the panel does with the choice made on the setup.
  function Panel(props: GameProps) {
    const [mode, setMode] = useState<GameProps['mode']>()
    return <TicTacToe {...props} mode={mode} onChooseMode={next => setMode(next === 'solo' ? next : undefined)} />
  }
  const mark = (square: HTMLElement) => square.getAttribute('aria-label')!.split(': ')[1]
  const start = (label: string) => { click(container.querySelector<HTMLElement>(`button[aria-label="${label}"]`)!); click(button('Start game')) }
  const press = (name: string) => act(() => {
    container.querySelector('.game-ttt')!.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }))
  })
  function beatClever() {
    for (const i of [0, 8, 6]) { click(squares()[i]); advance(350) }
    click(squares()[[3, 7].find(i => !squares()[i].disabled)!])
  }
  it.each<[TicLevel, string, string]>([['easy', 'Easy', 'tttWinsEasy'], ['clever', 'Clever', 'tttWinsClever']])(
    'saves %s results under its own key', (_, label, key) => {
      vi.spyOn(Math, 'random').mockReturnValue(0)
      const { onRecord } = render(Panel, { [key]: 3 })
      start(label)
      expect(container.querySelector('.player-card-wins b')!.textContent).toBe('3')
      if (label === 'Clever') beatClever()
      else for (const i of [6, 7, 8]) { click(squares()[i]); advance(350) }
      expect(onRecord).toHaveBeenCalledExactlyOnceWith(key, 1, 'add')
    })
  it('still moves while the app re-renders with new callbacks', () => {
    const show = () => act(() => root.render(<TicTacToe bests={{}} onRecord={() => {}} onActive={() => {}} onMoment={() => {}} />))
    show()
    click(squares()[0])
    for (let i = 0; i < 2; i++) { advance(250); show() }
    expect(squares().filter(square => mark(square) === 'O')).toHaveLength(1)
  })
  it('keeps the level and lets the computer start after Play again', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const { onReplay } = render(TicTacToe)
    onReplay.mockImplementation(() => act(() => root.render(<TicTacToe key="again" bests={{}} onRecord={() => {}} onActive={() => {}} />)))
    beatClever()
    expect(container.querySelector('.skill-ttt-line')).not.toBeNull()
    click(button('Play again'))
    expect(container.textContent).toContain('Noughts, Clever level')
    expect(container.querySelector('.stat-card')!.textContent).toContain('You 2, computer 0')
    expect(squares().every(square => square.disabled)).toBe(true)
    advance(350)
    expect(mark(squares()[4])).toBe('O')
    press('1')
    expect(mark(squares()[0])).toBe('X')
  })
  it('asks for the level on the setup, not during a game', () => {
    render(Panel)
    start('Easy')
    expect(container.textContent).toContain('Noughts, Easy level')
    expect(container.querySelector('button[aria-label="Clever"]')).toBeNull()
    click(button('Change level'))
    expect(container.querySelector('button[aria-label="Easy"]')!.getAttribute('aria-pressed')).toBe('true')
  })
})

describe('reaction series', () => {
  const pad = () => container.querySelector<HTMLButtonElement>('.game-reaction')!
  const down = () => act(() => { pad().dispatchEvent(new MouseEvent('pointerdown', { bubbles: true })) })
  const release = () => act(() => { pad().dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })) })
  it('does not double handle pointer input', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const { onRecord } = render(Reaction)
    down()
    release()
    expect(status()).toContain('Wait for GO')
    advance(1800)
    down()
    expect(onRecord).toHaveBeenCalledExactlyOnceWith('reactionMs', 200, 'min')
    release()
    expect(status()).toBe('Valid reaction: 200 milliseconds.')
    release()
    expect(status()).toContain('Wait for GO')
    down()
    release()
    expect(status()).toContain('False start')
  })
  it('averages five valid tries, counting false starts apart', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const { onRecord, onComplete, onReplay } = render(Reaction, { reactionAvgMs: 500 })
    click(pad())
    click(pad())
    for (const wait of [100, 200, 300, 400, 500]) {
      click(pad())
      advance(1600 + wait)
      click(pad())
    }
    expect(onRecord).toHaveBeenCalledWith('reactionAvgMs', 300, 'min')
    expect(onRecord).toHaveBeenCalledTimes(6)
    expect(onComplete).toHaveBeenCalledTimes(5)
    expect(container.textContent).toContain('300 ms average')
    expect(container.textContent).toContain('New personal best')
    expect(container.textContent).toContain('False starts1')
    click(button('Play again'))
    expect(onReplay).toHaveBeenCalledOnce()
    expect(container.textContent).toContain('Try 1')
  })
})

describe('typing durations', () => {
  it.each([[15, 'typingWpm15', 'typingAccuracy15'], [60, 'typingWpm60', 'typingAccuracy60'], [30, 'typingWpm', 'typingAccuracy']])(
    'runs a %i second sprint under its own keys', (length, wpm, accuracy) => {
      vi.spyOn(Math, 'random').mockReturnValue(0)
      const { onRecord } = render(Typing)
      click(button(`${length}s`))
      expect(container.querySelector('.stat-card-value')!.textContent).toBe(`${length}s`)
      type('A tiny plant')
      expect(button('15s').disabled).toBe(true)
      advance(length * 1000 - 100)
      expect(container.querySelector('textarea')!.disabled).toBe(false)
      advance(100)
      expect(onRecord).toHaveBeenCalledWith(wpm, Math.round(12 / 5 / (length / 60)), 'max')
      expect(onRecord).toHaveBeenCalledWith(accuracy, 100, 'max')
      // The finished passage stays in view for a moment before the results.
      advance(700)
      expect(container.textContent).toContain('New personal best')
    })
  it('reports mistakes, including fixed ones, and offers enough text', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    render(Typing)
    click(button('30s'))
    expect(container.querySelector('textarea')!.maxLength).toBeGreaterThanOrEqual(1000)
    type('Ax')
    type('A')
    type('A ')
    advance(30000)
    advance(700)
    expect(container.textContent).toContain('Most missed: space ×1')
    expect(container.textContent).toContain('Errors1')
  })
})

describe('stopwatch ranges', () => {
  it.each([['Short', 1, 7, 'stopwatchErrorMsShort'], ['Long', 12, 30, 'stopwatchErrorMsLong'], ['Any', 1, 20, 'stopwatchErrorMs']])(
    '%s targets use their own record', (label, min, max, key) => {
      const random = vi.spyOn(Math, 'random').mockReturnValue(0)
      const { onRecord } = render(Stopwatch)
      click(button(label))
      expect(status()).toContain(`stop at ${min} seconds`)
      random.mockReturnValue(.999999)
      click(button(label))
      expect(status()).toContain(`stop at ${max} seconds`)
      expect(document.activeElement!.getAttribute('aria-label')).toBe('Start stopwatch')
      click(button('Start'))
      expect(button('Short').disabled).toBe(true)
      advance(max * 1000 + 200)
      click(button('Stop'))
      expect(onRecord).toHaveBeenCalledExactlyOnceWith(key, 200, 'min')
      expect(container.textContent).toContain('Very close')
      random.mockReturnValue(0)
      click(button('Same target again'))
      expect(status()).toContain(`stop at ${max} seconds`)
      expect(container.textContent).toContain('Average error 0.200s')
    })
})
