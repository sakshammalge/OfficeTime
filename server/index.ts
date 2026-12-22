import { createServer } from 'node:http'
import type { IncomingMessage, Server, ServerResponse } from 'node:http'
import { realpath, stat } from 'node:fs/promises'
import { createReadStream } from 'node:fs'
import { isAbsolute, join, relative, resolve, sep } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import type { Duplex } from 'node:stream'
import { createAccess } from './access.ts'
import { createCompanionBridge } from './companion.ts'
import type { BridgeOptions } from './companion.ts'
import { createPokerServer } from './poker/socket.ts'
import type { PokerServer, PokerServerOptions } from './poker/socket.ts'
import { createRoomServer } from './rooms/socket.ts'
import { createLookup, LOOKUP_PATH } from './lookup.ts'
import type { RoomServer, RoomServerOptions } from './rooms/socket.ts'

// Return true once the upgrade is handled (for example `wss.handleUpgrade(req, socket, head, ...)`). Anything else is destroyed.
export type UpgradeHandler = (req: IncomingMessage, socket: Duplex, head: Buffer) => boolean | Promise<boolean>
export type AppOptions = BridgeOptions & {
  distDir: string
  fetch?: typeof globalThis.fetch
  onUpgrade?: UpgradeHandler
  // Poker tables live on /api/poker. Pass false to leave them out, or options (limits, timers) for tests.
  poker?: Omit<PokerServerOptions, 'access'> | false
  // Online rooms for the two-device games live on /api/rooms, with the same choices.
  rooms?: Omit<RoomServerOptions, 'access'> | false
  onClose?: () => void | Promise<void>
}
const types: Record<string, string> = {
  html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8',
  json: 'application/json; charset=utf-8', map: 'application/json; charset=utf-8', webmanifest: 'application/manifest+json', txt: 'text/plain; charset=utf-8',
  svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif', gif: 'image/gif', ico: 'image/x-icon',
  woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', mp4: 'video/mp4', webm: 'video/webm',
}
const hashed = /^\/assets\/.+-[A-Za-z0-9_-]{8,}\.[a-z0-9]+$/

// Maps a URL path to a path inside root, or null for anything that could leave it.
export function safePath(root: string, pathname: string) {
  let decoded: string
  try { decoded = decodeURIComponent(pathname) } catch { return null }
  if (!decoded.startsWith('/') || /[\0\\:]/.test(decoded)) return null
  const parts = decoded.split('/').slice(1)
  if (parts.some((part, index) => part === '..' || part === '.' || (part.startsWith('.') && part.length > 0) || (part === '' && index < parts.length - 1))) return null
  const target = resolve(root, ...parts)
  const inside = relative(root, target)
  return inside === '' || (!inside.startsWith('..') && !isAbsolute(inside) && !inside.startsWith(sep)) ? target : null
}

export function createAppServer(options: AppOptions) {
  const root = resolve(options.distDir)
  const access = createAccess(options)
  const bridge = createCompanionBridge(options.fetch ?? globalThis.fetch, options)
  const poker: PokerServer | null = options.poker === false ? null : createPokerServer({ access, ...options.poker })
  const rooms: RoomServer | null = options.rooms === false ? null : createRoomServer({ access, ...options.rooms })
  const lookup = createLookup(access, rooms?.manager, poker?.manager)
  let rootReal: string | undefined
  let closing = false
  const upgraded = new Set<Duplex>()
  const send = (res: ServerResponse, code: number, body: string, type = 'text/plain; charset=utf-8', extra: Record<string, string> = {}) => {
    if (res.destroyed || res.writableEnded) return
    res.writeHead(code, { 'Content-Type': type, 'Content-Length': Buffer.byteLength(body), 'Cache-Control': 'no-store', ...extra })
    res.end(body)
  }
  async function serveStatic(req: IncomingMessage, res: ServerResponse) {
    const head = req.method === 'HEAD'
    if (!head && req.method !== 'GET') { send(res, 405, 'Method not allowed', undefined, { Allow: 'GET, HEAD' }); return }
    const pathname = (req.url ?? '/').split('?')[0].split('#')[0]
    if (pathname.startsWith('/api/')) { send(res, 404, JSON.stringify({ error: 'Unknown API route.' }), 'application/json'); return }
    const path = safePath(root, pathname === '/' ? '/index.html' : pathname)
    if (!path) { send(res, 404, 'Not found'); return }
    try {
      const real = await realpath(path)
      const inside = relative(rootReal ??= await realpath(root), real)
      const info = await stat(real)
      if (inside.startsWith('..') || isAbsolute(inside) || !info.isFile()) { send(res, 404, 'Not found'); return }
      const ext = real.slice(real.lastIndexOf('.') + 1).toLowerCase()
      const page = relative(root, path) === 'index.html'
      const tag = `W/"${info.size.toString(16)}-${Math.floor(info.mtimeMs).toString(16)}"`
      const headers: Record<string, string | number> = {
        'Content-Type': types[ext] ?? 'application/octet-stream', 'Content-Length': info.size, ETag: tag, 'Last-Modified': info.mtime.toUTCString(),
        'Cache-Control': page ? 'no-cache' : hashed.test(pathname) ? 'public, max-age=31536000, immutable' : 'public, max-age=3600',
      }
      if (req.headers['if-none-match'] === tag) { res.writeHead(304, { ETag: tag, 'Cache-Control': String(headers['Cache-Control']) }); res.end(); return }
      res.writeHead(200, headers)
      if (head) { res.end(); return }
      const stream = createReadStream(real)
      stream.on('error', () => res.destroy())
      res.on('close', () => stream.destroy())
      stream.pipe(res)
    } catch { send(res, 404, 'Not found') }
  }
  const server: Server = createServer((req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    if (closing) res.setHeader('Connection', 'close')
    else res.once('finish', () => { if (closing) req.socket.end() })
    res.setHeader('Referrer-Policy', 'same-origin')
    res.setHeader('Content-Security-Policy', "frame-ancestors 'none'")
    res.setHeader('X-Frame-Options', 'DENY')
    const path = (req.url ?? '').split('?')[0]
    if (path === '/healthz' && (req.method === 'GET' || req.method === 'HEAD')) {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Length': 2, 'Cache-Control': 'no-store' })
      res.end(req.method === 'HEAD' ? undefined : 'ok')
      return
    }
    const fail = () => send(res, 500, 'Server error')
    if (path === LOOKUP_PATH) { void lookup(req, res).catch(fail); return }
    if (path.startsWith('/api/companion')) { void bridge.handle(req, res, () => send(res, 404, 'Not found')).catch(fail); return }
    void serveStatic(req, res).catch(fail)
  })
  server.headersTimeout = 20_000
  server.requestTimeout = 30_000
  server.keepAliveTimeout = 65_000
  server.on('upgrade', (req, socket, head) => {
    socket.on('error', () => socket.destroy())
    upgraded.add(socket)
    socket.once('close', () => upgraded.delete(socket))
    const handledHere = (poker?.handleUpgrade(req, socket, head) || rooms?.handleUpgrade(req, socket, head)) ?? false
    void Promise.resolve(handledHere || (options.onUpgrade?.(req, socket, head) ?? false)).then(handled => { if (!handled) socket.destroy() }, () => socket.destroy())
  })
  server.on('clientError', (_error, socket) => { if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n'); else socket.destroy() })
  // Tells poker and room players first so they get a polite close, then stops accepting and force-closes what remains after a short grace period.
  async function close() {
    bridge.close()
    closing = true
    try { await Promise.all([poker?.close(), rooms?.close()]) } catch { /* shutting down anyway */ }
    try { await options.onClose?.() } catch { /* shutting down anyway */ }
    await new Promise<void>(done => {
      const force = setTimeout(() => { server.closeAllConnections(); for (const socket of upgraded) socket.destroy() }, 3_000)
      server.close(() => { clearTimeout(force); done() })
      server.closeIdleConnections()
    })
  }
  return { server, access, poker, rooms, close }
}

function integer(name: string, raw: string | undefined, fallback: number, max = Number.MAX_SAFE_INTEGER) {
  if (raw === undefined || raw.trim() === '') return fallback
  const value = Number(raw)
  if (!/^\d+$/.test(raw.trim()) || !Number.isSafeInteger(value) || value < 1 || value > max) throw new Error(`${name} must be a positive whole number${max < Number.MAX_SAFE_INTEGER ? ` up to ${max}` : ''}, not "${raw}".`)
  return value
}
export function readSettings(env: NodeJS.ProcessEnv = process.env) {
  const render = Boolean(env.RENDER)
  const publicHost = (env.PUBLIC_HOST ?? '').trim()
  const isPublic = render || publicHost !== ''
  const allowedHosts = [env.RENDER_EXTERNAL_HOSTNAME ?? '', ...publicHost.split(',')].map(host => host.trim().toLowerCase()).filter(Boolean)
  for (const host of allowedHosts) if (!/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:\d{1,5})?$/.test(host)) throw new Error(`PUBLIC_HOST entry "${host}" must be a bare host name such as chat.example.com.`)
  if (isPublic && allowedHosts.length === 0) throw new Error('Public mode needs a host name: set PUBLIC_HOST (comma-separated) or run on Render, which sets RENDER_EXTERNAL_HOSTNAME.')
  return {
    // Render appends an undocumented number of X-Forwarded-For entries, so use Cloudflare's header unless the hop count is set by hand.
    clientIpHeader: render && !env.TRUSTED_PROXY_HOPS?.trim() ? 'cf-connecting-ip' : undefined,
    port: integer('PORT', env.PORT, 10_000, 65_535),
    host: env.HOST?.trim() || (render ? '0.0.0.0' : '127.0.0.1'),
    access: isPublic ? 'public' as const : 'loopback' as const,
    allowedHosts,
    apiKey: env.GEMINI_API_KEY ?? '',
    dailyLimit: integer('GEMINI_DAILY_LIMIT', env.GEMINI_DAILY_LIMIT, 400),
    visitorDailyLimit: integer('GEMINI_VISITOR_DAILY_LIMIT', env.GEMINI_VISITOR_DAILY_LIMIT, 40),
    trustProxyHops: integer('TRUSTED_PROXY_HOPS', env.TRUSTED_PROXY_HOPS, 1, 10),
  }
}

async function main() {
  const distDir = fileURLToPath(new URL('../dist', import.meta.url))
  try { if (!(await stat(join(distDir, 'index.html'))).isFile()) throw new Error() }
  catch { throw new Error(`Missing ${join(distDir, 'index.html')}. Run "npm run build" before "npm start".`) }
  const settings = readSettings()
  const app = createAppServer({ distDir, ...settings })
  await new Promise<void>((done, fail) => { app.server.once('error', fail); app.server.listen(settings.port, settings.host, done) })
  console.log(`Office Sidequests listening on http://${settings.host}:${settings.port} (${settings.access} mode${settings.apiKey ? '' : ', no Gemini key'})`)
  let stopping = false
  const stop = (signal: string) => {
    if (stopping) process.exit(1)
    stopping = true
    console.log(`${signal} received, shutting down`)
    setTimeout(() => process.exit(1), 10_000).unref()
    void app.close().then(() => process.exit(0))
  }
  process.on('SIGTERM', () => stop('SIGTERM'))
  process.on('SIGINT', () => stop('SIGINT'))
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: unknown) => { console.error(error instanceof Error ? error.message : String(error)); process.exit(1) })
}
