// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { getKit, registerKit } from '../themes/kit'
import { GamePanel } from './GamePanel'
import { Bollywood } from './lazy-games'
import type { GameId } from './GamePanel'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let container: HTMLDivElement
let root: Root

beforeAll(async () => { await Bollywood.preload() })

beforeEach(() => {
  vi.useFakeTimers()
  HTMLElement.prototype.scrollIntoView = vi.fn()
  Object.defineProperty(document, 'hidden', { configurable: true, value: false })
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
function render(game: GameId, bests: Record<string, number> = {}, category: string | null = 'Bollywood', rounds = '3') {
  const onMode = vi.fn()
  const onRecord = vi.fn()
  const onBack = vi.fn()
  const onResult = vi.fn()
  const onRestart = vi.fn()
  const onActivity = vi.fn()
  act(() => root.render(<GamePanel game={game} bests={bests} onRecord={onRecord} onBack={onBack} onResult={onResult} onRestart={onRestart} onActivity={onActivity} onMode={onMode} />))
  if (game === 'bollywood' && category) passAndPlay(category)
  else if (game === 'hangman') passAndPlay(rounds)
  else if (game === 'battleship') passAndPlay()
  return { onRecord, onBack, onResult, onRestart, onActivity, onMode }
}
// Pass and play is chosen on each game's setup, then started.
function passAndPlay(option?: string) {
  click(labelled('Pass and play'))
  if (option) click(labelled(option))
  click(button('Start game'))
}
function labelled(label: string) {
  const result = container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)
  if (!result) throw new Error(`Missing button: ${label}`)
  return result
}
function button(text: string) {
  const result = Array.from(container.querySelectorAll('button')).find(b => b.textContent?.includes(text))
  if (!result) throw new Error(`Missing button: ${text}`)
  return result
}
function click(element: HTMLElement) { act(() => element.click()) }
function advance(ms: number) { act(() => vi.advanceTimersByTime(ms)) }
function hide() {
  Object.defineProperty(document, 'hidden', { configurable: true, value: true })
  act(() => document.dispatchEvent(new Event('visibilitychange')))
}
function key(element: EventTarget, name: string) {
  const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true })
  act(() => element.dispatchEvent(event))
  return event
}
function type(value: string) {
  const input = container.querySelector('textarea')!
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!
  act(() => {
    setter.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

function labelledButton(label: string) {
  const result = Array.from(container.querySelectorAll('button')).find(element => element.getAttribute('aria-label') === label)
  if (!result) throw new Error(`Missing labelled button: ${label}`)
  return result
}
function setField(selector: string, value: string) {
  const field = container.querySelector<HTMLInputElement | HTMLSelectElement>(selector)!
  const prototype = field.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype
  const setter = Object.getOwnPropertyDescriptor(prototype, 'value')!.set!
  act(() => {
    setter.call(field, value)
    field.dispatchEvent(new Event(field.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }))
  })
}
function submitForm() {
  act(() => container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
}

describe('Hangman match flow', () => {
  function start(rounds = '1') {
    return render('hangman', {}, null, rounds)
  }
  function enterWord(word: string, setter = 1) {
    click(button(`I am Player ${setter} - ready`))
    setField('input', word)
    submitForm()
    expect(container.querySelector('input')).toBeNull()
    expect(container.textContent).not.toContain(word.toUpperCase())
    click(button(`I am Player ${setter === 1 ? 2 : 1} - ready`))
  }
  it('plays both halves of each configured round, scores each solve once, and ends in a draw', () => {
    const { onResult, onActivity } = start('2')
    for (let turn = 0; turn < 4; turn++) {
      enterWord('cat', turn % 2 + 1)
      const board = container.querySelector('.game-hangman-board')!
      key(board, 'c')
      key(board, 'a')
      act(() => {
        board.dispatchEvent(new KeyboardEvent('keydown', { key: 't', bubbles: true }))
        board.dispatchEvent(new KeyboardEvent('keydown', { key: 't', bubbles: true }))
      })
      expect(container.textContent).toContain('word solved!')
      expect(container.querySelector('[role="status"]')!.textContent).toContain('Answer: CAT')
      expect(container.textContent).not.toContain("It's a draw!")
      expect(onResult).not.toHaveBeenCalled()
      click(button(turn === 3 ? 'Show match result' : 'Continue - next word'))
    }
    expect(container.textContent).toContain("It's a draw!")
    expect(Array.from(container.querySelectorAll('.stat-card strong, .result-screen dd')).map(el => el.textContent).filter(text => text === '2')).toHaveLength(2)
    expect(container.querySelector('.game-hangman-board')).toBeNull()
    expect(onResult).toHaveBeenCalledExactlyOnceWith({ id: expect.any(String), game: 'hangman', outcome: 'draw' })
    expect(JSON.stringify(onResult.mock.calls)).not.toContain('CAT')
    expect(onActivity).not.toHaveBeenCalled()
  })
  it('validates private phrases, reveals separators, ignores repeated/shortcut keys, and awards no point on a loss', () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    start()
    click(button('I am Player 1 - ready'))
    expect(container.querySelector('input')!.type).toBe('password')
    setField('input', 'hello!')
    submitForm()
    expect(container.querySelector('[role="alert"]')!.textContent).toContain('2-50 English letters')
    click(button('Show secret'))
    expect(container.querySelector('input')!.type).toBe('text')
    setField('input', '  a-b a  ')
    submitForm()
    expect(container.textContent).not.toContain('A-B A')
    click(button('I am Player 2 - ready'))
    const board = container.querySelector('.game-hangman-board')!
    expect(container.querySelectorAll('.game-hangman-word-part')).toHaveLength(2)
    expect(container.querySelector('.game-hangman-word')!.textContent).toContain('-')
    act(() => board.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', ctrlKey: true, bubbles: true })))
    expect(labelledButton('Guess A').disabled).toBe(false)
    click(labelledButton('Guess Z'))
    key(board, 'z')
    expect(container.querySelector('[role="status"]')!.textContent).toContain('5 wrong guesses left')
    for (const letter of ['C', 'D', 'E', 'F', 'G']) click(labelledButton(`Guess ${letter}`))
    expect(container.querySelector('[role="status"]')!.textContent).toContain('No point awarded')
    expect(container.querySelectorAll('.hm-points')[1].textContent).toBe('0 points')
    click(button('Continue - next word'))
    enterWord('cat', 2)
    for (const letter of ['C', 'A', 'T']) click(labelledButton(`Guess ${letter}`))
    click(button('Show match result'))
    expect(container.textContent).toContain('Player 1 wins Hangman!')
    click(button('Restart'))
    click(labelled('Pass and play'))
    expect(confirm).not.toHaveBeenCalled()
    expect(labelled('3').getAttribute('aria-pressed')).toBe('true')
  })
  it('protects an active secret from restart/leave and clears it after confirmed restart', () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const { onBack } = render('hangman')
    click(button('I am Player 1 - ready'))
    setField('input', 'kumquat')
    click(button('Restart'))
    click(button('Back to arcade'))
    expect(confirm).toHaveBeenCalledTimes(2)
    expect(onBack).not.toHaveBeenCalled()
    expect(container.querySelector('input')!.value).toBe('kumquat')
    confirm.mockReturnValue(true)
    click(button('Restart'))
    passAndPlay()
    expect(container.querySelector('input')).toBeNull()
    expect(container.textContent).not.toContain('kumquat')
  })
})

describe('Battleship match flow', () => {
  // The painted backdrop is about a thousand SVG nodes that jsdom parses again on every screen of a full match.
  const painted = getKit('anime')!
  beforeEach(() => registerKit('anime', { ...painted, Backdrop: () => null }))
  afterEach(() => registerKit('anime', painted))
  function cell(grid: string, coordinate: string) {
    const ocean = Array.from(container.querySelectorAll('.game-ocean')).find(element => element.getAttribute('aria-label') === grid)!
    const button = Array.from(ocean.querySelectorAll('button')).find(element => element.getAttribute('aria-label')?.startsWith(`${coordinate}:`))
    if (!button) throw new Error(`Missing ${grid} cell ${coordinate}`)
    return button
  }
  function placeFleet() {
    for (const coordinate of ['A1', 'B1', 'C1', 'D1', 'E1']) click(cell('Your placement ocean', coordinate))
    click(button('Lock fleet and pass device'))
    expect(container.querySelectorAll('.game-ocean-cell')).toHaveLength(0)
  }
  function start() {
    const callbacks = render('battleship')
    click(button('I am Player 1 - ready'))
    placeFleet()
    click(button('I am Player 2 - ready'))
    placeFleet()
    click(button('I am Player 1 - ready'))
    return callbacks
  }
  function shoot(coordinate: string, player = 1) {
    click(cell(`Player ${player === 1 ? 2 : 1} fleet`, coordinate))
    click(button('Fire missile'))
  }
  function pass(player: number) {
    click(button('End turn - pass device'))
    expect(container.querySelectorAll('.game-ocean-cell')).toHaveLength(0)
    click(button(`I am Player ${player} - ready`))
  }
  it('validates placement, supports rotation/reposition/removal and keyboard cells, and protects active layouts', () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const { onBack } = render('battleship')
    click(button('I am Player 1 - ready'))
    expect(button('Lock fleet and pass device').disabled).toBe(true)
    click(cell('Your placement ocean', 'A10'))
    expect(container.querySelector('[role="alert"]')!.textContent).toContain('inside')
    click(cell('Your placement ocean', 'A1'))
    click(cell('Your placement ocean', 'A2'))
    expect(container.querySelector('[role="alert"]')!.textContent).toContain('overlap')
    click(button('Rotate'))
    click(cell('Your placement ocean', 'A6'))
    expect(container.querySelectorAll('.ocean-ship')).toHaveLength(9)
    click(button('Carrier (5)'))
    click(cell('Your placement ocean', 'F1'))
    expect(container.querySelectorAll('.ocean-ship')).toHaveLength(9)
    click(button('Carrier (5)'))
    click(button('Remove Carrier'))
    expect(container.querySelectorAll('.ocean-ship')).toHaveLength(4)
    act(() => cell('Your placement ocean', 'A1').focus())
    key(document.activeElement!, 'ArrowRight')
    expect(document.activeElement!.getAttribute('aria-label')).toBe('A2: water')
    click(button('Restart'))
    click(button('Back to arcade'))
    expect(confirm).toHaveBeenCalledTimes(2)
    expect(onBack).not.toHaveBeenCalled()
    confirm.mockReturnValue(true)
    click(button('Restart'))
    passAndPlay()
    expect(container.querySelectorAll('.game-ocean-cell')).toHaveLength(0)
    expect(container.textContent).toContain('Pass to Player 1')
  })
  it('keeps both fleets hidden in fixed player order, switches the targeting board, and resolves full victory', () => {
    const { onResult } = start()
    const targetGrid = () => container.querySelector('.game-ocean[aria-label="Player 2 fleet"]')!
    const firstGrid = () => container.querySelector('.game-ocean[aria-label="Player 1 fleet"]')!
    const boardOrder = () => Array.from(container.querySelectorAll('.game-ocean')).map(ocean => ocean.getAttribute('aria-label'))
    expect(boardOrder()).toEqual(['Player 1 fleet', 'Player 2 fleet'])
    expect(targetGrid().querySelectorAll('button[aria-label$=": water"]')).toHaveLength(100)
    expect(firstGrid().querySelectorAll('[aria-label$=": water"]')).toHaveLength(100)
    expect(firstGrid().querySelector('button')).toBeNull()
    expect(container.querySelector('.ocean-ship')).toBeNull()
    expect(container.querySelector('.game-oceans')!.textContent).not.toContain('Carrier')
    const enemyCells = ['A1', 'A2', 'A3', 'A4', 'A5', 'B1', 'B2', 'B3', 'B4', 'C1', 'C2', 'C3', 'D1', 'D2', 'D3', 'E1', 'E2']
    for (let i = 0; i < enemyCells.length; i++) {
      expect(onResult).not.toHaveBeenCalled()
      shoot(enemyCells[i])
      if (i === enemyCells.length - 1) break
      expect(container.querySelector('[role="status"]')!.textContent).toContain('Your turn is over, even on a hit')
      expect(Array.from(container.querySelectorAll('button')).some(element => element.textContent === 'Fire missile')).toBe(false)
      if (i === 0) {
        expect(targetGrid().querySelector('[aria-label="A1: hit"]')).not.toBeNull()
        expect(targetGrid().textContent).not.toContain('Carrier')
      }
      if (i === 4) {
        expect(container.querySelector('[role="status"]')!.textContent).toContain('Carrier sunk')
        expect(targetGrid().querySelectorAll('.ocean-sunk')).toHaveLength(5)
        expect(targetGrid().querySelectorAll('.ocean-water')).toHaveLength(95)
      }
      pass(2)
      expect(boardOrder()).toEqual(['Player 1 fleet', 'Player 2 fleet'])
      expect(firstGrid().querySelectorAll('button')).toHaveLength(100)
      expect(targetGrid().querySelector('button')).toBeNull()
      expect(container.querySelector('.ocean-ship')).toBeNull()
      shoot(`${i < 10 ? 'J' : 'I'}${10 - i % 10}`, 2)
      expect(container.querySelector('[role="status"]')!.textContent).toContain('Miss.')
      pass(1)
      expect(cell('Player 2 fleet', 'A1').getAttribute('aria-disabled')).toBe('true')
      click(cell('Player 2 fleet', 'A1'))
      expect(container.querySelector('[role="alert"]')!.textContent).toContain('already fired')
      expect(button('Fire missile').disabled).toBe(true)
    }
    expect(onResult).toHaveBeenCalledExactlyOnceWith({ id: expect.any(String), game: 'battleship', outcome: 'player-1-win' })
    expect(JSON.stringify(onResult.mock.calls)).not.toContain('A1')
    expect(container.textContent).toContain('Player 1 wins Battleship!')
    expect(container.querySelectorAll('.game-ocean')).toHaveLength(2)
    expect(container.querySelector('[role="status"]')!.textContent).toContain('All five enemy ships have been sunk')
    click(button('Restart'))
    passAndPlay()
    expect(container.textContent).toContain('Pass to Player 1')
    expect(container.querySelector('.game-ocean')).toBeNull()
  })
})

describe('Whodunit category rounds', () => {
  it('uses character-specific sitcom images with accurate labels, credits and visible failure fallback', () => {
    render('bollywood', {}, 'Sitcom Characters')
    click(button('I am Player 1 - ready'))
    const card = namedButton('Select Rachel Green')
    const image = card.querySelector('img')!
    expect(image.getAttribute('src')).toBe('/characters/rachel-green.jpg')
    expect(container.querySelectorAll('.game-star img[src^="/characters/"]')).toHaveLength(40)
    expect(card.title).toContain('In-character photo; played by Jennifer Aniston')
    click(card)
    expect(container.querySelector('[role="status"]')!.textContent).toContain('In-character photo; played by Jennifer Aniston')
    const credits = container.querySelector('.game-photo-credits')!
    expect(credits.querySelector('a[href="https://www.tvmaze.com/characters/78218/friends-rachel-green"]')).not.toBeNull()
    expect(credits.textContent).not.toContain('These are performer portraits')
    act(() => image.dispatchEvent(new Event('error')))
    expect(card.querySelector('img')).toBeNull()
    expect(card.textContent).toContain('Photo unavailable')
    click(button('Lock in my secret star'))
    expect(container.querySelectorAll('.game-star img')).toHaveLength(0)
    expect(container.querySelector('.game-photo-credits')).toBeNull()
  })

  it.each([
    ['Bollywood', 'Shah Rukh Khan', 'Deepika Padukone'],
    ['Cricketers', 'Sachin Tendulkar', 'Mithali Raj'],
    ['Superheroes from movies', 'Loki', 'Groot'],
    ['Sitcom Characters', 'Rachel Green', 'Michael Scott'],
    ['Harry Potter', 'Harry Potter', 'Severus Snape'],
  ])('offers exactly 40 unique candidates from %s and plays a complete round', (category, first, second) => {
    render('bollywood', {}, null)
    expect(['Bollywood', 'Cricketers', 'Superheroes from movies', 'Sitcom Characters', 'Harry Potter'].filter(label => container.querySelector(`button[aria-label="${label}"]`))).toHaveLength(5)
    expect(container.querySelectorAll('.game-star')).toHaveLength(0)
    passAndPlay(category)
    click(button('I am Player 1 - ready'))
    const names = Array.from(container.querySelectorAll('.game-star strong')).map(el => el.textContent)
    expect(names).toHaveLength(40)
    expect(new Set(names).size).toBe(40)
    expect(names).toContain(first)
    expect(names).toContain(second)
    if (category !== 'Bollywood') expect(names).not.toContain('Shah Rukh Khan')
    if (category === 'Superheroes from movies') {
      expect(names).not.toContain('Doctor Fate')
      expect(names).not.toContain('Hawkman')
      expect(namedButton('Select Loki').title).toContain('Tom Hiddleston')
      expect(namedButton('Select Groot').title).toContain('voice role')
      expect(namedButton('Select Groot').title).toContain('Vin Diesel')
      expect(namedButton('Select Loki').querySelector('img')?.getAttribute('src')).toContain('tom-hiddleston.jpg')
      expect(namedButton('Select Groot').querySelector('img')?.getAttribute('src')).toContain('vin-diesel.jpg')
      expect(namedButton('Select Iron Man').title).toContain('Robert Downey Jr.')
      click(namedButton('Select Iron Man'))
      expect(container.querySelector('[role="status"]')!.textContent).toContain('Actor photo: Robert Downey Jr.')
    }
    click(namedButton(`Select ${first}`))
    click(button('Lock in my secret star'))
    click(button('I am Player 2 - ready'))
    expect(Array.from(container.querySelectorAll('.game-star strong')).map(el => el.textContent)).toEqual(names)
    click(namedButton(`Select ${second}`))
    click(button('Lock in my secret star'))
    click(button('I am Player 1 - ready'))
    click(button('Make a final guess'))
    click(namedButton(`Guess ${second}`))
    click(button('Confirm final guess'))
    expect(container.textContent).toContain('Player 1 wins!')
    click(button('Restart'))
    click(labelled('Pass and play'))
    expect(['Bollywood', 'Cricketers', 'Superheroes from movies', 'Sitcom Characters', 'Harry Potter'].filter(label => container.querySelector(`button[aria-label="${label}"]`))).toHaveLength(5)
    expect(container.querySelectorAll('.game-star')).toHaveLength(0)
    passAndPlay(category === 'Cricketers' ? 'Sitcom Characters' : 'Cricketers')
    click(button('I am Player 1 - ready'))
    expect(container.querySelectorAll('.game-star[aria-pressed="true"]')).toHaveLength(0)
  })

  it('shuffles the board once per game and keeps the same order across both players and turns', () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(.999999)
    render('bollywood')
    click(button('I am Player 1 - ready'))
    const order = () => Array.from(container.querySelectorAll('.game-star strong')).map(name => name.textContent)
    const first = order()
    const calls = random.mock.calls.length
    click(namedButton('Select Shah Rukh Khan'))
    expect(order()).toEqual(first)
    click(button('Lock in my secret star'))
    click(button('I am Player 2 - ready'))
    expect(order()).toEqual(first)
    click(namedButton('Select Deepika Padukone'))
    click(button('Lock in my secret star'))
    click(button('I am Player 1 - ready'))
    click(namedButton('Eliminate Alia Bhatt'))
    expect(order()).toEqual(first)
    expect(random).toHaveBeenCalledTimes(calls)
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    random.mockReturnValue(0)
    click(button('Restart'))
    passAndPlay('Bollywood')
    click(button('I am Player 1 - ready'))
    const second = order()
    expect(second).not.toEqual(first)
    expect([...second].sort()).toEqual([...first].sort())
  })
  function namedButton(label: string) {
    const element = container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)
    if (!element) throw new Error(`Missing button: ${label}`)
    return element
  }
  function setup(first = 'Shah Rukh Khan', second = 'Deepika Padukone') {
    click(button('I am Player 1 - ready'))
    click(namedButton(`Select ${first}`))
    click(button('Lock in my secret star'))
    expect(container.querySelectorAll('.game-star')).toHaveLength(0)
    click(button('I am Player 2 - ready'))
    expect(container.querySelectorAll('.game-star[aria-pressed="true"]')).toHaveLength(0)
    click(namedButton(`Select ${second}`))
    click(button('Lock in my secret star'))
    expect(container.querySelectorAll('.game-star')).toHaveLength(0)
    click(button('I am Player 1 - ready'))
  }

  it('keeps secrets off handoff screens and allows the same star, with an explicit winning guess', () => {
    const { onRecord, onResult } = render('bollywood')
    expect(container.querySelectorAll('.game-star')).toHaveLength(0)
    click(button('I am Player 1 - ready'))
    expect(button('Lock in my secret star').disabled).toBe(true)
    click(namedButton('Select Shah Rukh Khan'))
    click(button('Lock in my secret star'))
    expect(container.textContent).not.toContain('Shah Rukh Khan')
    click(button('I am Player 2 - ready'))
    click(namedButton('Select Shah Rukh Khan'))
    click(button('Lock in my secret star'))
    expect(container.textContent).not.toContain('Shah Rukh Khan')
    click(button('I am Player 1 - ready'))
    click(button('Make a final guess'))
    expect(button('Confirm final guess').disabled).toBe(true)
    click(namedButton('Guess Shah Rukh Khan'))
    expect(container.textContent).not.toContain('Player 1 wins!')
    expect(onResult).not.toHaveBeenCalled()
    click(button('Confirm final guess'))
    expect(container.textContent).toContain('Player 1 wins!')
    expect(container.querySelector('.game-bollywood-reveal')!.textContent).toContain('Player 2 chose Shah Rukh Khan')
    expect(onRecord).not.toHaveBeenCalled()
    expect(onResult).toHaveBeenCalledExactlyOnceWith({ id: expect.any(String), game: 'bollywood', outcome: 'player-1-win' })
    expect(JSON.stringify(onResult.mock.calls)).not.toContain('Shah Rukh Khan')
    const confirm = vi.spyOn(window, 'confirm')
    click(button('Restart'))
    passAndPlay('Bollywood')
    expect(confirm).not.toHaveBeenCalled()
    expect(container.textContent).toContain('Pass to Player 1')
    expect(container.querySelectorAll('.game-star')).toHaveLength(0)
  })

  it('maintains separate reversible boards when passing turns and cancelling guesses', () => {
    render('bollywood')
    setup()
    click(namedButton('Eliminate Alia Bhatt'))
    click(button('End turn - pass device'))
    expect(container.querySelectorAll('.game-star')).toHaveLength(0)
    expect(container.textContent).not.toContain('Alia Bhatt')
    click(button('I am Player 2 - ready'))
    expect(namedButton('Eliminate Alia Bhatt').getAttribute('aria-pressed')).toBe('false')
    click(namedButton('Eliminate Salman Khan'))
    click(button('Make a final guess'))
    click(namedButton('Guess Ranbir Kapoor'))
    click(button('Cancel guess'))
    expect(container.querySelector('[aria-label="Eliminate Ranbir Kapoor"]')).not.toBeNull()
    click(button('End turn - pass device'))
    expect(container.textContent).toContain('Pass to Player 1')
    expect(container.textContent).not.toContain('wins!')
    click(button('I am Player 1 - ready'))
    expect(namedButton('Restore Alia Bhatt').getAttribute('aria-pressed')).toBe('true')
    expect(container.querySelector('[aria-label="Eliminate Salman Khan"]')).not.toBeNull()
    click(namedButton('Restore Alia Bhatt'))
    click(button('End turn - pass device'))
    click(button('I am Player 2 - ready'))
    expect(container.querySelector('[aria-label="Eliminate Ranbir Kapoor"]')).not.toBeNull()
    expect(container.querySelector('[aria-label="Restore Salman Khan"]')).not.toBeNull()
    click(button('Restore all cards'))
    expect(container.querySelectorAll('.game-star-eliminated')).toHaveLength(0)
    click(button('Make a final guess'))
    click(namedButton('Guess Shah Rukh Khan'))
    click(button('Confirm final guess'))
    expect(container.textContent).toContain('Player 2 wins!')
  })

  it.each([1, 2])('immediately awards the other player the win when Player %i confirms a wrong guess', guesser => {
    render('bollywood')
    setup()
    if (guesser === 2) {
      click(button('End turn - pass device'))
      click(button('I am Player 2 - ready'))
    }
    click(button('Make a final guess'))
    click(namedButton('Guess Ranbir Kapoor'))
    expect(container.querySelector('[role="status"]')!.textContent).toContain(`wrong final guess gives Player ${3 - guesser} the win`)
    expect(container.textContent).not.toContain('wins!')
    click(button('Confirm final guess'))
    expect(container.querySelector('h2')!.textContent).toBe(`Player ${3 - guesser} wins!`)
    expect(container.textContent).toContain(`Player ${guesser} guessed Ranbir Kapoor incorrectly`)
    expect(container.querySelectorAll('.game-star')).toHaveLength(0)
    expect(container.querySelector('.game-bollywood-reveal')!.textContent).toContain('Player 1 chose Shah Rukh Khan')
    expect(container.querySelector('.game-bollywood-reveal')!.textContent).toContain('Player 2 chose Deepika Padukone')
    const confirm = vi.spyOn(window, 'confirm')
    click(button('Restart'))
    passAndPlay('Bollywood')
    expect(confirm).not.toHaveBeenCalled()
    expect(container.querySelector('h3')!.textContent).toBe('Pass to Player 1')
    expect(container.querySelector('.game-bollywood-reveal')).toBeNull()
  })

  it('confirms discarding a private setup and resets secrets on restart', () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const { onBack } = render('bollywood')
    click(button('I am Player 1 - ready'))
    click(namedButton('Select Alia Bhatt'))
    click(button('Back to arcade'))
    click(button('Restart'))
    expect(confirm).toHaveBeenCalledTimes(2)
    expect(onBack).not.toHaveBeenCalled()
    expect(namedButton('Select Alia Bhatt').getAttribute('aria-pressed')).toBe('true')
    confirm.mockReturnValue(true)
    click(button('Restart'))
    passAndPlay('Bollywood')
    click(button('I am Player 1 - ready'))
    expect(container.querySelectorAll('.game-star[aria-pressed="true"]')).toHaveLength(0)
  })

  it('shows local portraits and credits, falling back visibly without breaking star selection', () => {
    render('bollywood')
    click(button('I am Player 1 - ready'))
    const card = namedButton('Select Shah Rukh Khan')
    const image = card.querySelector('img')!
    expect(image.getAttribute('src')).toBe('/stars/shah-rukh-khan.jpg')
    expect(container.querySelectorAll('.game-star')).toHaveLength(40)
    const credits = container.querySelector('.game-photo-credits')!
    const creditLinks = Array.from(credits.querySelectorAll('a'))
    expect(creditLinks.find(link => link.textContent === 'Shah Rukh Khan')?.href).toContain('commons.wikimedia.org/wiki/File:')
    expect(credits.textContent).toContain('Bollywood Hungama')
    expect(creditLinks.some(link => link.href === 'https://creativecommons.org/licenses/by/3.0')).toBe(true)
    act(() => image.dispatchEvent(new Event('error')))
    expect(card.querySelector('img')).toBeNull()
    expect(card.textContent).toContain('SRK')
    expect(card.textContent).toContain('Photo unavailable')
    click(card)
    click(button('Lock in my secret star'))
    expect(container.querySelector('.game-photo-credits')).toBeNull()
    expect(container.querySelectorAll('.game-star img')).toHaveLength(0)
    expect(container.textContent).not.toContain('Shah Rukh Khan')
  })
})

describe('memory lifecycle', () => {
  it('locks all input while a mismatch resolves and records a completed run once', () => {
    vi.spyOn(Math, 'random').mockReturnValue(.999)
    const { onRecord, onResult } = render('memory')
    expect(onResult).not.toHaveBeenCalled()
    const cards = () => Array.from(container.querySelectorAll<HTMLButtonElement>('.game-memory-card'))
    click(cards()[0])
    click(cards()[1])
    expect(cards().every(card => card.disabled)).toBe(true)
    click(cards()[2])
    expect(container.querySelectorAll('.game-card-open')).toHaveLength(2)
    advance(850)
    expect(cards().every(card => !card.disabled)).toBe(true)
    for (let i = 0; i < 8; i++) { click(cards()[i]); click(cards()[i + 8]) }
    expect(container.querySelectorAll('.game-card-matched')).toHaveLength(16)
    expect(onRecord).toHaveBeenCalledWith('memoryMoves', 9, 'min')
    expect(onRecord).toHaveBeenCalledWith('memoryTime', .9, 'max')
    advance(10000)
    expect(onRecord).toHaveBeenCalledTimes(2)
    expect(onResult).toHaveBeenCalledExactlyOnceWith({ id: expect.any(String), game: 'memory', outcome: 'completed' })
  })
  it('emits completion without a new personal best, but not on an abandoned restart', () => {
    vi.spyOn(Math, 'random').mockReturnValue(.999)
    const { onRecord, onResult, onRestart } = render('memory', { memoryMoves: 8, memoryTime: .1 })
    const cards = () => Array.from(container.querySelectorAll<HTMLButtonElement>('.game-memory-card'))
    click(cards()[0])
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    click(button('Restart'))
    expect(onRestart).toHaveBeenCalledOnce()
    expect(onResult).not.toHaveBeenCalled()
    for (let i = 0; i < 8; i++) { click(cards()[i]); advance(100); click(cards()[i + 8]) }
    expect(onRecord).not.toHaveBeenCalled()
    expect(onResult).toHaveBeenCalledOnce()
  })
  it('requires explicit consent before leaving or restarting active play', () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const { onBack } = render('memory')
    click(container.querySelector<HTMLButtonElement>('.game-memory-card')!)
    click(button('Back to arcade'))
    click(button('Restart'))
    expect(confirm).toHaveBeenCalledTimes(2)
    expect(onBack).not.toHaveBeenCalled()
    expect(container.querySelectorAll('.game-card-open')).toHaveLength(1)
    confirm.mockReturnValue(true)
    click(button('Restart'))
    expect(container.querySelectorAll('.game-card-open')).toHaveLength(0)
    expect(vi.getTimerCount()).toBe(0)
    click(button('Back to arcade'))
    expect(onBack).toHaveBeenCalledOnce()
  })
})

describe('movement controls', () => {
  it('leaves dashboard keys alone and prevents rapid snake reversals, then pauses on hide', () => {
    render('snake')
    click(button('Start run'))
    const board = container.querySelector<HTMLElement>('.game-snake')!
    expect(key(document, 'ArrowUp').defaultPrevented).toBe(false)
    advance(140)
    const cells = () => Array.from(board.querySelectorAll('.game-snake-cell'))
    expect(cells().indexOf(board.querySelector('.game-snake-head')!)).toBe(8 * 16 + 8)
    expect(key(board, 'ArrowUp').defaultPrevented).toBe(true)
    key(board, 'ArrowLeft')
    advance(140)
    expect(cells().indexOf(board.querySelector('.game-snake-head')!)).toBe(7 * 16 + 8)
    hide()
    const snapshot = board.innerHTML
    advance(1000)
    expect(board.innerHTML).toBe(snapshot)
    expect(container.textContent).toContain('Paused while the page was hidden')
  })
  it('does not spawn tiles on unchanged puzzle moves or handle keys outside its board', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const { onActivity } = render('2048')
    const board = container.querySelector<HTMLElement>('.game-puzzle')!
    const before = board.innerHTML
    expect(key(document, 'ArrowUp').defaultPrevented).toBe(false)
    expect(board.innerHTML).toBe(before)
    key(board, 'ArrowUp')
    expect(board.innerHTML).toBe(before)
    expect(onActivity).not.toHaveBeenCalled()
    key(board, 'ArrowLeft')
    const values = Array.from(board.children).map(tile => tile.textContent).filter(Boolean)
    expect(values).toEqual(['4', '2'])
    expect(onActivity).toHaveBeenCalledExactlyOnceWith({ kind: 'game', game: '2048', action: 'move', metrics: { score: 4, highestTile: 4 } })
  })
})

describe('reaction challenge', () => {
  it('cancels false starts and saves a valid result only once', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const { onRecord, onResult } = render('reaction')
    const pad = container.querySelector<HTMLButtonElement>('.game-reaction')!
    const status = () => container.querySelector('[role="status"]')!.textContent
    click(pad)
    expect(status()).toBe('Wait for GO…. Not yet. Let the signal come to you.')
    click(pad)
    expect(status()).toBe('A little too eager. False start, no record saved. Tap to retry.')
    expect(pad.textContent).toContain('too eager')
    expect(onRecord).not.toHaveBeenCalled()
    expect(onResult).not.toHaveBeenCalled()
    click(pad)
    expect(status()).toContain('Wait for GO')
    advance(6000)
    expect(pad.textContent).toContain('GO!')
    expect(status()).toBe('GO! React now.')
    advance(123)
    click(pad)
    expect(status()).toBe('Valid reaction: 4523 milliseconds.')
    expect(onRecord).toHaveBeenCalledWith('reactionMs', 4523, 'min')
    advance(6000)
    expect(onRecord).toHaveBeenCalledOnce()
    expect(onResult).toHaveBeenCalledExactlyOnceWith({ id: expect.any(String), game: 'reaction', outcome: 'completed' })
  })
  it('explains clicks on a hidden page instead of silently appearing stuck at idle', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const { onRecord } = render('reaction')
    const pad = container.querySelector<HTMLButtonElement>('.game-reaction')!
    hide()
    click(pad)
    expect(container.querySelector('[role="status"]')!.textContent).toContain('Page hidden: attempt invalidated')
    expect(vi.getTimerCount()).toBe(0)
    expect(onRecord).not.toHaveBeenCalled()
    Object.defineProperty(document, 'hidden', { configurable: true, value: false })
    act(() => document.dispatchEvent(new Event('visibilitychange')))
    click(pad)
    expect(container.querySelector('[role="status"]')!.textContent).toContain('Wait for GO')
    advance(1600)
    advance(123)
    click(pad)
    expect(onRecord).toHaveBeenCalledWith('reactionMs', 123, 'min')
  })
  it.each([0, 1700])('invalidates an attempt on page hide after %i ms', delay => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const { onRecord } = render('reaction')
    click(container.querySelector<HTMLButtonElement>('.game-reaction')!)
    advance(delay)
    hide()
    advance(6000)
    expect(container.textContent).toContain('Page hidden: attempt invalidated')
    expect(onRecord).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
  })
  it('cancels pending callbacks when a run is restarted', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const { onRecord } = render('reaction')
    click(container.querySelector<HTMLButtonElement>('.game-reaction')!)
    click(button('Restart'))
    expect(vi.getTimerCount()).toBe(0)
    advance(10000)
    expect(container.querySelector('.game-reaction')!.textContent).toContain('Find your focus')
    expect(onRecord).not.toHaveBeenCalled()
  })
})

describe('hidden stopwatch challenge', () => {
  it.each([[0, 1], [.999999, 20]])('offers inclusive random targets for random value %s', (random, target) => {
    vi.spyOn(Math, 'random').mockReturnValue(random)
    render('stopwatch')
    expect(container.querySelector('[role="status"]')!.textContent).toContain(`stop at ${target} seconds`)
  })

  it.each([[9500, 'too early', 500], [10250, 'too late', 250], [10000, 'Perfect timing', 0]])(
    'hides elapsed time during play and scores a %i ms run against ten seconds', (elapsed, verdict, error) => {
      vi.spyOn(Math, 'random').mockReturnValue(.45)
      const { onRecord } = render('stopwatch', { stopwatchErrorMs: 0 })
      click(button('Start'))
      advance(elapsed)
      expect(container.textContent).toContain('Hidden until you stop')
      expect(container.textContent).toContain('Best error0.000s')
      expect(container.textContent).not.toContain('You stopped at')
      click(button('Stop'))
      expect(container.querySelector('[role="status"]')!.textContent).toContain(verdict)
      expect(container.textContent).toContain(`You stopped at: ${(elapsed / 1000).toFixed(3)}s`)
      expect(onRecord).toHaveBeenCalledExactlyOnceWith('stopwatchErrorMs', error, 'min')
      advance(30000)
      expect(onRecord).toHaveBeenCalledOnce()
      vi.mocked(Math.random).mockReturnValue(.999999)
      click(button('New random target'))
      expect(container.querySelector('[role="status"]')!.textContent).toContain('stop at 20 seconds')
    },
  )

  it('invalidates a hidden run and requires confirmation before discarding active play', () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const { onRecord, onBack } = render('stopwatch')
    click(button('Start'))
    click(button('Back to arcade'))
    click(button('Restart'))
    expect(confirm).toHaveBeenCalledTimes(2)
    expect(onBack).not.toHaveBeenCalled()
    expect(container.querySelector('[aria-label="Stop stopwatch"]')).not.toBeNull()
    hide()
    expect(container.querySelector('[role="status"]')!.textContent).toContain('round invalidated')
    expect(onRecord).not.toHaveBeenCalled()
    click(button('Back to arcade'))
    expect(onBack).toHaveBeenCalledOnce()
    expect(confirm).toHaveBeenCalledTimes(2)
  })

  it('discards the previous run on restart and records only the new run', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const { onRecord } = render('stopwatch')
    click(button('Start'))
    advance(5000)
    click(button('Restart'))
    expect(onRecord).not.toHaveBeenCalled()
    click(button('Start'))
    advance(1000)
    click(button('Stop'))
    expect(onRecord).toHaveBeenCalledExactlyOnceWith('stopwatchErrorMs', 0, 'min')
    advance(0) // jsdom queues a selectionchange when the result takes focus
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('typing sprint', () => {
  it('starts on first input and completes at its actual deadline after a clock jump', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const { onRecord, onActivity } = render('typing')
    advance(60000)
    expect(container.textContent).toContain('30s')
    type('A tiny plant')
    expect(onActivity).toHaveBeenCalledExactlyOnceWith({ kind: 'game', game: 'typing', action: 'typed', metrics: { typed: 12, accuracy: 100 } })
    expect(JSON.stringify(onActivity.mock.calls)).not.toContain('A tiny plant')
    advance(1000)
    expect(container.textContent).toContain('29s')
    act(() => {
      vi.setSystemTime(Date.now() + 60000)
      window.dispatchEvent(new Event('focus'))
    })
    expect(container.querySelector('textarea')!.disabled).toBe(true)
    expect(container.textContent).toContain('5 WPM at 100% accuracy')
    expect(onRecord).toHaveBeenCalledWith('typingWpm', 5, 'max')
    expect(onRecord).toHaveBeenCalledWith('typingAccuracy', 100, 'max')
    advance(30000)
    expect(onRecord).toHaveBeenCalledTimes(2)
  })
  it('blocks pasted text and disqualifies the run from records', () => {
    const { onRecord } = render('typing')
    const input = container.querySelector('textarea')!
    const paste = new Event('paste', { bubbles: true, cancelable: true })
    act(() => input.dispatchEvent(paste))
    expect(paste.defaultPrevented).toBe(true)
    type('A tiny plant')
    advance(30000)
    expect(container.textContent).toContain('Practice only')
    expect(onRecord).not.toHaveBeenCalled()
  })
})

describe('computer turn lifecycle', () => {
  it('blocks extra human moves while thinking and cancels the computer on restart', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const { onRecord } = render('tictactoe')
    click(button('Start game'))
    const squares = () => Array.from(container.querySelectorAll<HTMLButtonElement>('.game-ttt-cell'))
    click(squares()[0])
    click(squares()[1])
    const marked = (mark: string) => squares().filter(square => square.getAttribute('aria-label')!.endsWith(`: ${mark}`))
    expect(marked('X')).toHaveLength(1)
    expect(squares().every(square => square.disabled)).toBe(true)
    click(button('Restart'))
    advance(1000)
    click(button('Start game'))
    expect(squares().every(square => !square.disabled && square.getAttribute('aria-label')!.endsWith(': empty'))).toBe(true)
    expect(onRecord).not.toHaveBeenCalled()
    click(squares()[0])
    advance(350)
    expect(marked('O')).toEqual([squares()[4]])
    expect(squares()[1].disabled).toBe(false)
  })
})

describe('Opponent choice on the setup', () => {
  it.each([['bollywood', 'Set up Whodunit'], ['hangman', 'Set up Hangman'], ['battleship', 'Set up Battleship']] as const)('opens %s on its one setup screen', (game, title) => {
    const onMode = vi.fn()
    act(() => root.render(<GamePanel game={game} bests={{}} onRecord={vi.fn()} onBack={vi.fn()} onMode={onMode} />))
    expect(container.querySelector('h2')?.textContent).toBe(title)
    expect(document.activeElement).toBe(container.querySelector('h2'))
    expect(labelled('Pass and play').textContent).toContain('share this screen')
    expect(labelled('Against the computer').textContent).toContain('On your own')
    expect(labelled('Online with friends')).toBeTruthy()
    expect(Array.from(container.querySelectorAll('button')).some(element => element.textContent?.includes('Restart'))).toBe(false)
    expect(onMode).not.toHaveBeenCalled()
  })
  it('reports duo and solo choices and renders the solo screen', () => {
    const { onMode } = render('hangman')
    expect(onMode).toHaveBeenLastCalledWith('duo')
    act(() => root.render(<GamePanel key="solo" game="battleship" bests={{}} onRecord={vi.fn()} onBack={vi.fn()} onMode={onMode} />))
    click(labelled('Against the computer'))
    click(button('Start game'))
    expect(onMode).toHaveBeenLastCalledWith('solo')
    expect(container.textContent).not.toContain('coming soon')
    expect(button('Random layout')).toBeTruthy()
  })
  it('returns to the setup on restart and reports no mode', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const { onMode, onRestart } = render('battleship')
    click(button('Restart'))
    expect(onRestart).toHaveBeenCalledOnce()
    expect(onMode).toHaveBeenLastCalledWith(null)
    expect(container.querySelector('h2')!.textContent).toBe('Set up Battleship')
  })
  it('does not offer an opponent choice for solo-only games', () => {
    act(() => root.render(<GamePanel game="memory" bests={{}} onRecord={vi.fn()} onBack={vi.fn()} />))
    expect(container.textContent).not.toContain('Who you play')
  })
})
