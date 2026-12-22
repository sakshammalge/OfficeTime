import { createEndpoint } from '../ws-endpoint.ts'
import type { Endpoint, EndpointOptions } from '../ws-endpoint.ts'
import { createRoomManager } from './rooms.ts'
import type { RoomManager, RoomManagerOptions } from './rooms.ts'
import { parseRoomClientFrame } from '../../src/games/online/protocol.ts'
import type { RoomClientMessage, RoomErrorCode, RoomServerMessage } from '../../src/games/online/protocol.ts'

// The /api/rooms WebSocket endpoint. It never logs names, words, questions or tokens.
export const ROOMS_PATH = '/api/rooms'
export type RoomServerOptions = EndpointOptions & { manager?: RoomManager; managerOptions?: RoomManagerOptions }
export type RoomServer = Endpoint & { manager: RoomManager }

export function createRoomServer(options: RoomServerOptions): RoomServer {
  const manager = options.manager ?? createRoomManager(options.managerOptions)
  const endpoint = createEndpoint<RoomClientMessage, RoomServerMessage>(options, {
    path: ROOMS_PATH,
    parse: parseRoomClientFrame,
    enter: (ip, message, sink) => message.type === 'create' ? manager.create(ip, message.game, message.name, message.settings, sink)
      : message.type === 'join' ? manager.join(ip, message.game, message.code, message.name, sink)
        : message.type === 'resume' ? manager.resume(ip, message.code, message.token, sink) : null,
    error: (code, message) => ({ type: 'error', code: code as RoomErrorCode, message }),
    pong: { type: 'pong' },
    noSeat: { code: 'notInRoom', message: 'Create or join a room first.' },
    authReason: 'No room was joined in time.',
    shutdown: reason => manager.close(reason),
  })
  return { ...endpoint, manager }
}
