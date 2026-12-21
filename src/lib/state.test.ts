import { afterEach, describe, expect, it, vi } from 'vitest'
import { BASE_TITLE, dailyThought, initialState, loadState, nextDeadline, parseState, remaining, tabTitle, targetLabel } from './state'

afterEach(() => vi.unstubAllEnvs())

describe('tab title', () => {
  it('uses the base title without a timer or while hidden', () => {
    expect(tabTitle(null, false, false)).toBe(BASE_TITLE)
    expect(tabTitle(600, false, true)).toBe(BASE_TITLE)
    expect(tabTitle(0, true, true)).toBe(BASE_TITLE)
  })
  it('says it is your turn in the title, ahead of the countdown', () => {
    expect(tabTitle(600, false, false, true)).toBe('Your turn · Poker · Office Sidequests')
    expect(tabTitle(null, false, false, true)).toBe('Your turn · Poker · Office Sidequests')
    expect(tabTitle(600, false, false, false)).toContain('left')
  })
  it('shows a finish message when complete', () => {
    expect(tabTitle(0, true, false)).toBe('✓ Finish line reached · Office Sidequests')
  })
  it('shows hours and minutes left, rounding minutes up', () => {
    expect(tabTitle(6120, false, false)).toBe('1:42 left · Office Sidequests')
    expect(tabTitle(59, false, false)).toBe('0:01 left · Office Sidequests')
    expect(tabTitle(61, false, false)).toBe('0:02 left · Office Sidequests')
    expect(tabTitle(3600, false, false)).toBe('1:00 left · Office Sidequests')
    expect(tabTitle(30 * 3600, false, false)).toBe('30:00 left · Office Sidequests')
  })
})

describe('finish-time countdown', () => {
  it('uses today for future times and tomorrow for times already passed', () => {
    const now = new Date(2026, 11, 31, 16, 0).getTime()
    expect(nextDeadline('18:30', now)).toBe(new Date(2026, 11, 31, 18, 30).getTime())
    expect(nextDeadline('15:00', now)).toBe(new Date(2027, 0, 1, 15, 0).getTime())
    expect(nextDeadline('16:00', now)).toBe(new Date(2027, 0, 1, 16, 0).getTime())
  })
  it('rolls over by calendar date across daylight saving', () => {
    vi.stubEnv('TZ', 'America/New_York')
    const now = new Date(2026, 2, 7, 23).getTime()
    const next = nextDeadline('22:30', now)
    expect(new Date(next).getHours()).toBe(22)
    expect(new Date(next).getDate()).toBe(8)
  })
  it('rejects invalid time input', () => {
    for (const time of ['', '25:01', '12:60', '9:00']) expect(() => nextDeadline(time, Date.now())).toThrow()
  })
  it('derives remaining time from elapsed wall time and never becomes negative', () => {
    expect(remaining(10_000, 1_500)).toBe(9)
    expect(remaining(10_000, 9_999)).toBe(1)
    expect(remaining(10_000, 20_000)).toBe(0)
  })
  it('displays the resolved overnight date', () => {
    const now = new Date(2026, 11, 31, 23).getTime()
    expect(targetLabel(nextDeadline('01:00', now), now)).toContain('Tomorrow')
  })
})

describe('saved state', () => {
  it('restores an absolute deadline and marks expired timers complete without rolling over', () => {
    const state = { ...initialState, timer: { id: 'one', start: 1000, deadline: 5000, completed: false } }
    expect(parseState(state, 3000).timer?.deadline).toBe(5000)
    expect(parseState(state, 6000).timer).toEqual({ ...state.timer, completed: true })
  })
  it('keeps already-completed timers complete even if the system clock moves back', () => {
    const state = { ...initialState, timer: { id: 'one', start: 1000, deadline: 5000, completed: true } }
    expect(parseState(state, 2000).timer?.completed).toBe(true)
  })
  it('reports corrupt and unavailable storage rather than silently pretending to restore it', () => {
    expect(loadState({ getItem: () => '{bad' }, 1000).error).toContain('Could not restore')
    expect(loadState({ getItem: () => { throw new Error('Access denied') } }, 1000).error).toContain('Access denied')
    expect(loadState({ getItem: () => null }, 1000).error).toBe('')
  })
  it('rejects invalid preferences and malformed timers', () => {
    expect(() => parseState({ ...initialState, theme: 'unknown' }, 1000)).toThrow()
    expect(() => parseState({ ...initialState, bests: { score: -3 } }, 1000)).toThrow()
    expect(() => parseState({ ...initialState, timer: { id: 'x', start: 2000, deadline: 1000, completed: false } }, 1000)).toThrow()
  })
  it('keeps the original thought stable throughout the local day', () => {
    expect(dailyThought(new Date(2026, 10, 4, 0, 1).getTime())).toBe(dailyThought(new Date(2026, 10, 4, 23, 59).getTime()))
  })
})
