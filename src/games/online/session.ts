import { isToken, normalizeCode } from '../poker/protocol'
import { LAST_ROOM_KEY } from '../poker/session'
import { ROOM_GAMES } from './protocol'
import type { RoomGame } from './protocol'

export { readName, writeName } from '../poker/session' // one nickname for everything online
export type RoomSeat = { code: string; token: string }
// The arcade calls Whodunit 'bollywood'; the protocol calls it 'whodunit'.
export const ARCADE_ID = { battleship: 'battleship', hangman: 'hangman', whodunit: 'bollywood', fourrow: 'fourrow', dots: 'dots' } as const

const key = (game: RoomGame) => `office-sidequests:room:${game}`

// Seat tokens live in sessionStorage only. Every storage call survives a browser that refuses it.
export function readSession(game: RoomGame): RoomSeat | null {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(key(game)) ?? 'null')
    if (typeof value !== 'object' || value === null) return null
    const { code, token } = value as Record<string, unknown>
    const clean = normalizeCode(code)
    return clean && isToken(token) ? { code: clean, token } : null
  } catch { return null }
}
export function writeSession(game: RoomGame, session: RoomSeat | null) {
  try { if (session) { sessionStorage.setItem(key(game), JSON.stringify(session)); sessionStorage.setItem(LAST_ROOM_KEY, game) } else sessionStorage.removeItem(key(game)) } catch { /* the seat is then only kept while this page lives */ }
}
export function roomLink(): { game: RoomGame; code: string } | null {
  try {
    const params = new URLSearchParams(window.location.search)
    const code = normalizeCode(params.get('room'))
    const game = ROOM_GAMES.find(item => item === params.get('game'))
    return code && game ? { game, code } : null
  } catch { return null }
}
export function clearRoomParams() {
  try {
    const url = new URL(window.location.href)
    if (!url.searchParams.has('room')) return
    url.searchParams.delete('room')
    url.searchParams.delete('game')
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`)
  } catch { /* the address bar is cosmetic */ }
}
// A shared link to a different room than the saved seat is an invitation, not a resume.
export function resumableSession(game: RoomGame) {
  const session = readSession(game)
  const link = roomLink()
  return session && !(link?.game === game && link.code !== session.code) ? session : null
}
// The room used most recently in this tab, if its seat is still there.
export function lastRoom(): RoomGame | null {
  try {
    const last = sessionStorage.getItem(LAST_ROOM_KEY)
    return ROOM_GAMES.find(game => game === last && readSession(game) !== null) ?? null
  } catch { return null }
}
// Which game to open on page load: a shared link first, otherwise a seat saved before a refresh.
export function roomRequested(): RoomGame | null {
  return roomLink()?.game ?? lastRoom() ?? ROOM_GAMES.find(game => readSession(game) !== null) ?? null
}
