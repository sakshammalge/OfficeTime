// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Icon, Segmented, Select } from '.'

afterEach(cleanup)

it('keeps an icon out of the accessibility tree and sizes it', () => {
  const svg = render(<Icon name="trophy" size={32} />).container.querySelector('svg')!
  expect(svg.getAttribute('aria-hidden')).toBe('true')
  expect(svg.getAttribute('width')).toBe('32')
  expect(svg.querySelector('path')!.getAttribute('d')).toBeTruthy()
})

it('marks the chosen segment and reports a new pick', () => {
  const onChange = vi.fn()
  render(<Segmented label="Level" value="easy" onChange={onChange}
    options={[{ id: 'easy', label: 'Easy' }, { id: 'clever', label: 'Clever' }]} />)
  expect(screen.getByRole('group', { name: 'Level' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Easy' }).getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(screen.getByRole('button', { name: 'Clever' }))
  expect(onChange).toHaveBeenCalledExactlyOnceWith('clever')
})

it('renders options into a native select that reports changes', () => {
  const onChange = vi.fn()
  render(<Select aria-label="Rounds" value="3" onChange={event => onChange(event.target.value)}
    options={[{ value: '3', label: 'Three' }, { value: '5', label: 'Five' }]} />)
  fireEvent.change(screen.getByRole('combobox', { name: 'Rounds' }), { target: { value: '5' } })
  expect(onChange).toHaveBeenCalledExactlyOnceWith('5')
})
