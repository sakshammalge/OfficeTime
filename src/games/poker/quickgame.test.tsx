// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Poker } from '../Poker'
import { FakeSocket, seat, state, view, welcome } from './test-utils'

const props = { bests: {}, onRecord: vi.fn(), onActive: vi.fn() }
beforeEach(() => {
  vi.useFakeTimers()
  sessionStorage.clear()
  localStorage.clear()
  FakeSocket.reset()
  vi.stubGlobal('WebSocket', FakeSocket)
  window.history.replaceState(null, '', '/')
})
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals() })
const say = (value: unknown) => act(() => FakeSocket.last.say(value))
const types = () => FakeSocket.last.messages().map(message => message.type).filter(type => type !== 'ping')
const table = (bots: number) => {
  const seats = view().seats.map((_, i) => i === 0 ? seat(0, { name: 'Player', isHost: true }) : i <= bots ? seat(i, { name: `Bot ${i}`, isBot: true }) : null)
  return view({ phase: 'waiting', isHost: true, you: 0, seats })
}
async function quick() {
  render(<Poker {...props} />)
  fireEvent.click(screen.getByRole('button', { name: 'Quick game' }))
  await act(async () => FakeSocket.last.open())
  await say(welcome())
}

it('creates a table, seats three bots one reply at a time and deals once', async () => {
  await quick()
  expect(FakeSocket.last.messages()[0]).toEqual({ type: 'create', name: 'Player' })
  for (let bots = 0; bots <= 3; bots++) await say(state(table(bots)))
  expect(types()).toEqual(['create', 'addBot', 'addBot', 'addBot', 'start'])
  await say(state(table(3)))
  expect(types()).toHaveLength(5)
})

it('stops after a server error and leaves an ordinary table', async () => {
  await quick()
  await say(state(table(0)))
  await say({ type: 'error', code: 'rateLimited', message: 'Slow down.' })
  await say(state(table(0)))
  expect(types()).toEqual(['create', 'addBot'])
})

it('does not carry on after a reconnect', async () => {
  await quick()
  await say(state(table(0)))
  await act(async () => { FakeSocket.last.drop(1006); await vi.advanceTimersByTimeAsync(3000) })
  await act(async () => FakeSocket.last.open())
  await say(welcome())
  await say(state(table(1)))
  expect(types()).toEqual(['resume'])
})
