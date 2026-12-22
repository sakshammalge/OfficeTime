import { companionConfig as config } from '../../companion.config.ts'
import type { GameOutcome, PublicGame, TimerStage } from './dialogue.ts'

export const soloGames = ['memory', 'snake', '2048', 'reaction', 'typing', 'tictactoe', 'bricks', 'aliens', 'maze'] as const
export type SoloGame = typeof soloGames[number]
export const interfaceActions = [
  'site-opened', 'navigation', 'theme-changed', 'sound-toggled', 'countdown-set', 'countdown-cleared',
  'countdown-settings-toggled', 'notice-dismissed', 'game-opened', 'game-left', 'game-restarted',
  'companion-opened', 'companion-closed', 'companion-hidden', 'companion-restored',
  'reactions-muted', 'reactions-unmuted', 'chat-cleared', 'connection-checked', 'chat-sent', 'reaction-dismissed',
] as const
export const gameActions = ['start', 'move', 'match', 'mismatch', 'food', 'pause', 'resume', 'false-start', 'typed', 'practice-only'] as const
export const metricNames = ['score', 'moves', 'pairs', 'length', 'highestTile', 'reactionMs', 'typed', 'accuracy', 'filled', 'level', 'lives'] as const
export type GameActivity = {
  kind: 'game'
  game: SoloGame
  action: typeof gameActions[number]
  metrics: Partial<Record<typeof metricNames[number], number>>
}
export type ActivityEvent =
  | { kind: 'interface'; action: typeof interfaceActions[number] }
  | GameActivity
  | { kind: 'result'; game: PublicGame; outcome: GameOutcome }
export type ActivitySummary = { event: ActivityEvent; count: number }
export type SiteContext = { game: SoloGame | null; theme: 'anime' | 'heroes' | 'office'; sound: boolean }
export type ReviewContext = SiteContext & { stage: TimerStage; remainingSeconds: number | null }
export type ActivityFeed = ReturnType<typeof createActivityFeed>

export function isSoloGame(value: string | null): value is SoloGame {
  return soloGames.some(game => game === value)
}
export function createActivityFeed() {
  let sequence = 0
  let suppressed = false
  let entries: { id: number; time: number; event: ActivityEvent }[] = []
  return {
    record(event: ActivityEvent) {
      if (suppressed) return
      entries.push({ id: ++sequence, time: Date.now(), event })
      entries = entries.slice(-config.activityEntries)
    },
    cursor: () => sequence,
    clear() { entries = [] },
    setSuppressed(value: boolean) {
      if (value !== suppressed) entries = []
      suppressed = value
    },
    read(after: number) {
      const groups = new Map<string, ActivitySummary>()
      for (const entry of entries) {
        if (entry.id <= after || Date.now() - entry.time > config.activityMaxAgeMs) continue
        const event = entry.event
        const key = event.kind === 'interface' ? `interface:${event.action}` :
          event.kind === 'result' ? `result:${event.game}:${event.outcome}` : `game:${event.game}:${event.action}`
        const count = (groups.get(key)?.count ?? 0) + 1
        groups.delete(key)
        groups.set(key, { event, count })
      }
      return { cursor: sequence, activities: [...groups.values()].slice(-config.reviewActivities) }
    },
  }
}
