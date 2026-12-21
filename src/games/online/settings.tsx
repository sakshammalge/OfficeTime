import { whodunitCategories } from '../whodunit-catalog'
import { HANGMAN_ROUNDS } from './protocol'
import type { RoomGame, RoomSettings } from './protocol'

// The one choice each game has; Battleship has none.
export function SettingsFields({ game, settings, disabled, onChange }: { game: RoomGame; settings: RoomSettings; disabled?: boolean; onChange: (settings: RoomSettings) => void }) {
  if (game === 'hangman') return <label className="or-field">Rounds
    <select value={settings.rounds} disabled={disabled} onChange={event => onChange({ rounds: Number(event.target.value) as RoomSettings['rounds'] })}>
      {HANGMAN_ROUNDS.map(value => <option key={value} value={value}>{value}</option>)}
    </select></label>
  if (game === 'whodunit') return <label className="or-field">Category
    <select value={settings.category} disabled={disabled} onChange={event => onChange({ category: event.target.value as RoomSettings['category'] })}>
      {whodunitCategories.map(category => <option key={category.id} value={category.id}>{category.label}</option>)}
    </select></label>
  return null
}
