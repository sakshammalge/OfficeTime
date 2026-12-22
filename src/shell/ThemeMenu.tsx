import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { Icon } from '../ui'
import type { Theme } from '../lib/state'
import { THEMES } from './themes'

export function ThemeMenu({ theme, onTheme }: { theme: Theme; onTheme: (theme: Theme) => void }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const label = THEMES.find(item => item.id === theme)!.label
  useEffect(() => {
    if (!open) return
    root.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus()
    const outside = (event: Event) => { if (!root.current?.contains(event.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])
  function close() { setOpen(false); button.current?.focus() }
  function keys(event: KeyboardEvent) {
    if (!open) return
    if (event.key === 'Escape') { event.preventDefault(); close(); return }
    if (event.key === 'Tab') { setOpen(false); return }
    const items = [...root.current!.querySelectorAll<HTMLElement>('[role="menuitemradio"]')]
    const at = items.indexOf(document.activeElement as HTMLElement)
    const next = event.key === 'ArrowDown' ? at + 1 : event.key === 'ArrowUp' ? at - 1 : event.key === 'Home' ? 0 : event.key === 'End' ? -1 : null
    if (next === null) return
    event.preventDefault()
    items[(next + items.length) % items.length].focus()
  }
  return <div className="theme-menu" ref={root} onKeyDown={keys}>
    <button type="button" ref={button} className="theme-button" aria-haspopup="menu" aria-expanded={open} aria-label={`Theme: ${label}`} onClick={() => setOpen(value => !value)}>
      <Icon name="sparkle" size={18} className="theme-mark" /><span className="theme-current">{label}</span><Icon name="chevron-down" size={16} />
    </button>
    {open && <div className="theme-list" role="menu" aria-label="Visual theme">{THEMES.map(item =>
      <button type="button" key={item.id} role="menuitemradio" aria-checked={item.id === theme} aria-label={item.label} tabIndex={-1}
        onClick={() => { onTheme(item.id); close() }}>
        <span><strong>{item.label}</strong><small>{item.name}</small></span>{item.id === theme && <Icon name="check" size={18} />}
      </button>)}</div>}
  </div>
}
