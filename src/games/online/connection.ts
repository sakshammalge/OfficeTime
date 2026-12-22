import { CLOSE } from '../poker/protocol'
import type { Parsed } from '../poker/protocol'

// One reconnecting WebSocket seat, shared by poker and the online rooms.
export type ConnectionStatus = 'idle' | 'connecting' | 'waking' | 'live' | 'reconnecting' | 'failed' | 'replaced'
export type ConnectionState = { status: ConnectionStatus; error: string; notice: string; busy: boolean }
export type Seat = { code: string; token: string }
type CommonMessage =
  | { type: 'welcome'; code: string; token: string; seat: number }
  | { type: 'error'; code: string; message: string }
  | { type: 'closed'; reason: string }
  | { type: 'pong' }
type Config<State, Message> = {
  path: string
  initial: State
  parse: (value: unknown) => Parsed<Message>
  readSession: () => Seat | null
  resumableSession: () => Seat | null
  writeSession: (session: Seat | null) => void
  // What to drop from the state when the seat is gone, and whether there is anything on screen to keep while reconnecting.
  cleared: Partial<State>
  hasData: (state: State) => boolean
  text: { unopened: string; ended: string; replaced: string; gone: string; closed: string; noAnswer: string }
}

const PING_MS = 20_000
const SILENT_MS = 45_000
const WAKING_MS = 4_000
const GIVE_UP_MS = 120_000
const BUSY_MS = 4_000
const PROBLEM: number[] = [CLOSE.POLICY, CLOSE.TOO_BIG, 1003, CLOSE.BAD_MESSAGE]
const LOBBY_CLOSES: number[] = [CLOSE.TABLE_CLOSED, CLOSE.REMOVED, CLOSE.LEFT]

type Timers = { ping?: ReturnType<typeof setInterval>; watch?: ReturnType<typeof setInterval>; retry?: ReturnType<typeof setTimeout>; wake?: ReturnType<typeof setTimeout>; busy?: ReturnType<typeof setTimeout> }

// One connection at a time. Events from a socket that is no longer current are ignored.
export abstract class Connection<State extends ConnectionState, Hello, Message extends { type: string }> {
  state: State
  protected ws: WebSocket | null = null
  protected welcomed = false
  private hello: Hello | null = null
  private attempt = 0
  private since = 0
  private last = 0
  private reason = ''
  private disposed = false
  private timers: Timers = {}
  private onChange: (state: State) => void
  private random: () => number
  private config: Config<State, Message>

  constructor(config: Config<State, Message>, onChange: (state: State) => void, random: () => number) {
    this.config = config
    this.state = config.initial
    this.onChange = onChange
    this.random = random
    window.addEventListener('online', this.nudge)
    document.addEventListener('visibilitychange', this.onVisible)
  }
  // Messages other than welcome, error, closed and pong.
  protected abstract handle(message: Exclude<Message, CommonMessage>): void
  // Lets a subclass swallow an error that does not concern the action in flight.
  protected ignores(_code: string): boolean { return false }
  protected set(patch: Partial<State>) {
    if (this.disposed) return
    this.state = { ...this.state, ...patch }
    this.onChange(this.state)
  }
  private patch(patch: Partial<ConnectionState>) { this.set(patch as Partial<State>) }
  start() {
    if (this.config.resumableSession()) this.connect()
    else this.patch({ status: 'idle' })
  }
  protected begin(hello: Hello) {
    this.hello = hello
    this.patch({ error: '', notice: '' })
    this.connect()
  }
  // Gives up the attempt in progress but keeps any saved seat.
  cancel() {
    this.hello = null
    this.detach()
    this.patch({ status: 'idle', busy: false, error: '', notice: '' })
  }
  // A manual retry, or taking the seat back from another window.
  retry() {
    this.patch({ error: '', notice: '' })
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
    try { ws = new WebSocket(`${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}${this.config.path}`) }
    catch { this.patch({ status: 'failed', error: this.config.text.unopened }); return }
    this.ws = ws
    this.last = Date.now()
    this.patch({ status: this.config.hasData(this.state) ? 'reconnecting' : 'connecting', busy: false })
    this.timers.wake = setTimeout(() => { if (this.ws === ws && !this.welcomed && !this.config.hasData(this.state)) this.patch({ status: 'waking' }) }, WAKING_MS)
    ws.onopen = () => {
      if (ws !== this.ws) return
      this.last = Date.now()
      const session = this.config.readSession()
      const hello = this.hello ?? (session ? { type: 'resume' as const, code: session.code, token: session.token } : null)
      if (!hello) { this.detach(); this.patch({ status: 'idle' }); return }
      ws.send(JSON.stringify(hello))
      this.timers.ping = setInterval(() => { if (ws === this.ws && ws.readyState === 1) ws.send('{"type":"ping"}') }, PING_MS)
      this.timers.watch = setInterval(() => { if (ws === this.ws && Date.now() - this.last > SILENT_MS) this.lost(ws, 1006) }, 5_000)
    }
    ws.onmessage = event => {
      if (ws !== this.ws) return
      this.last = Date.now()
      let value: unknown
      try { value = JSON.parse(String(event.data)) } catch { return }
      const parsed = this.config.parse(value)
      if (parsed.ok) this.receive(parsed.value)
    }
    ws.onclose = event => { if (ws === this.ws) this.lost(ws, event.code) }
    ws.onerror = () => { /* the close event that follows decides what happens */ }
  }
  private receive(value: Message) {
    const message = value as unknown as CommonMessage
    switch (message.type) {
      case 'welcome':
        this.config.writeSession({ code: message.code, token: message.token })
        this.hello = null
        this.welcomed = true
        this.attempt = 0
        clearTimeout(this.timers.wake)
        this.patch({ status: 'live' })
        return
      case 'error': {
        if (this.ignores(message.code)) return
        clearTimeout(this.timers.busy)
        if (!this.welcomed) {
          const resuming = this.hello === null
          if (message.code === 'serverBusy' && resuming) return
          if (resuming && (message.code === 'notFound' || message.code === 'badToken')) {
            this.config.writeSession(null)
            this.detach()
            this.set({ ...this.config.cleared, status: 'idle', busy: false, notice: this.config.text.ended })
            return
          }
          this.detach()
          if (resuming) this.patch({ status: 'failed', busy: false, error: message.message })
          else { this.hello = null; this.set({ ...this.config.cleared, status: 'idle', busy: false, error: message.message }) }
          return
        }
        this.patch({ busy: false, error: message.message })
        return
      }
      case 'closed': this.reason = message.reason; return
      case 'pong': return
      default: this.handle(value as Exclude<Message, CommonMessage>)
    }
  }
  // A fresh view from the server: whatever was in flight has been answered.
  protected settle(patch: Partial<State>) {
    clearTimeout(this.timers.busy)
    this.set({ ...patch, busy: false, error: '', status: 'live' })
  }
  private lost(ws: WebSocket, code: number) {
    if (ws !== this.ws) return
    const reason = this.reason
    this.reason = ''
    const hadWelcome = this.welcomed
    this.detach()
    clearTimeout(this.timers.busy)
    if (code === CLOSE.REPLACED) { this.patch({ status: 'replaced', busy: false, notice: reason || this.config.text.replaced }); return }
    if (LOBBY_CLOSES.includes(code)) {
      this.config.writeSession(null)
      this.hello = null
      this.set({ ...this.config.cleared, status: 'idle', busy: false, notice: reason || this.config.text.gone })
      return
    }
    if (PROBLEM.includes(code)) { this.patch({ status: 'failed', busy: false, error: reason || this.config.text.closed }); return }
    if (code === CLOSE.UNAUTHENTICATED) { this.connect(); return }
    if (!this.config.readSession() && !this.hello) { this.patch({ status: 'idle', busy: false }); return }
    const hasData = this.config.hasData(this.state)
    if (!hasData && !hadWelcome && Date.now() - this.since > GIVE_UP_MS) {
      this.hello = null
      this.patch({ status: 'failed', busy: false, error: this.config.text.noAnswer })
      return
    }
    // 1006 (abnormal), 1001 (restarting), 4007 (too slow) and anything unexpected.
    const delay = Math.min(15_000, 1_000 * 2 ** this.attempt) * (0.75 + this.random() * 0.5)
    this.attempt++
    this.patch({ status: hasData ? 'reconnecting' : Date.now() - this.since > WAKING_MS ? 'waking' : 'connecting', busy: false })
    this.timers.retry = setTimeout(() => this.open(), delay)
  }
  private nudge = () => {
    if (this.disposed) return
    const status = this.state.status
    if (this.timers.retry !== undefined && (status === 'reconnecting' || status === 'connecting' || status === 'waking')) { this.attempt = 0; this.open(); return }
    if (this.ws && Date.now() - this.last > SILENT_MS) this.lost(this.ws, 1006)
  }
  private onVisible = () => { if (!document.hidden) this.nudge() }
  // One action at a time: the lock is released by the next view or error, or after a few seconds.
  protected request(message: object) {
    const ws = this.ws
    if (!ws || ws.readyState !== 1 || !this.welcomed || this.state.busy) return false
    ws.send(JSON.stringify(message))
    this.patch({ busy: true, error: '' })
    this.timers.busy = setTimeout(() => this.patch({ busy: false }), BUSY_MS)
    return true
  }
  leave() {
    const ws = this.ws
    if (ws && ws.readyState === 1 && this.welcomed) { try { ws.send('{"type":"leave"}') } catch { /* closing anyway */ } }
    this.config.writeSession(null)
    this.hello = null
    this.detach()
    this.set({ ...this.config.cleared, status: 'idle', busy: false, error: '', notice: '' })
  }
  dispose() {
    this.disposed = true
    window.removeEventListener('online', this.nudge)
    document.removeEventListener('visibilitychange', this.onVisible)
    clearTimeout(this.timers.busy)
    this.detach()
  }
}
