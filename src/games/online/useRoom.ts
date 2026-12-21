import { useEffect, useMemo, useRef, useState } from 'react'
import { Connection } from './connection'
import type { ConnectionState } from './connection'
import { parseRoomServerMessage } from './protocol'
import type { RoomClientMessage, RoomGame, RoomServerMessage, RoomSettings, RoomView } from './protocol'
import { readSession, resumableSession, writeSession } from './session'

export type RoomState = ConnectionState & { room: RoomView | null }
export type RoomCommand = Exclude<RoomClientMessage, { type: 'create' | 'join' | 'resume' | 'leave' | 'ping' }>

const initialState = (game: RoomGame): RoomState => ({ status: resumableSession(game) ? 'connecting' : 'idle', room: null, error: '', notice: '', busy: false })

export class RoomClient extends Connection<RoomState, RoomClientMessage, RoomServerMessage> {
  private game: RoomGame

  constructor(game: RoomGame, onChange: (state: RoomState) => void, random: () => number = Math.random) {
    super({
      path: '/api/rooms', initial: initialState(game), parse: parseRoomServerMessage,
      readSession: () => readSession(game), resumableSession: () => resumableSession(game), writeSession: session => writeSession(game, session),
      cleared: { room: null }, hasData: state => state.room !== null,
      text: {
        unopened: 'Could not open a connection to the room server.',
        ended: 'That room has ended, so your seat is gone.',
        replaced: 'This seat was opened in another window.',
        gone: 'You are no longer in that room.',
        closed: 'The room server closed the connection. Check your connection, then retry.',
        noAnswer: 'The room server did not answer. It may still be starting up. Please retry in a minute.',
      },
    }, onChange, random)
    this.game = game
  }
  create(name: string, settings: RoomSettings) { this.begin({ type: 'create', game: this.game, name, settings }) }
  join(code: string, name: string) { this.begin({ type: 'join', game: this.game, code, name }) }
  protected handle(message: Extract<RoomServerMessage, { type: 'state' }>) { this.settle({ room: message.room }) }
  send(message: RoomCommand) { return this.request(message) }
}

export function useRoom(game: RoomGame) {
  const [state, setState] = useState<RoomState>(() => initialState(game))
  const client = useRef<RoomClient | null>(null)
  useEffect(() => {
    const created = new RoomClient(game, setState)
    client.current = created
    created.start()
    return () => { created.dispose(); if (client.current === created) client.current = null }
  }, [game])
  const api = useMemo(() => ({
    create: (name: string, settings: RoomSettings) => client.current?.create(name, settings),
    join: (code: string, name: string) => client.current?.join(code, name),
    retry: () => client.current?.retry(),
    cancel: () => client.current?.cancel(),
    leave: () => client.current?.leave(),
    send: (message: RoomCommand) => client.current?.send(message) ?? false,
  }), [])
  return { ...state, ...api }
}
