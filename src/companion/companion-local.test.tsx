// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Companion } from './Companion'
import { characters, themeCharacters } from './dialogue'
import type { CompanionProps } from './useCompanion'
// Read from the theme mapping, so these tests hold whichever characters the themes use.
const anime = characters[themeCharacters.anime].name

vi.mock('../../companion.config', async importOriginal => {
  const original = await importOriginal<typeof import('../../companion.config')>()
  return {
    ...original,
    companionConfig: { ...original.companionConfig, provider: 'local' as const },
    activeModel: original.companionConfig.modelId,
    providerLabel: 'Local AI',
  }
})
const initial: CompanionProps = { timer: null, now: 1_900_000_000_000, suppressed: false, resultOnly: false, result: null }
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } })
const fetcher = vi.fn<typeof fetch>()
beforeEach(() => {
  localStorage.clear()
  fetcher.mockReset()
  vi.stubGlobal('fetch', fetcher)
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })
it('keeps local wording, with no Google notice, when the provider is local', async () => {
  fetcher.mockImplementation(async url => String(url).endsWith('/status') ? json({ model: 'phi-4-mini-instruct-openvino-gpu:2' }) :
    json({ text: 'A local hello.', model: 'phi-4-mini-instruct-openvino-gpu:2' }))
  render(<Companion {...initial} />)
  fireEvent.click(screen.getByRole('button', { name: `Chat with ${anime}` }))
  expect(screen.queryByText(/sent to Google/)).toBeNull()
  expect(screen.queryByRole('button', { name: 'Connect to Gemini' })).toBeNull()
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Connect locally' })))
  expect(screen.getByText('Connected locally')).toBeTruthy()
  fireEvent.change(screen.getByLabelText(new RegExp(`Message ${anime}`)), { target: { value: 'Hi' } })
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Send message' })))
  expect(screen.getByText(`${anime} / Local AI`)).toBeTruthy()
})
it('reports local wording when the local runtime fails', async () => {
  fetcher.mockResolvedValueOnce(json({ error: 'Local AI is unavailable.' }, 503))
  render(<Companion {...initial} />)
  fireEvent.click(screen.getByRole('button', { name: `Chat with ${anime}` }))
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Connect locally' })))
  expect(screen.getByText('Local AI needs attention')).toBeTruthy()
})
it('does not connect by itself with the local provider', async () => {
  render(<Companion {...initial} />)
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)) })
  expect(fetcher).not.toHaveBeenCalled()
})
