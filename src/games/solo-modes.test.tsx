// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GamePanel } from './GamePanel'
import type { GameId } from './GamePanel'
import { hangmanThemes } from './hangman-words'
import { normalizeHangmanWord } from './rules'
import { pickHangmanWords } from './solo-ai'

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
function renderSolo(game: GameId) {
  const onRecord = vi.fn()
  const onResult = vi.fn()
  const onMode = vi.fn()
  act(() => root.render(<GamePanel game={game} bests={{}} onRecord={onRecord} onBack={vi.fn()} onResult={onResult} onMode={onMode} />))
  click(button('Play vs computer'))
  return { onRecord, onResult, onMode }
}
function button(text: string) {
  const result = Array.from(container.querySelectorAll('button')).find(b => b.textContent?.includes(text))
  if (!result) throw new Error(`Missing button: ${text}`)
  return result
}
function labelled(label: string) {
  const result = Array.from(container.querySelectorAll('button')).find(b => b.getAttribute('aria-label') === label)
  if (!result) throw new Error(`Missing labelled button: ${label}`)
  return result
}
function click(element: HTMLElement) { act(() => element.click()) }
function advance(ms: number) { act(() => vi.advanceTimersByTime(ms)) }
function seeded(seed: number) {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 2 ** 32
  }
}
function setField(selector: string, value: string) {
  const field = container.querySelector<HTMLSelectElement>(selector)!
  const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!
  act(() => {
    setter.call(field, value)
    field.dispatchEvent(new Event('change', { bubbles: true }))
  })
}
function grid(label: string) {
  return container.querySelector(`[role="group"][aria-label="${label}"]`)!
}

describe('Battleship vs computer', () => {
  it('plays to completion and the computer never repeats a shot', () => {
    vi.spyOn(Math, 'random').mockImplementation(seeded(7))
    const { onRecord, onResult } = renderSolo('battleship')
    expect(onResult).not.toHaveBeenCalled()
    click(button('Random layout'))
    expect(container.textContent).toContain('5 / 5 ships placed')
    click(button('Lock fleet and start battle'))
    expect(grid('Your fleet').querySelectorAll('[aria-label$="Carrier"]').length).toBeGreaterThan(0)
    expect(grid('Computer fleet').querySelectorAll('[aria-label$="Carrier"]')).toHaveLength(0)

    let turns = 0
    for (let cell = 0; cell < 100 && !onResult.mock.calls.length; cell++) {
      click(grid('Computer fleet').querySelector<HTMLButtonElement>(`[data-cell="${cell}"]`)!)
      click(button('Fire missile'))
      turns++
      if (onResult.mock.calls.length) break
      expect(button('Fire missile').disabled).toBe(true)
      advance(599)
      expect(container.textContent).not.toContain('Computer fired')
      advance(1)
      expect(container.textContent).toContain('Computer fired at')
      const fired = grid('Your fleet').querySelectorAll('.ocean-hit, .ocean-miss, .ocean-sunk').length
      expect(fired).toBe(turns)
    }
    expect(onResult).toHaveBeenCalledTimes(1)
    const outcome = onResult.mock.calls[0][0].outcome
    expect(['win', 'loss']).toContain(outcome)
    expect(onRecord).toHaveBeenCalledWith(outcome === 'win' ? 'bsWins' : 'bsLosses', 1, 'add')
    expect(grid('Computer fleet').querySelectorAll('[aria-label$="Carrier"]').length).toBeGreaterThan(0)
    advance(5000)
    expect(onResult).toHaveBeenCalledTimes(1)
  })
})

describe('Hangman vs computer', () => {
  it('plays two rounds and reports the solved count', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const { onRecord, onResult } = renderSolo('hangman')
    setField('select', '2')
    act(() => container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
    const words = pickHangmanWords(hangmanThemes[0].words, 2, () => 0).map(word => normalizeHangmanWord(word).word!)
    expect(container.textContent).toContain('Round1 / 2')

    for (const letter of new Set(words[0].replace(/[^A-Z]/g, ''))) click(labelled(`Guess ${letter}`))
    expect(container.textContent).toContain(`Answer: ${words[0]}`)
    click(button('Continue - next word'))

    const wrong = [...'ZQXJKVWYFBGHMPUCDLNRST'].filter(letter => !words[1].includes(letter)).slice(0, 6)
    for (const letter of wrong) click(labelled(`Guess ${letter}`))
    expect(container.textContent).toContain(`Answer: ${words[1]}`)
    click(button('Show final result'))

    expect(container.textContent).toContain('You solved 1 of 2')
    expect(onResult).toHaveBeenCalledTimes(1)
    expect(onResult.mock.calls[0][0].outcome).toBe('completed')
    expect(onRecord).toHaveBeenCalledWith('hangmanSoloBest', 1, 'max')
  })
})
