import type { HTMLAttributes, ReactNode } from 'react'
import { Icon, type IconName } from './Icon'
import { cx } from './cx'

export function Panel({ title, icon, actions, level = 2, className, children, ...rest }: Omit<HTMLAttributes<HTMLElement>, 'title'> & {
  title?: ReactNode
  icon?: IconName
  actions?: ReactNode
  level?: 2 | 3
}) {
  const Heading = level === 3 ? 'h3' : 'h2'
  return <section {...rest} className={cx('ui-panel', className)}>
    {(title || actions) && <header className="ui-panel-head">
      {title && <Heading className="ui-panel-title">{icon && <Icon name={icon} />}<span>{title}</span></Heading>}
      {actions && <div className="ui-panel-actions">{actions}</div>}
    </header>}
    <div className="ui-panel-body">{children}</div>
  </section>
}
