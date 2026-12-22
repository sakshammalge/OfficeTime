import { DOTS_SIZE_LABELS } from '../dots-rules'
import type { DotsSize } from '../dots-rules'
import { whodunitCategories } from '../whodunit-catalog'
import { HANGMAN_ROUNDS } from './protocol'
import type { RoomGame, RoomSettings } from './protocol'

// The one choice a game has, if it has one.
export function SettingsFields({ game, settings, disabled, onChange }: { game: RoomGame; settings: RoomSettings; disabled?: boolean; onChange: (settings: RoomSettings) => void }) {
  if (game === 'hangman') return <label className="or-field">Rounds
    <select value={settings.rounds} disabled={disabled} onChange={event => onChange({ rounds: Number(event.target.value) as RoomSettings['rounds'] })}>
      {HANGMAN_ROUNDS.map(value => <option key={value} value={value}>{value}</option>)}
    </select></label>
  if (game === 'whodunit') return <label className="or-field">Category
    <select value={settings.category} disabled={disabled} onChange={event => onChange({ category: event.target.value as RoomSettings['category'] })}>
      {whodunitCategories.map(category => <option key={category.id} value={category.id}>{category.label}</option>)}
    </select></label>
  if (game === 'dots') return <label className="or-field">Board size
    <select value={settings.size} disabled={disabled} onChange={event => onChange({ size: event.target.value as DotsSize })}>
      {Object.entries(DOTS_SIZE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select></label>
  return null
}
