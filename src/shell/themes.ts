import type { Theme } from '../lib/state'

export const THEMES: { id: Theme; name: string; label: string }[] = [
  { id: 'anime', name: 'Moonlit quest', label: 'Anime' },
  { id: 'heroes', name: 'Hero hour', label: 'Heroes' },
  { id: 'office', name: 'The breakroom', label: 'Sitcom' },
]
