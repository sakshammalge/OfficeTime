import { Fragment } from 'react'
import type { ReactNode } from 'react'
import { Button, Icon, IconButton } from '../../ui'
import type { FinishClock } from '../shared'

// The same bar every game wears, with the table's code and its own two buttons.
export function TopBar({ code, blinds, finish, copy, onCopy, onSettings, onLeave, onExit, settingsOpen }: {
  code: string; blinds: string; finish?: FinishClock; copy: ReactNode; onCopy: () => void; onSettings: () => void; onLeave: () => void; onExit: () => void; settingsOpen: boolean
}) {
  const spoken = !finish ? '' : finish.completed ? 'Your finish line has been reached' : `${finish.parts[0]} hours ${finish.parts[1]} minutes ${finish.parts[2]} seconds until your finish line`
  return <header className="gamebar pk-topbar">
    <Button className="gamebar-back" icon="arrow-left" onClick={onExit}><span className="sr-only">Back to arcade</span><span aria-hidden="true">Arcade</span></Button>
    <h1 className="gamebar-name">Poker</h1>
    <div className="pk-id">
      <Button className="pk-codebtn" icon="copy" onClick={onCopy}><span className="pk-code">{code}</span><span className="sr-only">Copy link</span></Button>
      <span className="pk-blinds">{blinds}</span>
    </div>
    <div className="gamebar-end">
      {finish && (finish.hasTimer || finish.completed) && <p className={`compact-timer pk-finish${finish.completed ? ' is-complete' : ''}`} aria-label={spoken}>
        <Icon name={finish.completed ? 'check' : 'clock'} size={18} />
        <span className="compact-digits" aria-hidden="true">{finish.completed ? 'Done' : finish.parts.map((part, i) => <Fragment key={i}>{i > 0 && <i>:</i>}<b>{part}</b></Fragment>)}</span>
      </p>}
      <IconButton className="gamebar-help" icon="settings" label="Settings" aria-haspopup="dialog" aria-expanded={settingsOpen} onClick={onSettings} />
      <IconButton className="gamebar-help" icon="logout" label="Leave table" onClick={onLeave} />
    </div>
    {copy && <p className="pk-toast" role="status">{copy}</p>}
  </header>
}
