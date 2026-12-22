import { useKit } from '../themes/kit'
import type { Theme } from '../lib/state'
import type { FinishClock } from '../games/shared'
import { Countdown } from './Countdown'
import { NavLink } from './NavLink'
import { ThemeMenu } from './ThemeMenu'

export type Page = 'home' | 'arcade' | 'together'
const links = [['home', 'Home'], ['arcade', 'Arcade'], ['together', 'Play together']] as const

export function TopBar({ page, theme, onTheme, onNavigate, finish }: {
  page: Page
  theme: Theme
  onTheme: (theme: Theme) => void
  onNavigate: () => void
  finish?: FinishClock // not on Home, where the countdown is the page
}) {
  const { Logo } = useKit()
  return <header className="topbar">
    <NavLink to={{ page: 'home' }} className="brand" label="Office Sidequests home" onUse={onNavigate}><Logo /></NavLink>
    <nav aria-label="Main navigation">{links.map(([id, label]) =>
      <NavLink key={id} to={{ page: id }} current={page === id} onUse={onNavigate}><span>{label}</span></NavLink>)}</nav>
    <div className="topbar-end">
      {finish?.hasTimer && <Countdown parts={finish.parts} completed={finish.completed} />}
      <ThemeMenu theme={theme} onTheme={onTheme} />
    </div>
  </header>
}
