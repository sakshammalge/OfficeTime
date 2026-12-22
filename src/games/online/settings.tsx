import { DOTS_SIZE_LABELS } from '../dots-rules'
import type { DotsSize } from '../dots-rules'
import { Segmented } from '../../ui'
import { whodunitCategories } from '../whodunit-catalog'
import { HANGMAN_ROUNDS } from './protocol'
import type { RoomGame, RoomSettings } from './protocol'

// The one choice a game has, if it has one.
export function SettingsFields({ game, settings, disabled, onChange }: { game: RoomGame; settings: RoomSettings; disabled?: boolean; onChange: (settings: RoomSettings) => void }) {
  if (game === 'hangman') return <Segmented label="Rounds" value={String(settings.rounds)} disabled={disabled} className="or-choice"
    options={HANGMAN_ROUNDS.map(value => ({ id: String(value), label: String(value) }))} onChange={value => onChange({ rounds: Number(value) as RoomSettings['rounds'] })} />
  if (game === 'whodunit') return <Segmented label="Category" value={settings.category!} disabled={disabled} className="or-choice"
    options={whodunitCategories.map(category => ({ id: category.id, label: category.label }))} onChange={value => onChange({ category: value as RoomSettings['category'] })} />
  if (game === 'dots') return <Segmented label="Board size" value={settings.size!} disabled={disabled} className="or-choice"
    options={(Object.keys(DOTS_SIZE_LABELS) as DotsSize[]).map(id => ({ id, label: DOTS_SIZE_LABELS[id] }))} onChange={size => onChange({ size })} />
  return null
}
