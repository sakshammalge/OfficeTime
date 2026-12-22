import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Access } from './access.ts'
import type { RoomManager } from './rooms/rooms.ts'
import type { TableManager } from './poker/tables.ts'
import { normalizeCode } from '../src/games/poker/protocol.ts'

// Which game does a code belong to? Nothing else is told, and a wrong code costs what a wrong join costs.
export const LOOKUP_PATH = '/api/lookup'
const MAX_BODY = 200

async function readBody(req: IncomingMessage) {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length
    if (size > MAX_BODY) return null
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}

export function createLookup(access: Access, rooms?: RoomManager, poker?: TableManager) {
  return async (req: IncomingMessage, res: ServerResponse) => {
    const reply = (status: number, value: object, extra: Record<string, string> = {}) => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extra })
      res.end(JSON.stringify(value))
    }
    if (req.method !== 'POST') return reply(405, { error: 'Method not allowed.' }, { Allow: 'POST' })
    // The same rule the game sockets use: this site's own pages, with an origin.
    if (access.check(req, true) !== null) return reply(403, { error: 'Requests must come from this site.' })
    const raw = await readBody(req)
    if (raw === null) return reply(413, { error: 'Request is too large.' }, { Connection: 'close' })
    let code: string | null = null
    try { code = normalizeCode((JSON.parse(raw) as { code?: unknown }).code) } catch { /* answered below */ }
    if (!code) return reply(400, { error: 'Send a 6-character code.' })
    const ip = access.clientIp(req)
    if (rooms?.throttled(ip) || poker?.throttled(ip)) return reply(429, { error: 'Too many wrong codes. Wait a few minutes and try again.' })
    const game = rooms?.gameOf(code) ?? (poker?.hasTable(code) ? 'poker' : null)
    if (game) return reply(200, { game })
    // Charged to both, so looking codes up gives no extra guesses against either.
    rooms?.miss(ip)
    poker?.miss(ip)
    reply(404, { error: 'No room or table has that code.' })
  }
}
