import type { IncomingMessage, Server, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { loadEnv } from 'vite'
import { createAccess } from './access.ts'
import { createCompanionBridge } from './companion.ts'
import { createPokerServer } from './poker/socket.ts'
import { createRoomServer } from './rooms/socket.ts'
import { createLookup, LOOKUP_PATH } from './lookup.ts'

// The key is read on the server only (never a VITE_ variable or `define`), so it cannot reach the browser bundle.
function geminiKey(config: { mode: string; envDir: string | false }) {
  return loadEnv(config.mode, config.envDir, 'GEMINI_').GEMINI_API_KEY ?? ''
}
export function companionPlugin(): Plugin {
  // Poker and the game rooms ride on the dev and preview servers too, in loopback mode, answering only their own paths so Vite's socket is untouched.
  function attachGames(httpServer: unknown) {
    const server = httpServer as Server
    const access = createAccess({ access: 'loopback' })
    const poker = createPokerServer({ access })
    const rooms = createRoomServer({ access })
    for (const games of [poker, rooms]) {
      server.on('upgrade', (req, socket, head) => { games.handleUpgrade(req, socket, head) })
      server.once('close', () => { void games.close() })
    }
    const lookup = createLookup(access, rooms.manager, poker.manager)
    return (req: IncomingMessage, res: ServerResponse, next: () => void) => {
      if ((req.url ?? '').split('?')[0] === LOOKUP_PATH) void lookup(req, res).catch(() => res.destroy())
      else next()
    }
  }
  return {
    name: 'desk-companion',
    configureServer(server) {
      const bridge = createCompanionBridge(globalThis.fetch, { apiKey: geminiKey(server.config) })
      server.middlewares.use((req, res, next) => { void bridge.handle(req, res, next) })
      server.httpServer?.once('close', bridge.close)
      if (server.httpServer) server.middlewares.use(attachGames(server.httpServer))
    },
    configurePreviewServer(server) {
      const bridge = createCompanionBridge(globalThis.fetch, { apiKey: geminiKey(server.config) })
      server.middlewares.use((req, res, next) => { void bridge.handle(req, res, next) })
      server.httpServer.once('close', bridge.close)
      server.middlewares.use(attachGames(server.httpServer))
    },
  }
}
