import type { IncomingMessage } from 'node:http'
import type { Duplex } from 'node:stream'
import { WebSocketServer } from 'ws'
import type { WebSocket } from 'ws'
import type { Access } from './access.ts'
import { CLOSE } from '../src/games/poker/protocol.ts'
import type { Parsed } from '../src/games/poker/protocol.ts'

// The guarded WebSocket endpoint behind poker and the game rooms. It never logs names, tokens or message contents.
export type EndpointOptions = {
  access: Access
  maxConnections?: number
  maxConnectionsPerIp?: number
  maxPayload?: number
  maxBufferedBytes?: number
  authTimeoutMs?: number
  pingIntervalMs?: number
  burst?: number
  messagesPerSecond?: number
  maxStrikes?: number
  closeGraceMs?: number
}
export type EndpointSink<Out> = { send(message: Out): void; close(code: number, reason: string): void }
type EndpointSession<In> = { handle(message: In): void; disconnect(): void }
type Entered<In> = { ok: true; session: EndpointSession<In> } | { ok: false; error: { code: string; message: string } }
type Handlers<In, Out> = {
  path: string
  parse(text: string): Parsed<In>
  /** Returns null for a message that needs a seat first. */
  enter(ip: string, message: In, sink: EndpointSink<Out>): Entered<In> | null
  error(code: string, message: string): Out
  pong: Out
  noSeat: { code: string; message: string }
  authReason: string
  /** Tells everyone seated that the server is going away. */
  shutdown(reason: string): void
}
export type Endpoint = {
  /** Returns false for any other path. Refusals are written as HTTP responses and still return true. */
  handleUpgrade(req: IncomingMessage, socket: Duplex, head: Buffer): boolean
  /** Tells every player the server is going away, closes their sockets and stops all timers. */
  close(): Promise<void>
  connections(): number
}

type Client<In> = {
  ws: WebSocket; ip: string; alive: boolean; tokens: number; refilled: number; strikes: number
  session: EndpointSession<In> | null; authTimer: ReturnType<typeof setTimeout> | null
}
const statusText: Record<number, string> = { 403: 'Forbidden', 405: 'Method Not Allowed', 429: 'Too Many Requests', 503: 'Service Unavailable' }

export function createEndpoint<In extends { type: string }, Out>(options: EndpointOptions, handlers: Handlers<In, Out>): Endpoint {
  const { access } = options
  const maxConnections = options.maxConnections ?? 400
  const maxPerIp = options.maxConnectionsPerIp ?? 40
  const maxBuffered = options.maxBufferedBytes ?? 256 * 1024
  const authTimeoutMs = options.authTimeoutMs ?? 30_000
  const burst = options.burst ?? 20
  const perSecond = options.messagesPerSecond ?? 8
  const maxStrikes = options.maxStrikes ?? 6
  const closeGraceMs = options.closeGraceMs ?? 1500
  const wss = new WebSocketServer({ noServer: true, maxPayload: options.maxPayload ?? 2048, perMessageDeflate: false, clientTracking: false })
  const clients = new Set<Client<In>>()
  const perIp = new Map<string, number>()
  let closing = false

  const interval = setInterval(() => {
    for (const client of clients) {
      if (!client.alive) { client.ws.terminate(); continue }
      client.alive = false
      try { client.ws.ping() } catch { client.ws.terminate() }
    }
  }, options.pingIntervalMs ?? 30_000)

  function refuse(socket: Duplex, status: number) {
    const text = statusText[status] ?? 'Error'
    socket.end(`HTTP/1.1 ${status} ${text}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`, () => socket.destroy())
    return true
  }

  function attach(ws: WebSocket, ip: string) {
    const client: Client<In> = { ws, ip, alive: true, tokens: burst, refilled: Date.now(), strikes: 0, session: null, authTimer: null }
    clients.add(client)
    perIp.set(ip, (perIp.get(ip) ?? 0) + 1)
    const sink: EndpointSink<Out> = {
      send(message) {
        if (ws.readyState !== ws.OPEN) return
        if (ws.bufferedAmount > maxBuffered) { ws.terminate(); return }
        ws.send(JSON.stringify(message))
      },
      close(code, reason) {
        if (ws.readyState !== ws.OPEN && ws.readyState !== ws.CONNECTING) return
        ws.close(code, reason.slice(0, 100))
        const force = setTimeout(() => ws.terminate(), 2000)
        ws.once('close', () => clearTimeout(force))
      },
    }
    const reply = (code: string, message: string) => sink.send(handlers.error(code, message))
    client.authTimer = setTimeout(() => sink.close(CLOSE.UNAUTHENTICATED, handlers.authReason), authTimeoutMs)

    ws.on('pong', () => { client.alive = true })
    ws.on('error', () => ws.terminate())
    ws.on('close', () => {
      if (client.authTimer) clearTimeout(client.authTimer)
      clients.delete(client)
      const left = (perIp.get(ip) ?? 1) - 1
      if (left > 0) perIp.set(ip, left)
      else perIp.delete(ip)
      client.session?.disconnect()
    })
    ws.on('message', (data, isBinary) => {
      client.alive = true
      if (isBinary) { sink.close(1003, 'Text messages only.'); return }
      const now = Date.now()
      client.tokens = Math.min(burst, client.tokens + ((now - client.refilled) / 1000) * perSecond)
      client.refilled = now
      if (client.tokens < 1) { sink.close(CLOSE.POLICY, 'Too many messages.'); return }
      client.tokens--
      try {
        const parsed = handlers.parse(Array.isArray(data) ? Buffer.concat(data).toString('utf8') : Buffer.from(data as ArrayBuffer).toString('utf8'))
        if (!parsed.ok) {
          reply('badMessage', parsed.error)
          if (++client.strikes >= maxStrikes) sink.close(CLOSE.BAD_MESSAGE, 'Too many invalid messages.')
          return
        }
        const message = parsed.value
        if (message.type === 'ping') { sink.send(handlers.pong); return }
        if (client.session) { client.session.handle(message); return }
        const entered = handlers.enter(ip, message, sink)
        if (!entered) { reply(handlers.noSeat.code, handlers.noSeat.message); return }
        if (entered.ok) {
          client.session = entered.session
          if (client.authTimer) clearTimeout(client.authTimer)
          client.authTimer = null
        } else {
          reply(entered.error.code, entered.error.message)
          if (++client.strikes >= maxStrikes) sink.close(CLOSE.BAD_MESSAGE, 'Too many failed attempts.')
        }
      } catch {
        sink.close(1011, 'Server error.')
      }
    })
  }

  function handleUpgrade(req: IncomingMessage, socket: Duplex, head: Buffer) {
    if ((req.url ?? '').split('?')[0] !== handlers.path) return false
    if (closing) return refuse(socket, 503)
    if (req.method !== 'GET') return refuse(socket, 405)
    if (access.check(req, true) !== null) return refuse(socket, 403)
    const ip = access.clientIp(req)
    if (clients.size >= maxConnections) return refuse(socket, 503)
    if ((perIp.get(ip) ?? 0) >= maxPerIp) return refuse(socket, 429)
    wss.handleUpgrade(req, socket, head, ws => attach(ws, ip))
    return true
  }

  async function close() {
    if (closing) return
    closing = true
    clearInterval(interval)
    handlers.shutdown('The server is restarting.')
    for (const client of clients) {
      try { client.ws.close(CLOSE.GOING_AWAY, 'The server is restarting.') } catch { client.ws.terminate() }
    }
    await new Promise<void>(done => {
      const finish = () => { clearTimeout(grace); clearInterval(poll); done() }
      const grace = setTimeout(() => { for (const client of clients) client.ws.terminate(); finish() }, closeGraceMs)
      const poll = setInterval(() => { if (!clients.size) finish() }, 20)
      if (!clients.size) finish()
    })
    for (const client of clients) if (client.authTimer) clearTimeout(client.authTimer)
    wss.close()
  }

  return { handleUpgrade, close, connections: () => clients.size }
}
