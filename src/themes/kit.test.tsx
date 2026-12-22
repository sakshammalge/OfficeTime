// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { Art } from './Art'
import { getKit, loadKit, ThemeContext, useKit } from './kit'

afterEach(cleanup)
const themes = ['anime', 'heroes', 'office'] as const

it('has a whole kit for every theme', async () => {
  for (const theme of themes) {
    const kit = await loadKit(theme)
    expect(kit).toBe(getKit(theme))
    expect(Object.keys(kit).sort()).toEqual(['Arcade', 'Backdrop', 'Cover', 'Home', 'Logo', 'Result', 'Room', 'Setup', 'Together', 'Token'])
  }
})

it('hands out the kit of the current theme', () => {
  function Logo() { const kit = useKit(); return <kit.Logo /> }
  for (const theme of themes) {
    render(<ThemeContext value={theme}><Logo /></ThemeContext>)
    expect(document.body.textContent).toMatch(/Office ?Sidequests/)
    cleanup()
  }
})

it('keeps the ids of each drawing apart and names only labelled art', () => {
  const svg = '<svg><linearGradient id="sky"/><rect fill="url(#sky)"/><use href="#sky"/></svg>'
  const { container } = render(<><Art svg={svg} /><Art svg={svg} label="Evening sky" /></>)
  const ids = [...container.querySelectorAll('linearGradient')].map(node => node.id)
  expect(new Set(ids).size).toBe(2)
  for (const [i, art] of [...container.querySelectorAll('.art')].entries()) {
    expect(art.querySelector('rect')!.getAttribute('fill')).toBe(`url(#${ids[i]})`)
    expect(art.querySelector('use')!.getAttribute('href')).toBe(`#${ids[i]}`)
  }
  expect(screen.getByRole('img', { name: 'Evening sky' })).toBeTruthy()
  expect(container.querySelectorAll('[aria-hidden="true"]')).toHaveLength(1)
})
