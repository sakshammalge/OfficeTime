import { createEndpoint } from '../ws-endpoint.ts'
import type { Endpoint, EndpointOptions } from '../ws-endpoint.ts'
import { createTableManager } from './tables.ts'
import type { ManagerOptions, TableManager } from './tables.ts'
import { parseClientFrame } from '../../src/games/poker/protocol.ts'
import type { ClientMessage, ErrorCode, ServerMessage } from '../../src/games/poker/protocol.ts'

// The /api/poker WebSocket endpoint. It never logs names, cards, tokens or message contents.
export const POKER_PATH = '/api/poker'
export type PokerServerOptions = EndpointOptions & { manager?: TableManager; managerOptions?: ManagerOptions }
export type PokerServer = Endpoint & { manager: TableManager }

export function createPokerServer(options: PokerServerOptions): PokerServer {
  const manager = options.manager ?? createTableManager(options.managerOptions)
  const endpoint = createEndpoint<ClientMessage, ServerMessage>(options, {
    path: POKER_PATH,
    parse: parseClientFrame,
    enter: (ip, message, sink) => message.type === 'create' ? manager.create(ip, message.name, sink, message.options)
      : message.type === 'join' ? manager.join(ip, message.code, message.name, sink)
        : message.type === 'resume' ? manager.resume(ip, message.code, message.token, sink) : null,
    error: (code, message) => ({ type: 'error', code: code as ErrorCode, message }),
    pong: { type: 'pong' },
    noSeat: { code: 'notSeated', message: 'Create or join a table first.' },
    authReason: 'No table was joined in time.',
    shutdown: reason => manager.close(reason),
  })
  return { ...endpoint, manager }
}
