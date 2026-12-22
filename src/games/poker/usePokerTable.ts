import { useEffect, useMemo, useRef, useState } from 'react'
import { Connection } from '../online/connection'
import type { ConnectionState, ConnectionStatus } from '../online/connection'
import { parseServerMessage } from './protocol'
import { readSession, resumableSession, writeSession } from './session'
import type { ActionType, ClientMessage, ReactionId, ServerMessage, TableSettings, TableView } from './protocol'

export type PokerStatus = ConnectionStatus
export type PokerState = ConnectionState & { table: TableView | null }
const REACT_GAP_MS = 2_000
const REACT_PER_MINUTE = 10
const REACT_ECHO_MS = 3_000

const initialState = (): PokerState => ({ status: resumableSession() ? 'connecting' : 'idle', table: null, error: '', notice: '', busy: false })

export class PokerClient extends Connection<PokerState, ClientMessage, ServerMessage> {
  private onReaction: ((seat: number, id: ReactionId) => void) | undefined
  private reacted: number[] = []

  constructor(onChange: (state: PokerState) => void, random: () => number = Math.random, onReaction?: (seat: number, id: ReactionId) => void) {
    super({
      path: '/api/poker', initial: initialState(), parse: parseServerMessage, readSession, resumableSession, writeSession,
      cleared: { table: null }, hasData: state => state.table !== null,
      text: {
        unopened: 'Could not open a connection to the table server.',
        ended: 'That table has ended, so your seat is gone.',
        replaced: 'This seat was opened in another window.',
        gone: 'You are no longer seated at that table.',
        closed: 'The table server closed the connection. Check your connection, then retry.',
        noAnswer: 'The table server did not answer. It may still be starting up. Please retry in a minute.',
      },
    }, onChange, random)
    this.onReaction = onReaction
  }
  create(name: string, options?: TableSettings) { this.begin(options ? { type: 'create', name, options } : { type: 'create', name }) }
  join(code: string, name: string) { this.begin({ type: 'join', code, name }) }
  protected handle(message: Extract<ServerMessage, { type: 'state' | 'reaction' }>) {
    if (message.type === 'state') this.settle({ table: message.table })
    else this.onReaction?.(message.seat, message.id)
  }
  // A rate limit that answers one of our reactions says nothing about any other action in flight.
  protected ignores(code: string) {
    if (code !== 'rateLimited' || !this.welcomed || !this.reacted.some(at => Date.now() - at < REACT_ECHO_MS)) return false
    this.reacted.shift()
    return true
  }
  act(action: ActionType, to?: number) {
    const table = this.state.table
    if (!table) return false
    return this.request(to === undefined ? { type: 'action', handId: table.handId, seq: table.seq, action } : { type: 'action', handId: table.handId, seq: table.seq, action, to })
  }
  command(message: Extract<ClientMessage, { type: 'start' | 'addBot' | 'removeSeat' | 'sitOut' | 'rebuy' | 'timeBank' | 'show' }>) { return this.request(message) }
  // Reactions never block other actions: they are sent without the busy lock, at the server's own pace limits.
  react(id: ReactionId): boolean {
    const ws = this.ws
    const now = Date.now()
    this.reacted = this.reacted.filter(at => now - at < 60_000)
    if (!ws || ws.readyState !== 1 || !this.welcomed || this.reacted.some(at => now - at < REACT_GAP_MS) || this.reacted.length >= REACT_PER_MINUTE) return false
    ws.send(JSON.stringify({ type: 'react', id }))
    this.reacted.push(now)
    return true
  }
}

export function usePokerTable(onReaction?: (seat: number, id: ReactionId) => void) {
  const [state, setState] = useState<PokerState>(initialState)
  const client = useRef<PokerClient | null>(null)
  const reaction = useRef(onReaction)
  useEffect(() => { reaction.current = onReaction })
  useEffect(() => {
    const created = new PokerClient(setState, Math.random, (seat, id) => reaction.current?.(seat, id))
    client.current = created
    created.start()
    return () => { created.dispose(); if (client.current === created) client.current = null }
  }, [])
  const api = useMemo(() => ({
    create: (name: string, options?: TableSettings) => client.current?.create(name, options),
    join: (code: string, name: string) => client.current?.join(code, name),
    retry: () => client.current?.retry(),
    leave: () => client.current?.leave(),
    cancel: () => client.current?.cancel(),
    act: (action: ActionType, to?: number) => client.current?.act(action, to),
    command: (message: Parameters<PokerClient['command']>[0]) => client.current?.command(message),
    react: (id: ReactionId) => client.current?.react(id) ?? false,
  }), [])
  return { ...state, ...api }
}
