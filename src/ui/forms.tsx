import { cloneElement, useId, type InputHTMLAttributes, type ReactElement, type ReactNode, type SelectHTMLAttributes } from 'react'
import { Icon } from './Icon'
import { cx } from './cx'

type ControlProps = { id?: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }

// The label stays a sibling so a hint or error never becomes part of the control's name.
export function Field({ label, hint, error, className, children }: {
  label: ReactNode
  hint?: ReactNode
  error?: ReactNode
  className?: string
  children: ReactElement<ControlProps>
}) {
  const auto = useId()
  const id = children.props.id ?? auto
  const note = error || hint
  return <div className={cx('ui-field', className)}>
    <label className="ui-field-label" htmlFor={id}>{label}</label>
    {cloneElement(children, { id, 'aria-describedby': note ? `${auto}note` : children.props['aria-describedby'], 'aria-invalid': error ? true : undefined })}
    {note && <p id={`${auto}note`} className={error ? 'ui-field-error' : 'ui-field-hint'}>{error && <Icon name="alert" size={16} />}{note}</p>}
  </div>
}

export function TextInput({ className, type = 'text', ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...rest} type={type} className={cx('ui-input', className)} />
}

export function Select<T extends string | number>({ options, className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & {
  options?: readonly { value: T; label: string; disabled?: boolean }[]
}) {
  return <span className={cx('ui-select', className)}>
    <select {...rest}>
      {options?.map(option => <option key={option.value} value={option.value} disabled={option.disabled}>{option.label}</option>)}
      {children}
    </select>
    <Icon name="chevron-down" size={18} />
  </span>
}

export function Segmented<T extends string>({ label, value, options, onChange, disabled, hideLabel, className }: {
  label: string
  value: T
  options: readonly { id: T; label: string; hint?: string }[]
  onChange: (id: T) => void
  disabled?: boolean
  hideLabel?: boolean
  className?: string
}) {
  return <div className={cx('ui-segmented', className)} role="group" aria-label={label}>
    {!hideLabel && <span className="ui-segmented-label">{label}</span>}
    <div className="ui-segmented-options">{options.map(option =>
      <button type="button" key={option.id} aria-pressed={option.id === value} title={option.hint}
        disabled={disabled} onClick={() => onChange(option.id)}>{option.label}</button>)}</div>
  </div>
}
