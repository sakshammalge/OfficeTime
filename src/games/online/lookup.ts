import { ARCADE_ID } from './session'
import { ROOM_GAMES } from './protocol'
import type { GameId } from '../ids'

export type Found = { game: GameId; query: string } | { error: string }

// Asks the server which game a code belongs to, and builds the same query a shared link carries.
export async function lookupCode(code: string): Promise<Found> {
  try {
    const response = await fetch('/api/lookup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) })
    if (response.status === 429) return { error: 'Too many wrong codes. Wait a few minutes and try again.' }
    if (response.status === 404) return { error: 'No room or table has that code.' }
    if (!response.ok) throw new Error()
    const { game } = await response.json() as { game?: unknown }
    if (game === 'poker') return { game, query: `?table=${code}` }
    const room = ROOM_GAMES.find(name => name === game)
    if (!room) throw new Error()
    return { game: ARCADE_ID[room], query: `?room=${code}&game=${room}` }
  } catch {
    return { error: 'The code could not be checked. Try again in a moment.' }
  }
}
