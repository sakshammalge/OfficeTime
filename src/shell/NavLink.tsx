import type { ReactNode } from 'react'
import { navigate, routeHash } from '../lib/route'
import type { Route } from '../lib/route'

export function NavLink({ to, current, className, label, onUse, children }: { to: Route; current?: boolean; className?: string; label?: string; onUse?: () => void; children: ReactNode }) {
  return <a href={routeHash(to)} className={className} aria-label={label} aria-current={current ? 'page' : undefined} onClick={event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    onUse?.()
    navigate(to)
  }}>{children}</a>
}
