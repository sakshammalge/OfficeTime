import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import './retro.css'

export function HoldButton({ label, children, onPress, onRelease, disabled = false, className = '' }: {
  label: string
  children: ReactNode
  onPress: () => void
  onRelease: () => void
  disabled?: boolean
  className?: string
}) {
  const held = useRef(false)
  const release = useRef(onRelease)
  useEffect(() => { release.current = onRelease })
  function press() {
    if (held.current || disabled) return
    held.current = true
    onPress()
  }
  function letGo() {
    if (!held.current) return
    held.current = false
    release.current()
  }
  // A disabled or removed button gets no more events, so it must not stay held.
  useEffect(() => {
    if (disabled && held.current) { held.current = false; release.current() }
  }, [disabled])
  useEffect(() => () => { if (held.current) { held.current = false; release.current() } }, [])
  const activates = (key: string) => key === 'Enter' || key === ' '
  return <button type="button" className={`ui-button ui-button-secondary retro-hold ${className}`} aria-label={label} disabled={disabled}
    onPointerDown={event => {
      if (event.button > 0) return
      event.preventDefault() // the board keeps keyboard focus
      try { event.currentTarget.setPointerCapture?.(event.pointerId) } catch { /* pointer already gone */ }
      press()
    }}
    onPointerUp={letGo} onPointerCancel={letGo} onLostPointerCapture={letGo} onBlur={letGo}
    onContextMenu={event => event.preventDefault()}
    onKeyDown={event => {
      if (event.ctrlKey || event.metaKey || event.altKey || !activates(event.key)) return
      event.preventDefault()
      if (!event.repeat) press()
    }}
    onKeyUp={event => { if (activates(event.key)) { event.preventDefault(); letGo() } }}>{children}</button>
}
