// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PlayMoment } from '../companion/dialogue'
import { GamePanel } from './GamePanel'
import { Bollywood } from './lazy-games'
import rosters from './whodunit-rosters.json'
import suppliedPhotos from './whodunit-supplied-photos.json'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let container: HTMLDivElement
let root: Root

beforeAll(async () => { await Bollywood.preload() })

beforeEach(() => {
  HTMLElement.prototype.scrollIntoView = vi.fn()
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  vi.spyOn(Math, 'random').mockReturnValue(0)
})
afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.restoreAllMocks()
})

function button(text: string) {
  const result = Array.from(container.querySelectorAll('button')).find(b => b.textContent?.includes(text) || b.getAttribute('aria-label') === text)
  if (!result) throw new Error(`Missing button: ${text}`)
  return result
}
function click(element: HTMLElement) { act(() => element.click()) }
function metric(label: string) {
  const item = Array.from(container.querySelectorAll('.stat-card')).find(element => element.textContent?.startsWith(label))
  return item?.querySelector('strong')?.textContent
}
function start(category = 'Sitcom Characters') {
  const onRecord = vi.fn()
  const onResult = vi.fn()
  const moments: PlayMoment[] = []
  act(() => root.render(<GamePanel game="bollywood" bests={{}} onRecord={onRecord} onBack={vi.fn()} onResult={onResult} onMoment={moment => moments.push(moment)} />))
  click(button('Against the computer'))
  click(button(category))
  click(button('Start game'))
  return { onRecord, onResult, moments }
}
const sitcom = (fields: Partial<Extract<PlayMoment, { game: 'bollywood' }>>): PlayMoment =>
  ({ game: 'bollywood', event: 'start', category: 'sitcoms', question: null, answer: null, remaining: 40, ...fields })
function expectNoNames(moments: PlayMoment[]) {
  const text = JSON.stringify(moments)
  for (const category of rosters) for (const [name, subject] of category.entries) {
    expect(text).not.toContain(name)
    if (subject) expect(text).not.toContain(subject)
  }
}

describe('Whodunit vs computer', () => {
  it('eliminates non-matching candidates and records the question history', () => {
    start()
    expect(metric('Candidates left')).toBe('40')
    click(button('Is the character from The Office?'))
    expect(container.querySelector('.game-whosolo-history')!.textContent).toBe('Q: Is the character from The Office? — No · ruled out 11')
    expect(metric('Questions asked')).toBe('1')
    expect(metric('Candidates left')).toBe('29')
    expect(container.querySelectorAll('.game-star-eliminated')).toHaveLength(11)
    expect(container.querySelector('[aria-label="Question menu"]')!.textContent).not.toContain('The Office')
    click(button('Is the character from Friends?'))
    expect(container.querySelector('.game-whosolo-history')!.textContent).toContain('Q: Is the character from Friends? — Yes')
    expect(metric('Candidates left')).toBe('6')
  })

  it('emits only allowlisted moments and wins on a correct final guess', () => {
    const { moments, onResult, onRecord } = start()
    expect(moments).toEqual([sitcom({ event: 'start' })])
    click(button('Is the character from The Office?'))
    expect(moments).toHaveLength(1)
    click(button('Is the character from Friends?'))
    expect(moments[1]).toEqual(sitcom({ event: 'big-elimination', question: 'sitcom-friends', answer: true, remaining: 6 }))
    click(button('Is the character a woman?'))
    expect(moments.slice(2)).toEqual([
      sitcom({ event: 'big-elimination', question: 'sitcom-woman', answer: true, remaining: 3 }),
      sitcom({ event: 'few-left', question: 'sitcom-woman', answer: true, remaining: 3 }),
    ])
    click(button('Make a final guess'))
    click(button('Guess Rachel Green'))
    click(button('Confirm final guess'))
    expect(moments.at(-1)).toEqual(sitcom({ event: 'win', remaining: 3 }))
    expect(onResult).toHaveBeenCalledTimes(1)
    expect(onResult.mock.calls[0][0]).toMatchObject({ game: 'bollywood', outcome: 'win' })
    expect(onRecord).toHaveBeenCalledWith('whodunitSoloQuestions', 3, 'min')
    expect(container.textContent).toContain('Rachel Green')
    expectNoNames(moments)
  })

  it('loses on a wrong final guess, reveals the secret, and records nothing', () => {
    const { moments, onResult, onRecord } = start()
    click(button('Is the character from Friends?'))
    click(button('Make a final guess'))
    click(button('Guess Ross Geller'))
    click(button('Cancel guess'))
    expect(onResult).not.toHaveBeenCalled()
    click(button('Make a final guess'))
    click(button('Guess Ross Geller'))
    click(button('Confirm final guess'))
    expect(moments.at(-1)).toEqual(sitcom({ event: 'loss', remaining: 6 }))
    expect(onResult).toHaveBeenCalledTimes(1)
    expect(onResult.mock.calls[0][0]).toMatchObject({ outcome: 'loss' })
    expect(onRecord).not.toHaveBeenCalledWith('whodunitSoloQuestions', expect.anything(), expect.anything())
    expect(container.textContent).toContain('the secret candidate was Rachel Green')
    expectNoNames(moments)
  })

  it.each(suppliedPhotos)('shows the supplied photo for $name without Wikimedia or license links', ({ category, name, src }) => {
    const roster = rosters.find(roster => roster.id === category)!
    expect(roster.entries.map(([entry]) => entry)).toContain(name)
    start(roster.label)
    const card = Array.from(container.querySelectorAll('.game-star')).find(card => card.textContent === name)!
    expect(card.querySelector('img')!.getAttribute('src')).toBe(`${import.meta.env.BASE_URL}${src}`)
    expect(Object.keys(import.meta.glob('/public/**/*'))).toContain(`/public/${src}`)
    const credit = Array.from(container.querySelectorAll('.game-photo-credits li')).find(item => item.textContent?.startsWith(name))!
    expect(credit.textContent).toBe(`${name} - supplied by the project owner; source and license not recorded`)
    expect(credit.querySelector('a')).toBeNull()
  })

  it('shows the companion hint', () => {
    start()
    expect(container.textContent).toContain('Your desk companion roots for the computer when connected to the AI.')
  })
})
