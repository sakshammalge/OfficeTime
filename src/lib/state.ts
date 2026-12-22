import { isGameId } from '../games/ids.ts'
import type { GameId } from '../games/ids.ts'

export type Theme = 'anime' | 'heroes' | 'office'
export type Timer = { id: string; start: number; deadline: number; completed: boolean }
export type SavedState = {
  version: 1
  theme: Theme
  sound: boolean
  timer: Timer | null
  bests: Record<string, number>
  recent?: GameId[] // the last three games opened, newest first
}

export const STORAGE_KEY = 'office-sidequests:v1'
export const initialState: SavedState = { version: 1, theme: 'anime', sound: false, timer: null, bests: {} }

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function timestamp(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= 8.64e15
}

export function parseState(value: unknown, now: number): SavedState {
  if (!object(value) || value.version !== 1 ||
    !['anime', 'heroes', 'office'].includes(String(value.theme)) ||
    typeof value.sound !== 'boolean' || !object(value.bests) ||
    !Object.values(value.bests).every(v => typeof v === 'number' && Number.isFinite(v) && v >= 0)) {
    throw new Error('Saved preferences are invalid.')
  }
  const timer = value.timer
  if (timer !== null && (!object(timer) || typeof timer.id !== 'string' ||
    !timestamp(timer.start) || !timestamp(timer.deadline) || timer.deadline <= timer.start ||
    typeof timer.completed !== 'boolean')) {
    throw new Error('The saved countdown is invalid.')
  }
  const validatedTimer = timer as Timer | null
  // A convenience only: anything odd is dropped rather than losing the rest of the save.
  const recent = Array.isArray(value.recent) ? [...new Set(value.recent.filter(isGameId))].slice(0, 3) : []
  return {
    version: 1, theme: value.theme as Theme, sound: value.sound,
    bests: value.bests as Record<string, number>,
    ...recent.length && { recent },
    timer: validatedTimer ? { ...validatedTimer, completed: validatedTimer.completed || validatedTimer.deadline <= now } : null,
  }
}

export function loadState(storage: Pick<Storage, 'getItem'>, now: number): { data: SavedState; error: string } {
  try {
    const raw = storage.getItem(STORAGE_KEY)
    return { data: raw === null ? { ...initialState, bests: {} } : parseState(JSON.parse(raw), now), error: '' }
  } catch (error) {
    return {
      data: { ...initialState, bests: {} },
      error: `Could not restore saved data: ${error instanceof Error ? error.message : String(error)} Starting fresh; your browser may not retain changes.`,
    }
  }
}

export function nextDeadline(time: string, now: number): number {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error('Choose a valid finish time.')
  const [hours, minutes] = time.split(':').map(Number)
  const target = new Date(now)
  target.setHours(hours, minutes, 0, 0)
  if (target.getTime() <= now) target.setDate(target.getDate() + 1)
  return target.getTime()
}

export function remaining(deadline: number, now: number): number {
  return Math.max(0, Math.ceil((deadline - now) / 1000))
}

export function clockParts(seconds: number): string[] {
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(v => String(v).padStart(2, '0'))
}

export const BASE_TITLE = 'Office Sidequests - Your little everyday escape'

export function tabTitle(seconds: number | null, completed: boolean, hidden: boolean, yourTurn = false, game = 'Poker'): string {
  if (hidden) return BASE_TITLE
  if (yourTurn) return `Your turn · ${game} · Office Sidequests`
  if (completed) return '✓ Finish line reached · Office Sidequests'
  if (seconds === null) return BASE_TITLE
  const minutes = Math.ceil(seconds / 60)
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')} left · Office Sidequests`
}

export function targetLabel(deadline: number, now: number): string {
  const date = new Date(deadline)
  const today = new Date(now)
  const tomorrow = new Date(now)
  tomorrow.setDate(tomorrow.getDate() + 1)
  const day = date.toDateString() === today.toDateString() ? 'Today' :
    date.toDateString() === tomorrow.toDateString() ? 'Tomorrow' :
      date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  return `${day}, ${date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`
}

const thoughts = [
  'Not every moment needs to be a milestone. Some are just here to be enjoyed.',
  'Even the strongest heroes need a quiet chapter.',
  'A little play can put a different color on an ordinary day.',
  'You do not have to speed through a day to make it a good one.',
  'Small joys count. Collect a few today.',
  'Your next great idea might arrive while you are taking a breath.',
  'There is room in your story for a sidequest.',
  'Progress sometimes looks like giving your mind a softer place to land.',
  'Make something small a little more delightful.',
  'You are more than the number of tasks you finish.',
  'A calm moment is not an empty moment.',
  'Keep a little curiosity in your pocket. It travels well.',
]

export function dailyThought(now: number): string {
  const date = new Date(now)
  const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
  const hash = [...key].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) >>> 0, 0)
  return thoughts[hash % thoughts.length]
}

export const withRecent = (recent: readonly GameId[] = [], game: GameId): GameId[] => [game, ...recent.filter(id => id !== game)].slice(0, 3)
