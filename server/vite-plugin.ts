import type { Server } from 'node:http'
import type { Plugin } from 'vite'
import { loadEnv } from 'vite'
import { createAccess } from './access.ts'
import { createCompanionBridge } from './companion.ts'
import { createPokerServer } from './poker/socket.ts'
import { createRoomServer } from './rooms/socket.ts'

// The key is read on the server only (never a VITE_ variable or `define`), so it cannot reach the browser bundle.
function geminiKey(config: { mode: string; envDir: string | false }) {
  return loadEnv(config.mode, config.envDir, 'GEMINI_').GEMINI_API_KEY ?? ''
}
export function companionPlugin(): Plugin {
  // Poker and the game rooms ride on the dev and preview servers too, in loopback mode, answering only their own paths so Vite's socket is untouched.
  function attachGames(httpServer: unknown) {
    const server = httpServer as Server
    const access = createAccess({ access: 'loopback' })
    for (const games of [createPokerServer({ access }), createRoomServer({ access })]) {
      server.on('upgrade', (req, socket, head) => { games.handleUpgrade(req, socket, head) })
      server.once('close', () => { void games.close() })
    }
  }
  return {
    name: 'desk-companion',
    configureServer(server) {
      const bridge = createCompanionBridge(globalThis.fetch, { apiKey: geminiKey(server.config) })
      server.middlewares.use((req, res, next) => { void bridge.handle(req, res, next) })
      server.httpServer?.once('close', bridge.close)
      if (server.httpServer) attachGames(server.httpServer)
    },
    configurePreviewServer(server) {
      const bridge = createCompanionBridge(globalThis.fetch, { apiKey: geminiKey(server.config) })
      server.middlewares.use((req, res, next) => { void bridge.handle(req, res, next) })
      server.httpServer.once('close', bridge.close)
      attachGames(server.httpServer)
    },
  }
}
