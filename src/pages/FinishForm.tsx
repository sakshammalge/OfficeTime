import type { SubmitEvent } from 'react'
import { Button, TextInput } from '../ui'

export function FinishForm({ value, onChange, onSubmit, hasTimer, sound, onSound, onClear }: {
  value: string
  onChange: (value: string) => void
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => void
  hasTimer: boolean
  sound: boolean
  onSound: () => void
  onClear: () => void
}) {
  return <form className="finish-form" onSubmit={onSubmit}>
    <label htmlFor="finish-time">Full-day finish time<TextInput id="finish-time" type="time" required value={value} onChange={event => onChange(event.target.value)} /></label>
    <Button variant="primary" type="submit">{hasTimer ? 'Set new countdown' : 'Start my countdown'}</Button>
    <div className="finish-options">
      <Button size="s" variant="ghost" icon={sound ? 'sound-on' : 'sound-off'} aria-pressed={sound} onClick={onSound}>{sound ? 'Sound on' : 'Sound off'}</Button>
      {hasTimer && <Button size="s" variant="ghost" onClick={onClear}>Clear timer</Button>}
      <span>Counts to the next time the clock shows this.</span>
    </div>
  </form>
}
