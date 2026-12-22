import type { HTMLAttributes, ReactNode } from 'react'
import { Icon, type IconName } from './Icon'
import { cx } from './cx'

export type Tone = 'info' | 'success' | 'warning' | 'error'

export function Badge({ tone = 'neutral', icon, className, children, ...rest }: HTMLAttributes<HTMLSpanElement> & {
  tone?: Tone | 'neutral' | 'accent'
  icon?: IconName
}) {
  return <span {...rest} className={cx('ui-badge', `ui-badge-${tone}`, className)}>{icon && <Icon name={icon} size={14} />}{children}</span>
}
export const Tag = Badge

export function Stat({ label, value, icon, className }: { label: ReactNode; value: ReactNode; icon?: IconName; className?: string }) {
  return <div className={cx('ui-stat', className)}>
    <span className="ui-stat-label">{icon && <Icon name={icon} size={16} />}{label}</span>
    <strong className="ui-stat-value">{value}</strong>
  </div>
}

export function StatRow({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div {...rest} className={cx('ui-stat-row', className)}>{children}</div>
}

const toneIcons: Record<Tone, IconName> = { info: 'info', success: 'check', warning: 'alert', error: 'alert' }

// No live role by default: screens keep their own single status line. Pass role when one is needed.
export function Callout({ tone = 'info', title, icon, action, className, children, ...rest }: Omit<HTMLAttributes<HTMLDivElement>, 'title'> & {
  tone?: Tone
  title?: ReactNode
  icon?: IconName
  action?: ReactNode
}) {
  return <div {...rest} className={cx('ui-callout', `ui-callout-${tone}`, className)}>
    <Icon name={icon ?? toneIcons[tone]} />
    <div className="ui-callout-body">{title && <strong>{title}</strong>}{children}</div>
    {action && <div className="ui-callout-action">{action}</div>}
  </div>
}

export function EmptyState({ icon = 'sparkle', title, action, className, children, ...rest }: Omit<HTMLAttributes<HTMLDivElement>, 'title'> & {
  icon?: IconName
  title: ReactNode
  action?: ReactNode
}) {
  return <div {...rest} className={cx('ui-empty', className)}>
    <span className="ui-empty-mark"><Icon name={icon} size={28} /></span>
    <h3>{title}</h3>
    {children && <p>{children}</p>}
    {action}
  </div>
}
