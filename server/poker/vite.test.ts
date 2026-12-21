import { afterEach, expect, it } from 'vitest'
import WebSocket from 'ws'
import { createServer } from 'vite'
import type { ViteDevServer } from 'vite'

let dev: ViteDevServer | undefined
afterEach(async () => { await dev?.close(); dev = undefined })

const open = (url: string, protocols?: string, origin?: string) => new Promise<{ ws: WebSocket; first: Promise<string> }>((resolve, reject) => {
  const ws = new WebSocket(url, protocols, origin ? { origin } : undefined)
  const first = new Promise<string>(done => ws.once('message', data => done(String(data))))
  ws.once('open', () => resolve({ ws, first }))
  ws.once('error', reject)
  ws.once('unexpected-response', (_req, res) => reject(new Error(`HTTP ${res.statusCode}`)))
})

it('serves poker and Vite hot reload side by side on the dev server', async () => {
  dev = await createServer({ logLevel: 'silent', server: { host: '127.0.0.1', port: 0, strictPort: false }, optimizeDeps: { noDiscovery: true, include: [] } })
  await dev.listen()
  const address = dev.httpServer!.address() as { port: number }
  const origin = `http://127.0.0.1:${address.port}`
  const hmr = await open(`ws://127.0.0.1:${address.port}/?token=${dev.config.webSocketToken}`, 'vite-hmr')
  expect(await hmr.first).toContain('connected')
  const poker = await open(`ws://127.0.0.1:${address.port}/api/poker`, undefined, origin)
  const reply = new Promise<string>(done => poker.ws.on('message', data => { if (String(data).includes('"welcome"')) done(String(data)) }))
  poker.ws.send(JSON.stringify({ type: 'create', name: 'Dev' }))
  expect(JSON.parse(await reply)).toMatchObject({ type: 'welcome', seat: 0 })
  await expect(open(`ws://127.0.0.1:${address.port}/api/poker`, undefined, 'http://evil.example')).rejects.toThrow('HTTP 403')
  expect(hmr.ws.readyState).toBe(WebSocket.OPEN)
  hmr.ws.close()
  poker.ws.close()
  await new Promise(resolve => setTimeout(resolve, 50))
}, 30_000)
