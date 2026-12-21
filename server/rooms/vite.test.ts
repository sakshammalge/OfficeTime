import { afterEach, expect, it } from 'vitest'
import WebSocket from 'ws'
import { createServer } from 'vite'
import type { ViteDevServer } from 'vite'

let dev: ViteDevServer | undefined
afterEach(async () => { await dev?.close(); dev = undefined })

it('serves game rooms on the dev server', async () => {
  dev = await createServer({ logLevel: 'silent', server: { host: '127.0.0.1', port: 0, strictPort: false }, optimizeDeps: { noDiscovery: true, include: [] } })
  await dev.listen()
  const { port } = dev.httpServer!.address() as { port: number }
  const ws = new WebSocket(`ws://127.0.0.1:${port}/api/rooms`, { origin: `http://127.0.0.1:${port}` })
  const welcome = new Promise<string>(done => ws.on('message', data => { if (String(data).includes('"welcome"')) done(String(data)) }))
  await new Promise((done, fail) => { ws.once('open', done); ws.once('error', fail) })
  ws.send(JSON.stringify({ type: 'create', game: 'hangman', name: 'Dev', settings: { rounds: 1 } }))
  expect(JSON.parse(await welcome)).toMatchObject({ type: 'welcome', seat: 0 })
  ws.close()
  await new Promise(resolve => setTimeout(resolve, 50))
}, 30_000)
