// The contract every theme fills in, and the registry that hands out the current theme's kit.
import { createContext, useContext } from 'react'
import type { FC, ReactNode, Ref } from 'react'
import type { ArcadeFilter, GameSummary } from '../games/catalog'
import type { GameId } from '../games/ids'
import type { Theme, Timer } from '../lib/state'
import type { IconName } from '../ui'

export type Action = { label: string; onClick: () => void; icon?: IconName; disabled?: boolean }

export type HomeProps = {
  now: number
  timer: Timer | null
  parts: string[]            // hours, minutes, seconds as two digits; '--' with no timer
  progress: number           // 0 to 100
  completed: boolean
  celebrate: boolean         // true only right after the countdown ran out in this visit
  finishLabel: string        // '6:00 PM' ('' with no timer)
  startLabel: string         // '10:00 AM' ('' with no timer)
  finishForm: ReactNode      // time input, submit, sound and clear; show it while `editing`
  editing: boolean           // always true with no timer
  onEdit: () => void         // toggles `editing`
  thought: string
  thoughtSource: string
  resume: GameSummary[]      // up to 3
  resumeTitle: string
  onPlay: (id: GameId) => void
  onJoin: (code: string) => void
  onHost: () => void
  joinError: string
  joining: boolean
}
export type ArcadeProps = {
  games: GameSummary[]       // the games of this filter; under 'all' the featured one is left out
  featured: GameSummary      // show it only under 'all'
  total: number              // every game in the arcade
  filter: ArcadeFilter
  onFilter: (filter: ArcadeFilter) => void
  onPlay: (id: GameId) => void
}
export type TogetherProps = {
  onJoin: (code: string) => void
  error: string
  busy: boolean
  games: GameSummary[]       // the online ones
  onHost: (id: GameId) => void
}
export type Scene = 'play' | 'setup' | 'room' | 'result'
export type SetupSection = {
  id: string
  kind: 'opponent' | 'count' | 'level' | 'board' | 'names' | 'other'
  label: string
  value: string
  options: { value: string; label: string; note?: string }[]
  onChange: (value: string) => void
  disabled?: boolean
  custom?: ReactNode         // drawn instead of the options
}
export type SetupProps = {
  game: GameId
  title: string
  intro?: string
  sections: SetupSection[]
  preview?: ReactNode
  previewCaption?: string
  summary?: string
  start: { label: string; onClick: () => void; disabled?: boolean; reason?: string }
  children?: ReactNode
}
export type ResultProps = {
  game: GameId
  outcome: 'win' | 'loss' | 'draw' | 'done'
  title: string
  titleRef?: Ref<HTMLHeadingElement> // put it on the heading, with tabIndex={-1}
  detail?: string
  stats: { label: string; value: string | number }[]
  newBest?: boolean
  board?: ReactNode
  boardCaption?: string
  primary: Action
  actions: Action[]
  children?: ReactNode
}
export type Seat = { name: string; you: boolean; host: boolean; away: boolean; status: string; onRemove?: () => void }
export type RoomLobbyProps = {
  game: GameId
  gameName: string
  code: string
  onCopy: () => void
  copied: boolean
  copyFallback?: ReactNode
  seats: Seat[]
  max: number
  settings?: SetupSection[]
  settingsNote?: string
  start: { label: string; onClick: () => void; disabled: boolean; reason?: string } | null
  waiting?: string
  messages?: ReactNode
  onLeave: () => void
}

export type ThemeKit = {
  Logo: FC
  Home: FC<HomeProps>
  Arcade: FC<ArcadeProps>
  Together: FC<TogetherProps>
  Cover: FC<{ game: GameId; className?: string }>
  Backdrop: FC<{ game: GameId; scene: Scene }>
  Setup: FC<SetupProps>
  Room: FC<RoomLobbyProps>
  Result: FC<ResultProps>
  Token: FC<{ player: number; symbol?: string }>
}

const kits: Partial<Record<Theme, ThemeKit>> = {}
const loaders: Record<Theme, () => Promise<{ default: ThemeKit }>> = {
  anime: () => import('./anime/index.ts'),
  heroes: () => import('./heroes/index.ts'),
  office: () => import('./office/index.ts'),
}
export function registerKit(theme: Theme, kit: ThemeKit) { kits[theme] = kit }
export function getKit(theme: Theme): ThemeKit | undefined { return kits[theme] }
export async function loadKit(theme: Theme): Promise<ThemeKit> {
  return kits[theme] ??= (await loaders[theme]()).default
}

export const ThemeContext = createContext<Theme | null>(null)
export function useTheme(): Theme {
  const theme = useContext(ThemeContext) ?? document.documentElement.dataset.theme
  return theme === 'heroes' || theme === 'office' ? theme : 'anime'
}
export function useKit(): ThemeKit {
  const kit = kits[useTheme()]
  if (!kit) throw new Error('The theme has not loaded yet.')
  return kit
}
