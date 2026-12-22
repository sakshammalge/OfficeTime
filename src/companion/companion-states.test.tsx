// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { activeModel } from '../../companion.config'
import { CompanionSlot, CompanionSlotProvider } from '../shell/CompanionSlot'
import { Companion, type CompanionHandle } from './Companion'
import { characters, preferenceKey, themeCharacters } from './dialogue'
import type { CompanionProps } from './useCompanion'
const gojo = characters[themeCharacters.anime]

const initial: CompanionProps = { timer: null, now: 1_900_000_000_000, suppressed: false, resultOnly: false, result: null }
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } })
const fetcher = vi.fn<typeof fetch>()
beforeEach(() => {
  localStorage.clear()
  window.history.replaceState(null, '', '/')
  fetcher.mockReset()
  fetcher.mockImplementation(async url => String(url).endsWith('/status') ? json({ model: activeModel }) : json({ text: 'Hello there.', model: activeModel }))
  vi.stubGlobal('fetch', fetcher)
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })
const settle = () => act(async () => { await new Promise(resolve => setTimeout(resolve)) })
const inSlot = (props: Partial<CompanionProps> = {}) => <CompanionSlotProvider><CompanionSlot /><Companion {...initial} {...props} /></CompanionSlotProvider>
const bubble = () => document.querySelector('.companion-speech')

it('greets on Home with a line the site already has, without asking a model, until dismissed', async () => {
  const view = render(inSlot())
  await settle()
  expect(bubble()?.textContent).toContain(`${gojo.name} is ${gojo.activity[0].toLowerCase()}${gojo.activity.slice(1)}`)
  expect(fetcher.mock.calls.filter(([url]) => String(url).endsWith('/chat'))).toHaveLength(0)
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss companion reaction' }))
  expect(bubble()).toBeNull()
  view.rerender(inSlot({ now: initial.now + 1000 }))
  expect(bubble()).toBeNull()
})
it.each([
  ['away from Home', '#/arcade', {}],
  ['beside a public match result', '', { resultOnly: true }],
  ['during private play', '', { suppressed: true }],
] as const)('does not greet %s', async (_, hash, props) => {
  window.history.replaceState(null, '', `/${hash}`)
  render(inSlot(props))
  await settle()
  expect(bubble()).toBeNull()
})
it('does not greet while reactions are muted', async () => {
  localStorage.setItem(preferenceKey, JSON.stringify({ hidden: false, minimized: false, muted: true }))
  render(inSlot())
  await settle()
  expect(bubble()).toBeNull()
})
it('opens an empty chat with the privacy note ahead of the first message, sends on Enter and keeps settings in a menu', async () => {
  render(<Companion {...initial} />)
  fireEvent.click(screen.getByRole('button', { name: `Chat with ${gojo.name}` }))
  await settle()
  expect(screen.getByRole('heading', { name: 'Say hello to Gojo' })).toBeTruthy()
  expect(screen.getByText(/Replies come from Google Gemini/)).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Hide companion' })).toBeNull()
  const box = screen.getByLabelText(`Message ${gojo.name}`)
  fireEvent.change(box, { target: { value: 'Hi' } })
  await act(async () => { fireEvent.keyDown(box, { key: 'Enter' }) })
  await settle()
  expect(screen.getByRole('log').textContent).toContain('Hello there.')
  expect(screen.queryByRole('heading', { name: 'Say hello to Gojo' })).toBeNull()
  const settings = screen.getByRole('button', { name: 'Companion settings' })
  fireEvent.click(settings)
  fireEvent.keyDown(screen.getByRole('button', { name: 'Hide companion' }), { key: 'Escape' })
  expect(screen.queryByRole('button', { name: 'Hide companion' })).toBeNull()
  expect(screen.getByRole('dialog')).toBeTruthy()
  expect(document.activeElement).toBe(settings)
})
it('returns focus to whatever opened the chat, such as the tab bar button', async () => {
  const handle: { current: CompanionHandle | null } = { current: null }
  render(<><button onClick={() => handle.current?.openChat()}>Chat tab</button><Companion {...initial} handle={handle} /></>)
  const tab = screen.getByRole('button', { name: 'Chat tab' })
  tab.focus()
  act(() => { fireEvent.click(tab) })
  await settle()
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(document.activeElement).toBe(tab)
})
it('makes the page behind the phone sheet inert, and releases it on close', async () => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('max-width') }))
  render(<><main id="main"><button>Behind</button></main><Companion {...initial} /></>)
  const main = document.getElementById('main')!
  fireEvent.click(screen.getByRole('button', { name: `Chat with ${gojo.name}` }))
  await settle()
  expect(main.inert).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Close companion chat' }))
  expect(main.inert).toBe(false)
})
it('puts the phone sheet away when the visitor goes elsewhere', async () => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('max-width') }))
  render(<><nav className="tabbar"><a>Home</a></nav><Companion {...initial} /></>)
  const open = async () => { fireEvent.click(screen.getByRole('button', { name: `Chat with ${gojo.name}` })); await settle() }
  await open()
  act(() => { fireEvent.click(screen.getByText('Home')) })
  expect(screen.queryByRole('dialog')).toBeNull()
  await open()
  await act(async () => { window.history.pushState(null, '', '/#/arcade'); window.dispatchEvent(new PopStateEvent('popstate')) })
  expect(screen.queryByRole('dialog')).toBeNull()
})
