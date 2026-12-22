import { request } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, expect, it } from 'vitest'
import { createServer } from 'vite'
import type { ViteDevServer } from 'vite'
import { createAppServer } from './index.ts'
import type { Sink as RoomSink } from './rooms/rooms.ts'
import type { Sink as TableSink } from './poker/tables.ts'

let app: ReturnType<typeof createAppServer> | undefined
let dev: ViteDevServer | undefined
afterEach(async () => { await app?.close(); app = undefined; await dev?.close(); dev = undefined })

const sink: RoomSink & TableSink = { send() {}, close() {} }
async function start() {
  app = createAppServer({ distDir: '.', rooms: { managerOptions: { failuresPerWindow: 3 } }, poker: { managerOptions: { failuresPerWindow: 3 } } })
  await new Promise<void>(done => app!.server.listen(0, '127.0.0.1', done))
  return (app.server.address() as AddressInfo).port
}
function post(port: number, body: string, headers: Record<string, string> = { origin: `http://127.0.0.1:${port}` }, method = 'POST') {
  return new Promise<{ status: number; body: unknown }>((done, fail) => {
    const req = request({ host: '127.0.0.1', port, path: '/api/lookup', method, headers: { 'content-type': 'application/json', ...headers } }, res => {
      let text = ''
      res.on('data', chunk => { text += String(chunk) })
      res.on('end', () => done({ status: res.statusCode!, body: JSON.parse(text) }))
    })
    req.on('error', fail)
    req.end(body)
  })
}
const ask = (port: number, code: string) => post(port, JSON.stringify({ code }))
// The code a new room or table was given, which only its creator is told.
function created(manager: { create: (...args: never[]) => { ok: boolean; session?: { code: string } } }, ...args: unknown[]) {
  const made = manager.create(...args as never[])
  if (!made.ok) throw new Error('not created')
  return made.session!.code
}

it('says which game a code belongs to, for rooms and poker tables, and nothing more', async () => {
  const port = await start()
  const room = created(app!.rooms!.manager, '1.1.1.1', 'fourrow', 'Ann', {}, sink)
  const table = created(app!.poker!.manager, '1.1.1.1', 'Ann', sink)
  expect(await ask(port, room)).toEqual({ status: 200, body: { game: 'fourrow' } })
  expect(await ask(port, ` ${table.toLowerCase()} `)).toEqual({ status: 200, body: { game: 'poker' } })
})

it('refuses other sites, other methods and malformed requests', async () => {
  const port = await start()
  expect((await post(port, '{"code":"ABC234"}', {})).status).toBe(403)
  expect((await post(port, '{"code":"ABC234"}', { origin: 'https://elsewhere.example' })).status).toBe(403)
  expect((await post(port, '', undefined, 'GET')).status).toBe(405)
  for (const body of ['', 'nonsense', '{"code":"AB"}', 'null']) expect((await post(port, body)).status).toBe(400)
  expect((await post(port, `{"code":"${'A'.repeat(400)}"}`)).status).toBe(413)
})

it('counts wrong codes against the same budget as joining', async () => {
  const port = await start()
  const room = created(app!.rooms!.manager, '1.1.1.1', 'dots', 'Ann', { size: 'medium' }, sink)
  const wrong = room === 'ZZZZZ2' ? 'ZZZZZ3' : 'ZZZZZ2'
  // One wrong join and two wrong lookups use up all three tries.
  expect(app!.rooms!.manager.join('127.0.0.1', 'dots', wrong, 'Bo', sink)).toMatchObject({ ok: false, error: { code: 'notFound' } })
  for (let i = 0; i < 2; i++) expect((await ask(port, wrong)).status).toBe(404)
  expect((await ask(port, room)).status).toBe(429)
  expect(app!.rooms!.manager.join('127.0.0.1', 'dots', room, 'Bo', sink)).toMatchObject({ ok: false, error: { code: 'rateLimited' } })
  // Somebody else is not held back.
  expect(app!.rooms!.manager.join('2.2.2.2', 'dots', room, 'Cy', sink).ok).toBe(true)
})

it('answers on the dev server too', async () => {
  dev = await createServer({ logLevel: 'silent', server: { host: '127.0.0.1', port: 0, strictPort: false }, optimizeDeps: { noDiscovery: true, include: [] } })
  await dev.listen()
  const { port } = dev.httpServer!.address() as AddressInfo
  expect(await ask(port, 'ABC234')).toEqual({ status: 404, body: { error: 'No room or table has that code.' } })
}, 30_000)
