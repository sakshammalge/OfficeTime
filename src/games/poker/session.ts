import { isToken, normalizeCode } from './protocol'
import { tableParam } from './display'

export type Session = { code: string; token: string }
const SESSION_KEY = 'office-sidequests:poker:session'
const NAME_KEY = 'office-sidequests:poker:name'
// The online room last sat in; a poker seat taken since then clears it.
export const LAST_ROOM_KEY = 'office-sidequests:room:last'

// The seat token lives in sessionStorage only. Every storage call survives a browser that refuses it.
export function readSession(): Session | null {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null')
    if (typeof value !== 'object' || value === null) return null
    const { code, token } = value as Record<string, unknown>
    const clean = normalizeCode(code)
    return clean && isToken(token) ? { code: clean, token } : null
  } catch { return null }
}
export function writeSession(session: Session | null) {
  try { if (session) { sessionStorage.setItem(SESSION_KEY, JSON.stringify(session)); sessionStorage.removeItem(LAST_ROOM_KEY) } else sessionStorage.removeItem(SESSION_KEY) } catch { /* the seat is then only kept while this page lives */ }
}
// A shared link to a different table than the saved seat is an invitation, not a resume.
export function resumableSession() {
  const session = readSession()
  const link = tableParam()
  return session && !(link && link !== session.code) ? session : null
}
export function readName() {
  try { return localStorage.getItem(NAME_KEY) ?? '' } catch { return '' }
}
export function writeName(name: string) {
  try { localStorage.setItem(NAME_KEY, name) } catch { /* optional convenience */ }
}
