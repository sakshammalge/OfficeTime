import { Fragment } from 'react'
import { Icon } from '../ui'

// The small countdown in the bars. Each pair of digits is its own element so a theme can draw them as it likes.
export function Countdown({ parts, completed }: { parts: string[]; completed?: boolean }) {
  return <div className={`compact-timer${completed ? ' is-complete' : ''}`} role="group" aria-label={`${parts[0]} hours ${parts[1]} minutes ${parts[2]} seconds remaining`}>
    <Icon name={completed ? 'check' : 'clock'} size={18} />
    <span className="compact-digits" aria-hidden="true">{parts.map((part, i) => <Fragment key={i}>{i > 0 && <i>:</i>}<b>{part}</b></Fragment>)}</span>
  </div>
}
