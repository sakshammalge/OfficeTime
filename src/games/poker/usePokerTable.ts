import { useEffect, useMemo, useRef, useState } from 'react'
import { CLOSE, parseServerMessage } from './protocol'
import { readSession, resumableSession, writeSession } from './session'
import type { ActionType, ClientMessage, ReactionId, ServerMessage, TableSettings, TableView } from './protocol'

export type PokerStatus = 'idle' | 'connecting' | 'waking' | 'live' | 'reconnecting' | 'failed' | 'replaced'
export type PokerState = { status: PokerStatus; table: TableView | null; error: string; notice: string; busy: boolean }
const PING_MS = 20_000
const SILENT_MS = 45_000
const WAKING_MS = 4_000
const GIVE_UP_MS = 120_000
const BUSY_MS = 4_000
const REACT_GAP_MS = 2_000
const REACT_PER_MINUTE = 10
const REACT_ECHO_MS = 3_000
const PROBLEM: number[] = [CLOSE.POLICY, CLOSE.TOO_BIG, 1003, CLOSE.BAD_MESSAGE]
const LOBBY_CLOSES: number[] = [CLOSE.TABLE_CLOSED, CLOSE.REMOVED, CLOSE.LEFT]

const socketUrl = () => `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}/api/poker`
const initialState = (): PokerState => ({ status: resumableSession() ? 'connecting' : 'idle', table: null, error: '', notice: '', busy: false })

type Timers = { ping?: ReturnType<typeof setInterval>; watch?: ReturnType<typeof setInterval>; retry?: ReturnType<typeof setTimeout>; wake?: ReturnType<typeof setTimeout>; busy?: ReturnType<typeof setTimeout> }

// One connection at a time. Events from a socket that is no longer current are ignored.
export class PokerClient {
  state: PokerState = initialState()
  private ws: WebSocket | null = null
  private hello: ClientMessage | null = null
  private welcomed = false
  private attempt = 0
  private since = 0
  private last = 0
  private reason = ''
  private disposed = false
  private timers: Timers = {}
  private onChange: (state: PokerState) => void
  private random: () => number
  private onReaction: ((seat: number, id: ReactionId) => void) | undefined
  private reacted: number[] = []

  constructor(onChange: (state: PokerState) => void, random: () => number = Math.random, onReaction?: (seat: number, id: ReactionId) => void) {
    this.onChange = onChange
    this.random = random
    this.onReaction = onReaction
    window.addEventListener('online', this.nudge)
    document.addEventListener('visibilitychange', this.onVisible)
  }
  private set(patch: Partial<PokerState>) {
    if (this.disposed) return
    this.state = { ...this.state, ...patch }
    this.onChange(this.state)
  }
  start() {
    if (resumableSession()) this.connect()
    else this.set({ status: 'idle' })
  }
  create(name: string, options?: TableSettings) { this.begin(options ? { type: 'create', name, options } : { type: 'create', name }) }
  join(code: string, name: string) { this.begin({ type: 'join', code, name }) }
  private begin(hello: ClientMessage) {
    this.hello = hello
    this.set({ error: '', notice: '' })
    this.connect()
  }
  // Gives up the attempt in progress but keeps any saved seat.
  cancel() {
    this.hello = null
    this.detach()
    this.set({ status: 'idle', busy: false, error: '', notice: '' })
  }
  // A manual retry, or taking the seat back from another window.
  retry() {
    this.set({ error: '', notice: '' })
    this.connect()
  }
  private connect() {
    this.since = Date.now()
    this.attempt = 0
    this.open()
  }
  private clearTimers() {
    clearInterval(this.timers.ping)
    clearInterval(this.timers.watch)
    clearTimeout(this.timers.retry)
    clearTimeout(this.timers.wake)
    this.timers.ping = this.timers.watch = this.timers.retry = this.timers.wake = undefined
  }
  private detach() {
    this.clearTimers()
    const ws = this.ws
    this.ws = null
    this.welcomed = false
    if (ws) {
      ws.onopen = ws.onmessage = ws.onclose = ws.onerror = null
      try { ws.close() } catch { /* already closed */ }
    }
  }
  private open() {
    this.detach()
    if (this.disposed) return
    let ws: WebSocket
    try { ws = new WebSocket(socketUrl()) } catch { this.set({ status: 'failed', error: 'Could not open a connection to the table server.' }); return }
    this.ws = ws
    this.last = Date.now()
    this.set({ status: this.state.table ? 'reconnecting' : 'connecting', busy: false })
    this.timers.wake = setTimeout(() => { if (this.ws === ws && !this.welcomed && !this.state.table) this.set({ status: 'waking' }) }, WAKING_MS)
    ws.onopen = () => {
      if (ws !== this.ws) return
      this.last = Date.now()
      const session = readSession()
      const hello = this.hello ?? (session ? { type: 'resume' as const, code: session.code, token: session.token } : null)
      if (!hello) { this.detach(); this.set({ status: 'idle' }); return }
      ws.send(JSON.stringify(hello))
      this.timers.ping = setInterval(() => { if (ws === this.ws && ws.readyState === 1) ws.send('{"type":"ping"}') }, PING_MS)
      this.timers.watch = setInterval(() => { if (ws === this.ws && Date.now() - this.last > SILENT_MS) this.lost(ws, 1006) }, 5_000)
    }
    ws.onmessage = event => {
      if (ws !== this.ws) return
      this.last = Date.now()
      let value: unknown
      try { value = JSON.parse(String(event.data)) } catch { return }
      const parsed = parseServerMessage(value)
      if (parsed.ok) this.receive(parsed.value)
    }
    ws.onclose = event => { if (ws === this.ws) this.lost(ws, event.code) }
    ws.onerror = () => { /* the close event that follows decides what happens */ }
  }
  private receive(message: ServerMessage) {
    switch (message.type) {
      case 'welcome':
        writeSession({ code: message.code, token: message.token })
        this.hello = null
        this.welcomed = true
        this.attempt = 0
        clearTimeout(this.timers.wake)
        this.set({ status: 'live' })
        return
      case 'state':
        clearTimeout(this.timers.busy)
        this.set({ table: message.table, busy: false, error: '', status: 'live' })
        return
      case 'error': {
        // A rate limit that answers one of our reactions says nothing about any other action in flight.
        if (message.code === 'rateLimited' && this.welcomed && this.reacted.some(at => Date.now() - at < REACT_ECHO_MS)) { this.reacted.shift(); return }
        clearTimeout(this.timers.busy)
        if (!this.welcomed) {
          const resuming = this.hello === null
          if (message.code === 'serverBusy' && resuming) return
          if (resuming && (message.code === 'notFound' || message.code === 'badToken')) { writeSession(null); this.detach(); this.set({ status: 'idle', table: null, busy: false, notice: 'That table has ended, so your seat is gone.' }); return }
          this.detach()
          if (resuming) this.set({ status: 'failed', busy: false, error: message.message })
          else { this.hello = null; this.set({ status: 'idle', table: null, busy: false, error: message.message }) }
          return
        }
        this.set({ busy: false, error: message.message })
        return
      }
      case 'closed': this.reason = message.reason; return
      case 'pong': return
      case 'reaction': this.onReaction?.(message.seat, message.id); return
    }
  }
  private lost(ws: WebSocket, code: number) {
    if (ws !== this.ws) return
    const reason = this.reason
    this.reason = ''
    const hadWelcome = this.welcomed
    this.detach()
    clearTimeout(this.timers.busy)
    if (code === CLOSE.REPLACED) { this.set({ status: 'replaced', busy: false, notice: reason || 'This seat was opened in another window.' }); return }
    if (LOBBY_CLOSES.includes(code)) {
      writeSession(null)
      this.hello = null
      this.set({ status: 'idle', table: null, busy: false, notice: reason || 'You are no longer seated at that table.' })
      return
    }
    if (PROBLEM.includes(code)) { this.set({ status: 'failed', busy: false, error: reason || 'The table server closed the connection. Check your connection, then retry.' }); return }
    if (code === CLOSE.UNAUTHENTICATED) { this.connect(); return }
    if (!readSession() && !this.hello) { this.set({ status: 'idle', busy: false }); return }
    if (!this.state.table && !hadWelcome && Date.now() - this.since > GIVE_UP_MS) {
      this.hello = null
      this.set({ status: 'failed', busy: false, error: 'The table server did not answer. It may still be starting up. Please retry in a minute.' })
      return
    }
    // 1006 (abnormal), 1001 (restarting), 4007 (too slow) and anything unexpected.
    const delay = Math.min(15_000, 1_000 * 2 ** this.attempt) * (0.75 + this.random() * 0.5)
    this.attempt++
    this.set({ status: this.state.table ? 'reconnecting' : Date.now() - this.since > WAKING_MS ? 'waking' : 'connecting', busy: false })
    this.timers.retry = setTimeout(() => this.open(), delay)
  }
  private nudge = () => {
    if (this.disposed) return
    const status = this.state.status
    if (this.timers.retry !== undefined && (status === 'reconnecting' || status === 'connecting' || status === 'waking')) { this.attempt = 0; this.open(); return }
    if (this.ws && Date.now() - this.last > SILENT_MS) this.lost(this.ws, 1006)
  }
  private onVisible = () => { if (!document.hidden) this.nudge() }
  private send(message: ClientMessage) {
    const ws = this.ws
    if (!ws || ws.readyState !== 1 || !this.welcomed || this.state.busy) return false
    ws.send(JSON.stringify(message))
    this.set({ busy: true, error: '' })
    this.timers.busy = setTimeout(() => this.set({ busy: false }), BUSY_MS)
    return true
  }
  act(action: ActionType, to?: number) {
    const table = this.state.table
    if (!table) return false
    return this.send(to === undefined ? { type: 'action', handId: table.handId, seq: table.seq, action } : { type: 'action', handId: table.handId, seq: table.seq, action, to })
  }
  command(message: Extract<ClientMessage, { type: 'start' | 'addBot' | 'removeSeat' | 'sitOut' | 'rebuy' | 'timeBank' | 'show' }>) { return this.send(message) }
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
  leave() {
    const ws = this.ws
    if (ws && ws.readyState === 1 && this.welcomed) { try { ws.send('{"type":"leave"}') } catch { /* closing anyway */ } }
    writeSession(null)
    this.hello = null
    this.detach()
    this.set({ status: 'idle', table: null, busy: false, error: '', notice: '' })
  }
  dispose() {
    this.disposed = true
    window.removeEventListener('online', this.nudge)
    document.removeEventListener('visibilitychange', this.onVisible)
    clearTimeout(this.timers.busy)
    this.detach()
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
