import type { ReactNode } from 'react'
import type { FinishClock } from '../shared'

export function TopBar({ code, blinds, finish, copy, onCopy, onSettings, onLeave, onExit, settingsOpen }: {
  code: string; blinds: string; finish?: FinishClock; copy: ReactNode; onCopy: () => void; onSettings: () => void; onLeave: () => void; onExit: () => void; settingsOpen: boolean
}) {
  const label = !finish ? '' : finish.completed ? 'Finish line reached' : finish.hasTimer ? `${finish.parts[0]}:${finish.parts[1]}:${finish.parts[2]}` : 'No finish time'
  const spoken = !finish ? '' : finish.completed ? 'Your finish line has been reached' : finish.hasTimer ? `${finish.parts[0]} hours ${finish.parts[1]} minutes ${finish.parts[2]} seconds until your finish line` : 'No finish time is set'
  return <header className="pk-topbar">
    <div className="pk-id">
      <button type="button" className="pk-button pk-codebtn" onClick={onCopy}><span className="pk-code">{code}</span><span className="pk-label">Copy link</span></button>
      <span className="pk-blinds">{blinds}</span>
    </div>
    {finish && <p className="pk-finish" aria-label={spoken}><span aria-hidden="true" className="pk-finish-dot" /><span aria-hidden="true">{label}{finish.hasTimer && !finish.completed && <span className="pk-finish-word"> to finish</span>}</span></p>}
    <div className="pk-topbtns">
      <button type="button" className="pk-button" aria-haspopup="dialog" aria-expanded={settingsOpen} onClick={onSettings}><span aria-hidden="true">⚙</span><span className="pk-label">Settings</span></button>
      <button type="button" className="pk-button" onClick={onExit}><span aria-hidden="true">←</span><span className="pk-label">Back to arcade</span></button>
      <button type="button" className="pk-button pk-quiet" onClick={onLeave}><span aria-hidden="true">⏻</span><span className="pk-label">Leave table</span></button>
    </div>
    {copy && <p className="pk-toast" role="status">{copy}</p>}
  </header>
}
