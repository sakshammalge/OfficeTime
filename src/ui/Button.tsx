import type { ButtonHTMLAttributes } from 'react'
import { Icon, type IconName } from './Icon'
import { cx } from './cx'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
export type ButtonSize = 's' | 'm' | 'l'
export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  size?: ButtonSize
  icon?: IconName
  iconRight?: IconName
  full?: boolean
  loading?: boolean
}

export function Button({ variant = 'secondary', size = 'm', icon, iconRight, full, loading, disabled, className, type = 'button', children, ...rest }: ButtonProps) {
  return <button {...rest} type={type} disabled={disabled || loading} aria-busy={loading || undefined}
    className={cx('ui-button', `ui-button-${variant}`, size !== 'm' && `ui-button-${size}`, full && 'ui-button-full', className)}>
    {loading ? <span className="ui-spinner" aria-hidden="true" /> : icon && <Icon name={icon} />}
    {children}
    {iconRight && <Icon name={iconRight} />}
  </button>
}

export function IconButton({ icon, label, variant = 'ghost', size = 'm', className, type = 'button', ...rest }:
  Omit<ButtonProps, 'icon' | 'iconRight' | 'full' | 'loading' | 'children'> & { icon: IconName; label: string }) {
  return <button title={label} {...rest} type={type} aria-label={label}
    className={cx('ui-button', 'ui-icon-button', `ui-button-${variant}`, size !== 'm' && `ui-button-${size}`, className)}>
    <Icon name={icon} size={size === 's' ? 18 : size === 'l' ? 24 : 20} />
  </button>
}
