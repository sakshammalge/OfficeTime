import { DOTS_SIZE_LABELS } from '../dots-rules'
import type { DotsSize } from '../dots-rules'
import { whodunitCategories } from '../whodunit-catalog'
import type { SetupSection } from '../../themes/kit'
import { HANGMAN_ROUNDS } from './protocol'
import type { RoomGame, RoomSettings } from './protocol'

// The same choice as a section of options, for the room lobby.
export function settingsSections(game: RoomGame, settings: RoomSettings, disabled: boolean, onChange: (settings: RoomSettings) => void): SetupSection[] {
  if (game === 'hangman') return [{ id: 'rounds', kind: 'count', label: 'Rounds', value: String(settings.rounds), disabled,
    options: HANGMAN_ROUNDS.map(value => ({ value: String(value), label: String(value) })), onChange: value => onChange({ rounds: Number(value) as RoomSettings['rounds'] }) }]
  if (game === 'whodunit') return [{ id: 'category', kind: 'other', label: 'Category', value: settings.category!, disabled,
    options: whodunitCategories.map(category => ({ value: category.id, label: category.label })), onChange: value => onChange({ category: value as RoomSettings['category'] }) }]
  if (game === 'dots') return [{ id: 'size', kind: 'board', label: 'Board size', value: settings.size!, disabled,
    options: Object.entries(DOTS_SIZE_LABELS).map(([value, label]) => ({ value, label })), onChange: value => onChange({ size: value as DotsSize }) }]
  return []
}
