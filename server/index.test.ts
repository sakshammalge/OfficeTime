import { request as httpRequest } from 'node:http'
import type { IncomingHttpHeaders } from 'node:http'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { companionConfig as config } from '../companion.config.ts'
import { createAccess, normalizeIp } from './access.ts'
import { createAppServer, readSettings, safePath } from './index.ts'
import type { AppOptions } from './index.ts'
import { createLimits } from './limits.ts'

const KEY = 'test-key-SECRET-123'
const chat = { character: 'rukai', kind: 'chat', input: 'Hello', history: [], stage: 'unset' }
const review = {
  character: 'quip', kind: 'review', recentReactions: [],
  activities: [{ count: 8, event: { kind: 'game', game: '2048', action: 'move', metrics: { score: 128, highestTile: 32 } } }],
  context: { game: '2048', theme: 'anime', sound: false, stage: 'unset', remainingSeconds: null },
}
const commentary = { character: 'desmond', kind: 'commentary', moment: { game: 'tictactoe', event: 'start', board: '---------' } }
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } })
const completion = (content: string) => json({ choices: [{ message: { content } }] })
const upstream = vi.fn<typeof fetch>()
const modelCalls = () => upstream.mock.calls.filter(([url]) => String(url).endsWith('/chat/completions')).length
const statusCalls = () => upstream.mock.calls.filter(([url]) => String(url).includes('/models/')).length
type Reply = { status: number; headers: IncomingHttpHeaders; body: string }
let app: ReturnType<typeof createAppServer> | undefined
let port = 0
let dist = ''
let outside = ''
const publicOptions = { access: 'public', allowedHosts: ['example.test'] } as const

beforeEach(async () => {
  upstream.mockReset()
  upstream.mockImplementation(async (url, init) => {
    if (String(url).includes('/models/')) return json({ id: `models/${config.geminiModel}` })
    const request = JSON.parse(String(init?.body))
    return completion(request.messages[0].content.includes('For this decision ONLY') ? '{"reaction":null}' : 'Hello from Gemini.')
  })
  const base = await mkdtemp(join(tmpdir(), 'sidequests-'))
  dist = join(base, 'dist')
  outside = join(base, 'secret.txt')
  await mkdir(join(dist, 'assets'), { recursive: true })
  await writeFile(outside, 'TOP-SECRET')
  await writeFile(join(dist, 'index.html'), '<!doctype html><title>home</title>')
  await writeFile(join(dist, 'favicon.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>')
  await writeFile(join(dist, 'assets', 'index-AbCd1234.js'), 'console.log(1)')
  await writeFile(join(dist, 'assets', 'index-AbCd1234.css'), 'a{}')
  await writeFile(join(dist, '.hidden'), 'dot')
})
afterEach(async () => {
  await app?.close()
  app = undefined
  vi.useRealTimers()
  await rm(dirname(dist), { recursive: true, force: true })
})
async function start(options: Partial<AppOptions> = {}) {
  app = createAppServer({ distDir: dist, apiKey: KEY, fetch: upstream, ...options })
  await new Promise<void>(done => app!.server.listen(0, '127.0.0.1', done))
  const address = app.server.address()
  if (!address || typeof address === 'string') throw new Error('no address')
  port = address.port
}
function call(path: string, { method = 'GET', headers = {}, body }: { method?: string; headers?: Record<string, string>; body?: unknown } = {}) {
  return new Promise<Reply>((done, fail) => {
    const req = httpRequest({ host: '127.0.0.1', port, path, method, headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...headers } }, res => {
      const chunks: Buffer[] = []
      res.on('data', chunk => chunks.push(chunk))
      res.on('end', () => done({ status: res.statusCode ?? 0, headers: res.headers, body: Buffer.concat(chunks).toString('utf8') }))
    })
    req.on('error', fail)
    req.end(body === undefined ? undefined : JSON.stringify(body))
  })
}
let counter = 0
// A visitor behind the proxy: its address is the entry the proxy appended, and its cookie is optional.
function post(body: unknown, who: { ip?: string; cookie?: string; spoof?: string; headers?: Record<string, string> } = {}) {
  const ip = who.ip ?? `10.0.0.${++counter}`
  return call('/api/companion/chat', {
    method: 'POST', body,
    headers: { Host: 'example.test', Origin: 'https://example.test', 'X-Forwarded-For': `${who.spoof ?? '6.6.6.6'}, ${ip}`, ...(who.cookie ? { Cookie: `ec_visitor=${who.cookie}` } : {}), ...who.headers },
  })
}
const code = (reply: Reply) => JSON.parse(reply.body).code
const later = (ms: number) => vi.setSystemTime(Date.now() + ms)
const cookie = (n: number) => n.toString(16).padStart(32, '0')

it('serves the site with types, caching and security headers, and supports HEAD and conditional requests', async () => {
  await start()
  const home = await call('/')
  expect(home.status).toBe(200)
  expect(home.body).toContain('<title>home</title>')
  expect(home.headers['content-type']).toBe('text/html; charset=utf-8')
  expect(home.headers['cache-control']).toBe('no-cache')
  expect(home.headers['x-content-type-options']).toBe('nosniff')
  expect(home.headers['referrer-policy']).toBe('same-origin')
  expect(home.headers['content-security-policy']).toContain("frame-ancestors 'none'")
  const js = await call('/assets/index-AbCd1234.js')
  expect(js.headers['content-type']).toBe('text/javascript; charset=utf-8')
  expect(js.headers['cache-control']).toBe('public, max-age=31536000, immutable')
  expect((await call('/assets/index-AbCd1234.css')).headers['content-type']).toBe('text/css; charset=utf-8')
  const icon = await call('/favicon.svg')
  expect(icon.headers['content-type']).toBe('image/svg+xml')
  expect(icon.headers['cache-control']).not.toContain('immutable')
  expect((await call('/index.html')).headers['cache-control']).toBe('no-cache')
  const head = await call('/assets/index-AbCd1234.js', { method: 'HEAD' })
  expect(head.status).toBe(200)
  expect(head.body).toBe('')
  expect(head.headers['content-length']).toBe('14')
  const again = await call('/', { headers: { 'If-None-Match': String(home.headers.etag) } })
  expect(again.status).toBe(304)
  expect((await call('/?table=ABC123')).status).toBe(200)
})
it('answers 404 for missing files and unknown API routes, and 405 for other methods', async () => {
  await start()
  expect((await call('/missing.js')).status).toBe(404)
  expect((await call('/assets/')).status).toBe(404)
  expect((await call('/.hidden')).status).toBe(404)
  const api = await call('/api/nothing')
  expect(api.status).toBe(404)
  expect(api.headers['content-type']).toContain('application/json')
  expect((await call('/', { method: 'POST', body: {} })).status).toBe(405)
  expect((await call('/', { method: 'DELETE' })).headers.allow).toBe('GET, HEAD')
})
it.each([
  '/../secret.txt', '/..%2fsecret.txt', '/%2e%2e/secret.txt', '/%2e%2e%2fsecret.txt', '/..%5csecret.txt', '/assets/..%2f..%2fsecret.txt',
  '/%00', '/index.html%00.png', '/C:/Windows/win.ini', '/c%3a/secret.txt', '/%252e%252e/secret.txt', '//secret.txt', '/assets/%2e%2e/%2e%2e/secret.txt', '/%',
])('refuses the traversal attempt %s', async path => {
  await start()
  const reply = await call(path)
  expect([400, 404]).toContain(reply.status)
  expect(reply.body).not.toContain('TOP-SECRET')
})
it('maps paths with safePath only inside the root', () => {
  const root = resolve(dist)
  expect(safePath(root, '/assets/index-AbCd1234.js')).toBe(join(root, 'assets', 'index-AbCd1234.js'))
  for (const bad of ['/..', '/a/../b', '/a\\b', '/a:b', '/%2e%2e/x', '/.env', 'relative', '/a\0b']) expect(safePath(root, bad)).toBeNull()
})
it('answers /healthz without a Host requirement or any upstream call', async () => {
  await start(publicOptions)
  const reply = await call('/healthz', { headers: { Host: 'anything.invalid' } })
  expect(reply.status).toBe(200)
  expect(reply.body).toBe('ok')
  expect((await call('/healthz', { method: 'HEAD' })).status).toBe(200)
  expect(upstream).not.toHaveBeenCalled()
})
it('keeps the loopback rules on the companion API when not public', async () => {
  await start()
  const origin = `http://127.0.0.1:${port}`
  expect((await call('/api/companion/chat', { method: 'POST', body: chat, headers: { Origin: origin } })).status).toBe(200)
  expect((await call('/api/companion/chat', { method: 'POST', body: chat, headers: { Origin: 'https://example.test' } })).status).toBe(403)
  expect((await call('/api/companion/status', { headers: { Host: `example.test:${port}` } })).status).toBe(403)
  const first = await call('/api/companion/status')
  expect(first.headers['set-cookie']).toBeUndefined()
  expect(first.status).toBe(200)
})
it('requires an allowed Host, a matching https Origin on POST, and rejects cross-site fetches in public mode', async () => {
  await start(publicOptions)
  const headers = { Host: 'example.test', Origin: 'https://example.test' }
  expect((await call('/api/companion/status', { headers })).status).toBe(200)
  expect((await call('/api/companion/status', { headers: { Host: 'example.test' } })).status).toBe(200)
  expect((await call('/api/companion/status', { headers: { Host: 'EXAMPLE.test' } })).status).toBe(200)
  expect((await call('/api/companion/status', { headers: { Host: '' } })).status).toBe(403)
  expect((await call('/api/companion/status', { headers: { Host: 'evil.test' } })).status).toBe(403)
  expect((await call('/api/companion/status', { headers: { Host: 'example.test.evil.test' } })).status).toBe(403)
  expect((await call('/api/companion/status', { headers: { Host: 'user@example.test' } })).status).toBe(403)
  expect((await call('/api/companion/status', { headers: { ...headers, Origin: 'https://evil.test' } })).status).toBe(403)
  expect((await call('/api/companion/status', { headers: { ...headers, Origin: 'http://example.test' } })).status).toBe(403)
  expect((await call('/api/companion/status', { headers: { ...headers, Origin: 'null' } })).status).toBe(403)
  expect((await call('/api/companion/status', { headers: { ...headers, 'Sec-Fetch-Site': 'cross-site' } })).status).toBe(403)
  expect((await call('/api/companion/status', { headers: { ...headers, 'Sec-Fetch-Site': 'same-origin' } })).status).toBe(200)
  expect((await call('/api/companion/chat', { method: 'POST', body: chat, headers: { Host: 'example.test' } })).status).toBe(403)
  expect((await call('/api/companion/chat', { method: 'POST', body: chat, headers: { ...headers, Origin: 'https://evil.test' } })).status).toBe(403)
  expect((await post(chat)).status).toBe(200)
})
it('allows more than one public host and plain http only for localhost', async () => {
  await start({ access: 'public', allowedHosts: ['example.test', 'play.example.org', 'localhost'] })
  const ok = (host: string, origin: string) => call('/api/companion/chat', { method: 'POST', body: chat, headers: { Host: host, Origin: origin, 'X-Forwarded-For': `10.1.1.${++counter}` } })
  expect((await ok('play.example.org', 'https://play.example.org')).status).toBe(200)
  expect((await ok('play.example.org', 'http://play.example.org')).status).toBe(403)
  expect((await ok(`localhost:${port}`, `http://localhost:${port}`)).status).toBe(200)
})
it('refuses to run the local provider on a public site', () => {
  expect(() => createAppServer({ distDir: dist, provider: 'local', ...publicOptions })).toThrow('local provider')
})
it('gives each visitor an HttpOnly SameSite cookie once and unknown companion routes a 404', async () => {
  await start(publicOptions)
  const first = await post(chat)
  const cookieHeader = String(first.headers['set-cookie'])
  expect(cookieHeader).toMatch(/^ec_visitor=[a-f0-9]{32}; Path=\/; HttpOnly; SameSite=Lax/)
  const again = await post(chat, { cookie: cookieHeader.slice(11, 43) })
  expect(again.headers['set-cookie']).toBeUndefined()
  const missing = await call('/api/companion/forward', { headers: { Host: 'example.test' } })
  expect(missing.status).toBe(404)
})
it('does not let one visitor block another, but does enforce the one-at-a-time lock and intervals per visitor', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  await start(publicOptions)
  const releases: (() => void)[] = []
  upstream.mockImplementation(() => new Promise<Response>(done => { releases.push(() => done(completion('Hello from Gemini.'))) }))
  const a = post(chat, { ip: '10.9.0.1' })
  const b = post(chat, { ip: '10.9.0.2' })
  await vi.waitFor(() => expect(releases).toHaveLength(2))
  const busy = await post(chat, { ip: '10.9.0.1' })
  expect(busy.status).toBe(429)
  releases.forEach(release => release())
  expect([(await a).status, (await b).status]).toEqual([200, 200])
  upstream.mockImplementation(async () => completion('Hello from Gemini.'))
  expect((await post(chat, { ip: '10.9.0.1' })).status).toBe(429)
  expect((await post(chat, { ip: '10.9.0.3' })).status).toBe(200)
  later(config.manualIntervalMs + 1)
  expect((await post(chat, { ip: '10.9.0.1' })).status).toBe(200)
})
it('spaces automatic reviews per visitor with a code the client can ignore', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  await start(publicOptions)
  expect((await post(review, { ip: '10.8.0.1' })).status).toBe(200)
  const rested = await post(review, { ip: '10.8.0.1' })
  expect(rested.status).toBe(429)
  expect(code(rested)).toBe('rate_limited')
  expect((await post(review, { ip: '10.8.0.2' })).status).toBe(200)
})
it('limits concurrent generations overall with a busy reply', async () => {
  await start({ ...publicOptions, maxConcurrent: 2 })
  const releases: (() => void)[] = []
  upstream.mockImplementation(() => new Promise<Response>(done => { releases.push(() => done(completion('Hello'))) }))
  const first = [post(chat), post(chat)]
  await vi.waitFor(() => expect(releases).toHaveLength(2))
  const third = await post(chat)
  expect(third.status).toBe(429)
  expect(code(third)).toBe('busy')
  expect(releases).toHaveLength(2)
  releases.forEach(release => release())
  await Promise.all(first)
  upstream.mockImplementation(async () => completion('Hello'))
  expect((await post(chat)).status).toBe(200)
})
it('caps a visitor per day, keeping at most half for automatic requests, with no upstream call past the cap', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  await start({ ...publicOptions, visitorDailyLimit: 4 })
  const who = { ip: '10.7.0.1', cookie: cookie(1) }
  const step = async (body: unknown) => { later(config.reviewIntervalMs + config.speechIntervalMs); return post(body, who) }
  expect((await step(commentary)).status).toBe(200)
  expect((await step(commentary)).status).toBe(200)
  const resting = await step(commentary)
  expect(resting.status).toBe(429)
  expect(JSON.parse(resting.body)).toEqual({ error: 'The companion is resting until tomorrow.', code: 'daily_limit' })
  expect(code(await step(review))).toBe('daily_limit')
  expect(modelCalls()).toBe(2)
  expect((await step(chat)).status).toBe(200)
  expect((await step(chat)).status).toBe(200)
  expect(code(await step(chat))).toBe('daily_limit')
  expect(modelCalls()).toBe(4)
})
it('counts the JSON format correction as a second generation', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  await start({ ...publicOptions, visitorDailyLimit: 4 })
  const who = { ip: '10.6.0.1', cookie: cookie(2) }
  upstream.mockImplementationOnce(async () => completion('not json')).mockImplementation(async () => completion('{"reaction":null}'))
  expect((await post(review, who)).status).toBe(200)
  expect(modelCalls()).toBe(2)
  later(config.reviewIntervalMs + 1)
  expect(code(await post(review, who))).toBe('daily_limit')
  expect(modelCalls()).toBe(2)
})
it('stops the correction attempt itself when the cap is reached between the two attempts', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  await start({ ...publicOptions, visitorDailyLimit: 2 })
  upstream.mockImplementation(async () => completion('not json'))
  const reply = await post(review, { ip: '10.6.1.1', cookie: cookie(3) })
  expect(reply.status).toBe(429)
  expect(code(reply)).toBe('daily_limit')
  expect(modelCalls()).toBe(1)
})
it('caps the whole site per day, reserving a little for the shared daily thought', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  await start({ ...publicOptions, dailyLimit: 10, visitorDailyLimit: 100 })
  const today = new Date().toISOString().slice(0, 10)
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10)
  const thought = (date: string) => call(`/api/companion/thought?date=${date}`, { headers: { Host: 'example.test', Origin: 'https://example.test' } })
  for (let i = 0; i < 9; i++) expect((await post(chat)).status).toBe(200)
  expect(code(await post(chat))).toBe('daily_limit')
  expect(modelCalls()).toBe(9)
  expect((await thought(today)).status).toBe(200)
  expect(modelCalls()).toBe(10)
  const refused = await thought(yesterday)
  expect(refused.status).toBe(429)
  expect(code(refused)).toBe('daily_limit')
  expect(modelCalls()).toBe(10)
  expect((await thought(today)).status).toBe(200)
  expect(modelCalls()).toBe(10)
})
it('resets every counter when the UTC day changes', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(Date.UTC(2030, 0, 1, 23, 59, 0))
  await start({ ...publicOptions, dailyLimit: 10, visitorDailyLimit: 2 })
  const who = { ip: '10.5.0.1', cookie: cookie(4) }
  expect((await post(chat, who)).status).toBe(200)
  later(config.manualIntervalMs + 1)
  expect((await post(chat, who)).status).toBe(200)
  later(config.manualIntervalMs + 1)
  expect(code(await post(chat, who))).toBe('daily_limit')
  vi.setSystemTime(Date.UTC(2030, 0, 2, 0, 0, 1))
  expect((await post(chat, who)).status).toBe(200)
})
it('ignores spoofed X-Forwarded-For entries and caps a network even when cookies are cleared or forged', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  await start({ ...publicOptions, visitorDailyLimit: 2 })
  expect((await post(chat, { ip: '10.4.0.1', spoof: '1.1.1.1' })).status).toBe(200)
  expect((await post(chat, { ip: '10.4.0.1', spoof: '2.2.2.2' })).status).toBe(429)
  expect((await post(chat, { ip: '10.4.0.2', spoof: '1.1.1.1' })).status).toBe(200)
  let ok = 0
  let refused = 0
  for (let i = 0; i < 12; i++) {
    later(config.manualIntervalMs + 1)
    const reply = await post(chat, { ip: '10.4.0.9', cookie: cookie(100 + i) })
    if (reply.status === 200) ok++
    else if (code(reply) === 'daily_limit') refused++
  }
  expect(ok).toBe(8)
  expect(refused).toBe(4)
})
it('counts companion, poker and room visitors by the Render header when one is configured', async () => {
  await start({ ...publicOptions, clientIpHeader: 'cf-connecting-ip', visitorDailyLimit: 1 })
  const from = (address: string) => post(chat, { ip: '172.16.0.9', cookie: cookie(5), headers: { 'CF-Connecting-IP': address } })
  expect((await from('1.2.3.4')).status).toBe(200)
  expect((await from('5.6.7.8')).status).toBe(200)
  // poker and rooms are handed this same access object
  const req = { headers: { 'cf-connecting-ip': '1.2.3.4' }, socket: {} } as never
  expect(app!.access.clientIp(req)).toBe('1.2.3.4')
})
it('picks the trusted proxy entry by position and ignores the header entirely in loopback mode', () => {
  const req = (forwarded: string) => ({ headers: { 'x-forwarded-for': forwarded }, socket: { remoteAddress: '::ffff:192.168.1.5' } }) as never
  expect(createAccess({ access: 'public', allowedHosts: ['a.test'] }).clientIp(req('9.9.9.9, 1.2.3.4'))).toBe('1.2.3.4')
  expect(createAccess({ access: 'public', allowedHosts: ['a.test'], trustProxyHops: 2 }).clientIp(req('9.9.9.9, 1.2.3.4, 5.6.7.8'))).toBe('1.2.3.4')
  expect(createAccess({ access: 'public', allowedHosts: ['a.test'] }).clientIp(req('not-an-ip'))).toBe('192.168.1.5')
  expect(createAccess({ access: 'public', allowedHosts: ['a.test'] }).clientIp({ headers: {}, socket: { remoteAddress: '10.0.0.1' } } as never)).toBe('10.0.0.1')
  expect(createAccess().clientIp(req('1.2.3.4'))).toBe('192.168.1.5')
  expect(normalizeIp('2001:db8:1:2:aaaa:bbbb:cccc:dddd')).toBe(normalizeIp('2001:db8:1:2::1'))
  expect(normalizeIp('2001:db8:1:3::1')).not.toBe(normalizeIp('2001:db8:1:2::1'))
})
it('keeps visitor memory bounded and evicts idle and oldest entries', () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  const limits = createLimits({ total: 1000, visitor: 10, maxEntries: 10, idleMs: 1000 })
  for (let i = 0; i < 200; i++) limits.visitor(`10.3.${i >> 8}.${i & 255}`, cookie(i))
  expect(limits.sizes().visitors).toBeLessThanOrEqual(10)
  expect(limits.sizes().addresses).toBeLessThanOrEqual(10)
  const busy = limits.visitor('10.3.9.9', cookie(999))
  busy.generating = true
  for (let i = 0; i < 50; i++) limits.visitor(`10.3.10.${i}`, cookie(i))
  expect(limits.visitor('10.3.9.9', cookie(999))).toBe(busy)
  later(5000)
  limits.visitor('10.3.11.1', cookie(7))
  expect(limits.sizes().visitors).toBeLessThanOrEqual(2)
})
it('shares and caches the successful upstream model check for five minutes, never caching failures', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  await start(publicOptions)
  const status = () => call('/api/companion/status', { headers: { Host: 'example.test', 'X-Forwarded-For': `10.2.0.${++counter}` } })
  let release!: () => void
  upstream.mockImplementationOnce(() => new Promise<Response>(done => { release = () => done(json({ id: config.geminiModel })) }))
  const flights = [status(), status(), status()]
  await vi.waitFor(() => expect(statusCalls()).toBe(1))
  release()
  expect((await Promise.all(flights)).map(reply => reply.status)).toEqual([200, 200, 200])
  expect(statusCalls()).toBe(1)
  expect(JSON.parse((await status()).body)).toEqual({ model: config.geminiModel })
  expect(statusCalls()).toBe(1)
  later(300_001)
  upstream.mockImplementationOnce(async () => json({}, 500))
  expect((await status()).status).toBe(503)
  expect((await status()).status).toBe(200)
  expect(statusCalls()).toBe(3)
})
it('never returns the API key, including when the model service fails or echoes it', async () => {
  await start(publicOptions)
  upstream.mockImplementation(async () => { throw new Error(`connect failed for Bearer ${KEY}`) })
  const failed = await post(chat)
  upstream.mockImplementation(async () => json({ error: { message: `bad key ${KEY}` } }, 401))
  const rejected = await post(chat)
  const replies = [failed, rejected, await call('/'), await call('/api/companion/status', { headers: { Host: 'example.test' } })]
  for (const reply of replies) expect(JSON.stringify(reply)).not.toContain(KEY)
})
it('has no path from server/index.ts to vite', async () => {
  const seen = new Set<string>()
  const visit = async (file: string) => {
    if (seen.has(file)) return
    seen.add(file)
    const text = await readFile(file, 'utf8')
    for (const match of text.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) {
      const target = match[1]
      expect(target === 'vite' || target.startsWith('vite/') || target.startsWith('vitest') || target.includes('vite-plugin')).toBe(false)
      if (target.startsWith('.')) await visit(resolve(dirname(file), target))
    }
  }
  await visit(resolve(import.meta.dirname, 'index.ts'))
  expect([...seen].some(file => file.endsWith('companion.ts'))).toBe(true)
})
it('hands upgrades to onUpgrade and destroys the rest', async () => {
  const seen: string[] = []
  await start({
    onUpgrade: (req, socket) => {
      seen.push(String(req.url))
      if (req.url !== '/custom') return false
      socket.on('end', () => socket.end())
      socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n')
      return true
    },
  })
  const upgrade = (path: string) => new Promise<string>(done => {
    const req = httpRequest({ host: '127.0.0.1', port, path, headers: { Connection: 'Upgrade', Upgrade: 'websocket' } })
    req.on('upgrade', (res, socket) => { socket.destroy(); done(`upgraded ${res.statusCode}`) })
    req.on('error', () => done('destroyed'))
    req.end()
  })
  expect(await upgrade('/custom')).toBe('upgraded 101')
  expect(await upgrade('/other')).toBe('destroyed')
  expect(seen).toEqual(['/custom', '/other'])
})
it('destroys upgrades when no handler is attached', async () => {
  await start({ poker: false })
  const result = await new Promise<string>(done => {
    const req = httpRequest({ host: '127.0.0.1', port, path: '/api/poker', headers: { Connection: 'Upgrade', Upgrade: 'websocket' } })
    req.on('upgrade', () => done('upgraded'))
    req.on('error', () => done('destroyed'))
    req.end()
  })
  expect(result).toBe('destroyed')
})
it('closes promptly, aborting pending generations', async () => {
  await start()
  upstream.mockImplementation((_url, init) => new Promise<Response>((_done, fail) => init?.signal?.addEventListener('abort', () => fail(new Error('aborted')))))
  const pending = call('/api/companion/chat', { method: 'POST', body: chat, headers: { Origin: `http://127.0.0.1:${port}` } })
  await vi.waitFor(() => expect(upstream).toHaveBeenCalled())
  const started = Date.now()
  await app!.close()
  expect(Date.now() - started).toBeLessThan(2000)
  expect((await pending.catch(() => ({ status: 0 }))).status).not.toBe(200)
})
it('reads and validates the environment', () => {
  expect(readSettings({})).toMatchObject({ port: 10000, host: '127.0.0.1', access: 'loopback', dailyLimit: 400, visitorDailyLimit: 40 })
  expect(readSettings({ RENDER: 'true', RENDER_EXTERNAL_HOSTNAME: 'App.onrender.com', PUBLIC_HOST: 'a.example.com, b.example.com', PORT: '8080' }))
    .toMatchObject({ port: 8080, host: '0.0.0.0', access: 'public', allowedHosts: ['app.onrender.com', 'a.example.com', 'b.example.com'] })
  expect(readSettings({ HOST: '0.0.0.0', PUBLIC_HOST: 'x.example.com' })).toMatchObject({ host: '0.0.0.0', access: 'public' })
  expect(readSettings({ RENDER: 'true', RENDER_EXTERNAL_HOSTNAME: 'a.onrender.com', GEMINI_DAILY_LIMIT: '50', GEMINI_VISITOR_DAILY_LIMIT: '5' })).toMatchObject({ dailyLimit: 50, visitorDailyLimit: 5 })
  for (const bad of [{ PORT: '0' }, { PORT: 'abc' }, { PORT: '70000' }, { PORT: '80.5' }, { GEMINI_DAILY_LIMIT: '0' }, { GEMINI_DAILY_LIMIT: '-3' },
    { GEMINI_VISITOR_DAILY_LIMIT: 'lots' }, { GEMINI_DAILY_LIMIT: '1e3' }, { RENDER: 'true' }, { PUBLIC_HOST: 'https://bad.example.com/' }]) {
    expect(() => readSettings(bad)).toThrow()
  }
})
