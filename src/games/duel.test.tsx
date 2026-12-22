// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GamePanel } from './GamePanel'
import type { GameId } from './GamePanel'
import { hangmanThemes, surpriseTheme } from './hangman-words'
import { fireShot, hangmanHint, hangmanProgress, normalizeHangmanWord } from './rules'
import { levelTarget, randomFleet, type BattleLevel } from './solo-ai'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let container: HTMLDivElement
let root: Root

beforeEach(() => {
  vi.useFakeTimers()
  HTMLElement.prototype.scrollIntoView = vi.fn()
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

function seeded(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 2 ** 32
  }
}
function renderSolo(game: GameId) {
  const onRecord = vi.fn()
  act(() => root.render(<GamePanel game={game} bests={{}} onRecord={onRecord} onBack={vi.fn()} />))
  click(labelled('Against the computer'))
  return { onRecord }
}
function labelled(label: string) {
  return container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!
}
function button(text: string) {
  const result = Array.from(container.querySelectorAll('button')).find(b => b.textContent?.includes(text))
  if (!result) throw new Error(`Missing button: ${text}`)
  return result
}
function click(element: HTMLElement) { act(() => element.click()) }
function key(element: EventTarget, name: string) {
  act(() => { element.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true })) })
}
function cell(grid: string, index: number) {
  return container.querySelector<HTMLButtonElement>(`[aria-label="${grid}"] [data-cell="${index}"]`)!
}

describe('hangman hint', () => {
  it('reveals a hidden letter once, costs a life and never takes the last one', () => {
    const letter = hangmanHint('BANANA', ['B'], 0, () => 0)
    expect(letter).toBe('A')
    expect(hangmanHint('BANANA', [], 1)).toBeNull()
    expect(hangmanHint('CAT', ['Q', 'W', 'E', 'R'], 0)).not.toBeNull()
    expect(hangmanHint('CAT', ['Q', 'W', 'E', 'R', 'Y'], 0)).toBeNull()
    expect(hangmanProgress('CAT', ['Q', 'W', 'E', 'R', 'Y'], 0).outcome).toBe('playing')
    expect(hangmanProgress('CAT', ['Q', 'W', 'E', 'R', 'Y'], 1).outcome).toBe('lost')
  })

  it('is offered vs computer only, once per word', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    renderSolo('hangman')
    click(button('Start game'))
    expect(document.activeElement!.closest('.game-hangman-board')).not.toBeNull()
    expect(container.querySelector('.hangman-theme')!.textContent).toBe('Movies & TV')
    click(button('Hint'))
    expect(container.querySelector('[role="status"]')!.textContent).toContain('5 wrong guesses left')
    expect(container.querySelectorAll('.letter-correct')).toHaveLength(1)
    expect(button('Hint').disabled).toBe(true)
  })

  it('has no hint in pass and play', () => {
    act(() => root.render(<GamePanel game="hangman" bests={{}} onRecord={vi.fn()} onBack={vi.fn()} />))
    click(labelled('Pass and play'))
    click(button('Start game'))
    click(button('I am Player 1 - ready'))
    expect(container.textContent).not.toContain('Hint (')
  })
})

describe('hangman words', () => {
  it('are valid and unique in every theme', () => {
    for (const theme of [...hangmanThemes, surpriseTheme]) {
      expect(theme.words.length).toBeGreaterThanOrEqual(40)
      expect(new Set(theme.words.map(word => word.toUpperCase())).size, theme.id).toBe(theme.words.length)
      for (const word of theme.words) expect(normalizeHangmanWord(word).error, word).toBeUndefined()
    }
  })
})

function shotsToWin(level: BattleLevel, seed: number) {
  const random = seeded(seed)
  const fleet = randomFleet(random)
  let shots: number[] = []
  for (;;) {
    const hits = shots.filter(target => fleet.some(ship => ship.cells.includes(target)))
    const sunk = fleet.filter(ship => ship.cells.every(target => shots.includes(target)))
    const lengths = fleet.filter(ship => !sunk.includes(ship)).map(ship => ship.cells.length)
    const target = levelTarget(level, shots, hits, sunk.flatMap(ship => ship.cells), lengths, random)
    const result = fireShot(fleet, shots, target)
    expect(result.error).toBe('')
    shots = result.shots
    if (result.won) return shots.length
  }
}

describe('computer levels', () => {
  it('fire only legal shots, and Hard finishes well before Easy on average', () => {
    const average = (level: BattleLevel) => Array.from({ length: 30 }, (_, i) => shotsToWin(level, i + 1)).reduce((sum, n) => sum + n, 0) / 30
    const [easy, normal, hard] = [average('easy'), average('normal'), average('hard')]
    expect(hard).toBeLessThan(easy - 10)
    expect(normal).toBeLessThan(easy)
    expect(hard).toBeLessThan(55)
  })
})

describe('battleship controls', () => {
  it('rotates with R, picks a level and fires on the second click', () => {
    const { onRecord } = renderSolo('battleship')
    click(labelled('Hard'))
    expect(labelled('Hard').getAttribute('aria-pressed')).toBe('true')
    click(button('Start game'))
    key(cell('Your placement ocean', 0), 'r')
    expect(container.querySelector('[role="status"]')!.textContent).toContain('vertical')
    click(button('Random layout'))
    click(button('Lock fleet and start battle'))
    expect(container.textContent).toContain('Hard level')
    click(cell('Computer fleet', 0))
    expect(cell('Computer fleet', 0).getAttribute('aria-label')).toBe('A1: water')
    expect(button('Fire missile').textContent).toBe('Fire missile at A1')
    click(cell('Computer fleet', 0))
    expect(cell('Computer fleet', 0).getAttribute('aria-label')).not.toBe('A1: water')
    expect(container.textContent).toContain('You fired at A1')
    act(() => vi.advanceTimersByTime(600))
    expect(container.textContent).toContain('Computer fired at')
    expect(document.activeElement).toBe(cell('Computer fleet', 0))
    expect(onRecord).not.toHaveBeenCalled()
  })
})
