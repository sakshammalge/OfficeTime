// @vitest-environment jsdom
import { StrictMode } from 'react'
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { usePokerTable } from './usePokerTable'
import { FakeSocket, TOKEN, state, view, welcome } from './test-utils'

beforeEach(() => {
  vi.useFakeTimers()
  sessionStorage.clear()
  localStorage.clear()
  FakeSocket.reset()
  vi.stubGlobal('WebSocket', FakeSocket)
  vi.spyOn(Math, 'random').mockReturnValue(0.5)
})
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks() })
const advance = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms) })
const say = (socket: FakeSocket, value: unknown) => act(() => socket.say(value))
const drop = (socket: FakeSocket, code?: number) => act(() => socket.drop(code))
const open = (socket: FakeSocket) => act(() => socket.open())
const seated = () => sessionStorage.setItem('office-sidequests:poker:session', JSON.stringify({ code: 'ABC234', token: TOKEN }))
async function live() {
  seated()
  const hook = renderHook(() => usePokerTable())
  await open(FakeSocket.last)
  await say(FakeSocket.last, welcome())
  await say(FakeSocket.last, state(view()))
  return hook
}

it('creates a table, keeps the token in sessionStorage only and shows the first state', async () => {
  const hook = renderHook(() => usePokerTable())
  expect(hook.result.current.status).toBe('idle')
  act(() => hook.result.current.create('Ann'))
  expect(FakeSocket.last.url).toMatch(/^ws:\/\/.+\/api\/poker$/)
  await open(FakeSocket.last)
  expect(FakeSocket.last.messages()).toEqual([{ type: 'create', name: 'Ann' }])
  await say(FakeSocket.last, welcome())
  await say(FakeSocket.last, state(view()))
  expect(hook.result.current.status).toBe('live')
  expect(hook.result.current.table?.code).toBe('ABC234')
  expect(JSON.parse(sessionStorage.getItem('office-sidequests:poker:session')!)).toEqual({ code: 'ABC234', token: TOKEN })
  expect(JSON.stringify({ ...localStorage })).not.toContain(TOKEN)
  expect(document.body.innerHTML).not.toContain(TOKEN)
})
it('joins with a code and reports a wrong code in the lobby', async () => {
  const hook = renderHook(() => usePokerTable())
  act(() => hook.result.current.join('ABC234', 'Bea'))
  await open(FakeSocket.last)
  expect(FakeSocket.last.messages()).toEqual([{ type: 'join', code: 'ABC234', name: 'Bea' }])
  await say(FakeSocket.last, { type: 'error', code: 'notFound', message: 'That table or seat is not available.' })
  expect(hook.result.current.status).toBe('idle')
  expect(hook.result.current.error).toContain('not available')
  expect(sessionStorage.getItem('office-sidequests:poker:session')).toBeNull()
})
it('resumes a saved seat on mount', async () => {
  seated()
  const hook = renderHook(() => usePokerTable())
  expect(hook.result.current.status).toBe('connecting')
  await open(FakeSocket.last)
  expect(FakeSocket.last.messages()).toEqual([{ type: 'resume', code: 'ABC234', token: TOKEN }])
})
it('clears the session and says the table ended when resume finds nothing', async () => {
  seated()
  const hook = renderHook(() => usePokerTable())
  await open(FakeSocket.last)
  await say(FakeSocket.last, { type: 'error', code: 'notFound', message: 'gone' })
  expect(hook.result.current.status).toBe('idle')
  expect(hook.result.current.notice).toContain('table has ended')
  expect(sessionStorage.getItem('office-sidequests:poker:session')).toBeNull()
})
it('ignores invalid frames', async () => {
  const hook = await live()
  const before = hook.result.current
  await say(FakeSocket.last, 'not json')
  await say(FakeSocket.last, { type: 'state', table: { code: 'x' } })
  await say(FakeSocket.last, { type: 'surprise' })
  expect(hook.result.current.table).toBe(before.table)
  expect(hook.result.current.status).toBe('live')
})
it('reconnects with growing, jittered delays capped near 15 seconds, then resumes', async () => {
  const hook = await live()
  const delays = [1000, 2000, 4000, 8000, 15000, 15000]
  for (const delay of delays) {
    const count = FakeSocket.all.length
    await drop(FakeSocket.last, 1006)
    expect(hook.result.current.status).toBe('reconnecting')
    await advance(delay - 1)
    expect(FakeSocket.all).toHaveLength(count)
    await advance(1)
    expect(FakeSocket.all).toHaveLength(count + 1)
  }
  await open(FakeSocket.last)
  expect(FakeSocket.last.messages()).toEqual([{ type: 'resume', code: 'ABC234', token: TOKEN }])
  await say(FakeSocket.last, welcome())
  await say(FakeSocket.last, state(view({ seq: 9 })))
  expect(hook.result.current.status).toBe('live')
  await drop(FakeSocket.last, 4007)
  await advance(1000)
  expect(FakeSocket.all).toHaveLength(delays.length + 2)
})
it('retries at once when the browser comes back online', async () => {
  await live()
  const count = FakeSocket.all.length
  await drop(FakeSocket.last, 1001)
  act(() => { window.dispatchEvent(new Event('online')) })
  expect(FakeSocket.all).toHaveLength(count + 1)
})
it('shows waking after a few seconds of the first connection instead of failing, then gives up politely', async () => {
  seated()
  const hook = renderHook(() => usePokerTable())
  await advance(4000)
  expect(hook.result.current.status).toBe('waking')
  for (let i = 0; i < 60 && hook.result.current.status !== 'failed'; i++) {
    await drop(FakeSocket.last, 1006)
    await advance(16_000)
  }
  expect(hook.result.current.status).toBe('failed')
  expect(hook.result.current.error).toContain('retry')
  act(() => hook.result.current.retry())
  expect(FakeSocket.live.length).toBe(1)
})
it('does not reconnect when the seat is opened in another window, and can take it back', async () => {
  const hook = await live()
  const count = FakeSocket.all.length
  await say(FakeSocket.last, { type: 'closed', reason: 'This seat was opened in another window.' })
  await drop(FakeSocket.last, 4001)
  expect(hook.result.current.status).toBe('replaced')
  await advance(60_000)
  expect(FakeSocket.all).toHaveLength(count)
  act(() => hook.result.current.retry())
  await open(FakeSocket.last)
  expect(FakeSocket.last.messages()).toEqual([{ type: 'resume', code: 'ABC234', token: TOKEN }])
})
it.each([[4002, 'The table closed.'], [4003, 'The host removed you from the table.'], [4004, 'You left the table.']])('returns to the lobby with the reason on close %i', async (code, reason) => {
  const hook = await live()
  await say(FakeSocket.last, { type: 'closed', reason })
  await drop(FakeSocket.last, code)
  expect(hook.result.current.status).toBe('idle')
  expect(hook.result.current.table).toBeNull()
  expect(hook.result.current.notice).toBe(reason)
  expect(sessionStorage.getItem('office-sidequests:poker:session')).toBeNull()
  await advance(60_000)
  expect(FakeSocket.live).toHaveLength(0)
})
it.each([1008, 1009, 1003, 4006])('does not reconnect automatically after close %i', async code => {
  const hook = await live()
  const count = FakeSocket.all.length
  await drop(FakeSocket.last, code)
  expect(hook.result.current.status).toBe('failed')
  await advance(60_000)
  expect(FakeSocket.all).toHaveLength(count)
  expect(sessionStorage.getItem('office-sidequests:poker:session')).not.toBeNull()
  act(() => hook.result.current.retry())
  expect(FakeSocket.all).toHaveLength(count + 1)
})
it('opens a new connection after an unauthenticated timeout (4005)', async () => {
  await live()
  const count = FakeSocket.all.length
  await drop(FakeSocket.last, 4005)
  expect(FakeSocket.all).toHaveLength(count + 1)
})
it('ignores events from a stale socket', async () => {
  const hook = await live()
  const old = FakeSocket.last
  await drop(old, 1006)
  await advance(1000)
  const fresh = FakeSocket.last
  await open(fresh)
  await say(fresh, welcome())
  await say(fresh, state(view({ seq: 7 })))
  await say(old, state(view({ seq: 99 })))
  await drop(old, 4002)
  expect(hook.result.current.table?.seq).toBe(7)
  expect(hook.result.current.status).toBe('live')
  expect(sessionStorage.getItem('office-sidequests:poker:session')).not.toBeNull()
})
it('keeps one live connection under StrictMode double mounting and resumes once', async () => {
  seated()
  renderHook(() => usePokerTable(), { wrapper: StrictMode })
  expect(FakeSocket.live).toHaveLength(1)
  await open(FakeSocket.last)
  expect(FakeSocket.last.messages()).toEqual([{ type: 'resume', code: 'ABC234', token: TOKEN }])
  expect(FakeSocket.all.slice(0, -1).every(socket => socket.closedWith !== null)).toBe(true)
})
it('closes the socket on unmount but keeps the seat, and an explicit leave sends leave and forgets it', async () => {
  const hook = await live()
  const socket = FakeSocket.last
  hook.unmount()
  expect(socket.closedWith).not.toBeNull()
  expect(sessionStorage.getItem('office-sidequests:poker:session')).not.toBeNull()
  const second = renderHook(() => usePokerTable())
  await open(FakeSocket.last)
  await say(FakeSocket.last, welcome())
  await say(FakeSocket.last, state(view()))
  const current = FakeSocket.last
  act(() => second.result.current.leave())
  expect(current.messages().at(-1)).toEqual({ type: 'leave' })
  expect(sessionStorage.getItem('office-sidequests:poker:session')).toBeNull()
  expect(second.result.current.table).toBeNull()
})
it('sends one action at a time with the handId and seq on screen until a state or error arrives', async () => {
  const hook = await live()
  const socket = FakeSocket.last
  act(() => { hook.result.current.act('call') })
  expect(hook.result.current.busy).toBe(true)
  act(() => { hook.result.current.act('fold') })
  expect(socket.messages().filter(message => message.type === 'action')).toEqual([{ type: 'action', handId: 1, seq: 3, action: 'call' }])
  await say(socket, state(view({ seq: 4, turn: 1 })))
  expect(hook.result.current.busy).toBe(false)
  act(() => { hook.result.current.act('raise', 120) })
  expect(socket.messages().at(-1)).toEqual({ type: 'action', handId: 1, seq: 4, action: 'raise', to: 120 })
  await say(socket, { type: 'error', code: 'stale', message: 'Too late.' })
  expect(hook.result.current.busy).toBe(false)
  expect(hook.result.current.error).toBe('Too late.')
})
it('pings every 20 seconds and treats 45 seconds of silence as a dropped connection', async () => {
  const hook = await live()
  const socket = FakeSocket.last
  await advance(20_000)
  expect(socket.messages().filter(message => message.type === 'ping')).toHaveLength(1)
  await say(socket, { type: 'pong' })
  await advance(25_000)
  expect(hook.result.current.status).toBe('live')
  await advance(25_000)
  expect(hook.result.current.status).toBe('reconnecting')
})
it('survives storage that throws', async () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('denied') })
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('denied') })
  const hook = renderHook(() => usePokerTable())
  act(() => hook.result.current.create('Ann'))
  await open(FakeSocket.last)
  await say(FakeSocket.last, welcome())
  await say(FakeSocket.last, state(view()))
  expect(hook.result.current.status).toBe('live')
})
