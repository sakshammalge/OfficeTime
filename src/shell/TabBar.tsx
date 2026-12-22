import { Icon } from '../ui'
import { NavLink } from './NavLink'
import type { Page } from './TopBar'

const tabs = [['home', 'Home', 'home'], ['arcade', 'Arcade', 'grid'], ['together', 'Together', 'users']] as const

// Phones only. The companion lives on the last tab instead of standing over the page.
export function TabBar({ page, onNavigate, onChat }: { page: Page; onNavigate: () => void; onChat?: () => void }) {
  return <nav className="tabbar" aria-label="Sections">
    {tabs.map(([id, label, icon]) => <NavLink key={id} to={{ page: id }} current={page === id} onUse={onNavigate}><Icon name={icon} size={22} /><span>{label}</span></NavLink>)}
    <button type="button" disabled={!onChat} onClick={onChat}><Icon name="chat" size={22} /><span>Chat</span></button>
  </nav>
}
