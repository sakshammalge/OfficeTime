import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { request as httpRequest } from 'node:http'
import { afterEach, describe, expect, it } from 'vitest'
import WebSocket from 'ws'
import { createAppServer } from '../index.ts'
import type { AppOptions } from '../index.ts'
import { describeStartingHand, evaluateHand } from './cards.ts'
import { CLOSE } from '../../src/games/poker/protocol.ts'
import type { ClientMessage, ServerMessage, TableView } from '../../src/games/poker/protocol.ts'

const fast = { nextHandMs: 40, botDelayMs: [5, 20] as [number, number], runoutExtraMs: 10, resumeDelayMs: 40, turnMs: 5000 }
let app: ReturnType<typeof createAppServer> | undefined
let port = 0
let dist = ''
const clients: Client[] = []
// `${handId}:${seat}` for every player who chose to show their cards
const shown = new Set<string>()

async function boot(poker: Exclude<AppOptions['poker'], false | undefined> = {}) {
  dist = await mkdtemp(join(tmpdir(), 'poker-'))
  await writeFile(join(dist, 'index.html'), '<!doctype html>')
  const managerOptions = { ...poker.managerOptions, tuning: { ...fast, ...poker.managerOptions?.tuning } }
  app = createAppServer({ distDir: dist, apiKey: 'k', poker: { ...poker, managerOptions } })
  await new Promise<void>(done => app!.server.listen(0, '127.0.0.1', done))
  port = (app.server.address() as { port: number }).port
}
afterEach(async () => {
  shown.clear()
  for (const client of clients.splice(0)) client.ws.terminate()
  await app?.close()
  app = undefined
  if (dist) await rm(dist, { recursive: true, force: true })
  dist = ''
})

const until = async (condition: () => boolean, ms = 5000, what = 'condition') => {
  const stop = Date.now() + ms
  while (!condition()) {
    if (Date.now() > stop) throw new Error(`Timed out waiting for ${what}`)
    await new Promise(resolve => setTimeout(resolve, 4))
  }
}

class Client {
  ws: WebSocket
  frames: string[] = []
  messages: ServerMessage[] = []
  closed: { code: number; reason: string } | null = null
  view: TableView | null = null
  token = ''
  seat = -1
  code = ''
  policy: ((view: TableView, client: Client) => void) | null = null
  constructor(ws: WebSocket) {
    this.ws = ws
    ws.on('message', (data, isBinary) => {
      const text = (data as Buffer).toString('utf8')
      this.frames.push(text)
      if (isBinary) return
      const message = JSON.parse(text) as ServerMessage
      this.messages.push(message)
      if (message.type === 'welcome') { this.token = message.token; this.seat = message.seat; this.code = message.code }
      if (message.type === 'state') { this.view = message.table; this.policy?.(message.table, this) }
    })
    ws.on('close', (code, reason) => { this.closed = { code, reason: reason.toString() } })
    ws.on('error', () => {})
  }
  static open(options: { origin?: string | null; path?: string } = {}) {
    return new Promise<Client>((resolve, reject) => {
      const origin = options.origin === undefined ? `http://127.0.0.1:${port}` : options.origin
      const ws = new WebSocket(`ws://127.0.0.1:${port}${options.path ?? '/api/poker'}`, { ...(origin ? { origin } : {}) })
      const client = new Client(ws)
      clients.push(client)
      ws.once('open', () => resolve(client))
      ws.once('unexpected-response', (_req, res) => reject(Object.assign(new Error(`HTTP ${res.statusCode}`), { status: res.statusCode })))
      ws.once('error', reject)
    })
  }
  send(message: ClientMessage | Record<string, unknown> | string | Buffer) {
    this.ws.send(typeof message === 'string' || Buffer.isBuffer(message) ? message : JSON.stringify(message))
  }
  errors() { return this.messages.flatMap(m => (m.type === 'error' ? [m.code] : [])) }
  async waitState(condition: (view: TableView) => boolean, ms = 5000) { await until(() => !!this.view && condition(this.view), ms, 'state') }
  async waitClosed(ms = 3000) { await until(() => this.closed !== null, ms, 'close'); return this.closed! }
  async expectError(code: string, ms = 3000) { const seen = this.errors().length; await until(() => this.errors().length > seen && this.errors().at(-1) === code, ms, `error ${code}`) }
  /** Plays for this client: checks or calls, with the occasional fold or raise; rebuys when broke. */
  autoplay(random: () => number = Math.random) {
    let rebuying = false
    let lastShow = -1
    this.policy = (view, client) => {
      if (view.phase === 'complete' && view.canShow && lastShow !== view.handId && random() < 0.4) {
        lastShow = view.handId
        shown.add(`${view.handId}:${view.you}`)
        client.send({ type: 'show', handId: view.handId })
      }
      if (!view.canRebuy) rebuying = false
      else if (!rebuying) { rebuying = true; client.send({ type: 'rebuy' }) }
      if (view.turn !== view.you || !view.legal) return
      const roll = random()
      const action = view.legal.canCheck ? (roll < 0.15 && view.legal.canRaise ? 'raise' : 'check')
        : roll < 0.12 ? 'fold' : roll < 0.22 && view.legal.canRaise ? 'raise' : 'call'
      const to = action === 'raise' ? Math.min(view.legal.maxRaiseTo, view.legal.minRaiseTo + Math.floor(random() * 120)) : undefined
      client.send(action === 'raise' ? { type: 'action', handId: view.handId, seq: view.seq, action, to } : { type: 'action', handId: view.handId, seq: view.seq, action })
    }
    return this
  }
}
async function seated(name: string, join?: string) {
  const client = await Client.open()
  client.send(join ? { type: 'join', code: join, name } : { type: 'create', name })
  await client.waitState(() => true)
  return client
}
const cardPattern = /"([2-9TJQKA][cdhs])"/g
function assertPrivate(client: Client, others: Client[]) {
  for (const frame of client.frames) {
    const message = JSON.parse(frame) as ServerMessage
    if (message.type !== 'welcome') expect(frame).not.toContain(client.token)
    for (const other of others) if (other.token) expect(frame).not.toContain(other.token)
    if (message.type !== 'welcome') expect(frame).not.toMatch(/"deck"|"tokenHash"|"token"/)
    if (message.type !== 'state') continue
    const view = message.table
    const visible = new Set<string>([...view.board, ...view.yourCards, ...(view.result?.board ?? [])])
    for (const seat of view.seats) {
      if (seat?.cards) {
        expect((view.phase === 'complete' && view.result?.showdown) || shown.has(`${view.handId}:${seat.seat}`), 'cards shown without a showdown or a show').toBe(true)
        seat.cards.forEach(card => visible.add(card))
      }
    }
    for (const shown of view.result?.revealed ?? []) shown.cards.forEach(card => visible.add(card))
    if (view.yourHand !== null) {
      expect(view.yourCards).toHaveLength(2)
      expect(view.yourHand).toBe(view.board.length >= 3 ? evaluateHand([...view.yourCards, ...view.board]).description : describeStartingHand(view.yourCards))
    }
    if (view.you !== null && view.seats[view.you]?.folded) expect(view.yourHand).toBeNull()
    // any hand description in a frame is the viewer's own, or one the table has seen at a showdown
    const allowedWords = new Set<string>([view.yourHand ?? ''])
    for (const pot of view.result?.pots ?? []) for (const winner of pot.winners) if (winner.hand) allowedWords.add(winner.hand)
    for (const shownHand of view.result?.revealed ?? []) allowedWords.add(shownHand.hand)
    const words = [...frame.matchAll(/"((?:High card|Pair of|Two pair|Three of a kind|Straight|Flush|Full house|Four of a kind|Royal flush)[^"]*)"/g)].map(match => match[1])
    expect(words.filter(word => !allowedWords.has(word))).toEqual([])
    const leaked = [...frame.matchAll(cardPattern)].map(match => match[1]).filter(card => !visible.has(card))
    expect(leaked).toEqual([])
  }
}

describe('a full game over real sockets', () => {
  it('plays 20+ hands with 3 humans and 2 bots, a late joiner, conserving chips and leaking nothing', async () => {
    await boot({ messagesPerSecond: 400, burst: 200 }) // the test clients answer at machine speed
    const rnd = (() => { let s = 99; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296 } })()
    const host = await seated('Host')
    const b = await seated('Bea', host.code)
    const c = await seated('Cy', host.code)
    host.send({ type: 'addBot' })
    host.send({ type: 'addBot' })
    await host.waitState(v => v.seats.filter(s => s?.isBot).length === 2)
    for (const player of [host, b, c]) player.autoplay(rnd)
    // Chip conservation within each hand, tracked from the host's view: the seats dealt in keep their total.
    const hands = new Map<number, { dealt: number[]; total: number; done: boolean }>()
    let checks = 0
    host.ws.on('message', () => {
      const v = host.view!
      if (v.handId === 0 || v.phase === 'waiting') return
      const known = hands.get(v.handId)
      const total = (seats: number[]) => seats.reduce((sum, i) => sum + (v.seats[i]?.stack ?? 0), 0) + v.potTotal
      if (!known) {
        const dealt = v.seats.flatMap(s => (s?.inHand ? [s.seat] : []))
        hands.set(v.handId, { dealt, total: total(dealt), done: false })
      } else if (!known.done) {
        expect(total(known.dealt)).toBe(known.total)
        checks++
        if (v.phase === 'complete') known.done = true
      }
    })
    host.send({ type: 'start' })
    await host.waitState(v => v.handId >= 6)
    const late = await seated('Late', host.code)
    late.autoplay(rnd)
    expect(late.view!.yourCards.length === 0 || late.view!.handId > 0).toBe(true)
    await host.waitState(v => v.handId >= 24 && v.phase === 'complete', 15_000)
    expect(hands.size).toBeGreaterThanOrEqual(20)
    expect(checks).toBeGreaterThan(60)
    expect([...hands.values()].filter(h => h.done).length).toBeGreaterThanOrEqual(20)
    expect(late.view!.seats.filter(Boolean)).toHaveLength(6)
    const all = [host, b, c, late]
    for (const client of all) {
      assertPrivate(client, all.filter(other => other !== client))
      expect(client.messages.filter(m => m.type === 'welcome')).toHaveLength(1)
    }
    // the engine's own books agree: nobody holds a negative or fractional stack
    const truth = app!.poker!.manager.debugState(host.code)!
    expect(truth.seats.every(s => !s || (Number.isInteger(s.stack) && s.stack >= 0))).toBe(true)
  }, 60_000)
})

describe('connections', () => {
  it('resumes a refreshed player mid-turn and replaces a second connection', async () => {
    await boot()
    const host = await seated('Host')
    const guest = await seated('Guest', host.code)
    host.send({ type: 'start' })
    await host.waitState(v => v.phase === 'preflop')
    const onTurn = (host.view!.turn === host.seat ? host : guest)
    const token = onTurn.token
    onTurn.ws.terminate()
    const reborn = await Client.open()
    reborn.send({ type: 'resume', code: host.code, token })
    await reborn.waitState(() => true)
    expect(reborn.seat).toBe(onTurn.seat)
    expect(reborn.view).toMatchObject({ you: onTurn.seat, turn: onTurn.seat })
    expect(reborn.view!.legal).not.toBeNull()
    expect(reborn.view!.turnMsLeft).toBeGreaterThan(0)
    const again = await Client.open()
    again.send({ type: 'resume', code: host.code, token })
    await again.waitState(() => true)
    expect((await reborn.waitClosed()).code).toBe(CLOSE.REPLACED)
    expect(reborn.messages.some(m => m.type === 'closed')).toBe(true)
    const v = again.view!
    again.send({ type: 'action', handId: v.handId, seq: v.seq, action: v.legal!.canCheck ? 'check' : 'call' })
    await again.waitState(s => s.seq !== v.seq)
    expect(again.closed).toBeNull()
  })

  it('sits an idle player out after two timeouts in a row and then waits for players', async () => {
    await boot({ managerOptions: { tuning: { turnMs: 100 } } })
    const host = await seated('Host')
    const guest = await seated('Guest', host.code)
    host.send({ type: 'start' })
    await host.waitState(v => v.seats.some(s => s?.sittingOut), 6000)
    expect(guest.view!.seats.filter(s => s?.sittingOut)).toHaveLength(1)
    const hand = host.view!.handId
    await new Promise(resolve => setTimeout(resolve, 400))
    expect(host.view!.handId).toBe(hand)
  })

  it('moves the host when the host leaves, and closes the leaver politely', async () => {
    await boot()
    const host = await seated('Host')
    const guest = await seated('Guest', host.code)
    host.send({ type: 'leave' })
    expect((await host.waitClosed()).code).toBe(CLOSE.LEFT)
    await guest.waitState(v => v.isHost)
    expect(guest.view!.seats.filter(Boolean)).toHaveLength(1)
  })

  it('refuses a ninth player with a typed error', async () => {
    await boot()
    const host = await seated('Host')
    for (let i = 0; i < 7; i++) await seated(`P${i}`, host.code)
    const extra = await Client.open()
    extra.send({ type: 'join', code: host.code, name: 'Ninth' })
    await extra.expectError('tableFull')
  })

  it('answers app-level pings, ignores nothing silently and requires a table first', async () => {
    await boot()
    const client = await Client.open()
    client.send({ type: 'ping' })
    await until(() => client.messages.some(m => m.type === 'pong'))
    client.send({ type: 'start' })
    await client.expectError('notSeated')
    client.send({ type: 'create', name: 'Ann' })
    await client.waitState(() => true)
    client.send({ type: 'create', name: 'Ann' })
    await client.expectError('alreadySeated')
  })

  it('rejects a stale action', async () => {
    await boot()
    const host = await seated('Host')
    const guest = await seated('Guest', host.code)
    host.send({ type: 'start' })
    await host.waitState(v => v.phase === 'preflop')
    const v = host.view!
    const actor = v.turn === host.seat ? host : guest
    actor.send({ type: 'action', handId: v.handId, seq: v.seq + 7, action: 'call' })
    await actor.expectError('stale')
  })

  it('tells players the server is going away and shuts down promptly', async () => {
    await boot()
    const host = await seated('Host')
    const guest = await seated('Guest', host.code)
    const idle = await Client.open()
    const began = Date.now()
    await app!.close()
    expect(Date.now() - began).toBeLessThan(2500)
    for (const client of [host, guest]) {
      expect((await client.waitClosed()).code).toBe(CLOSE.GOING_AWAY)
      expect(client.messages.at(-1)).toEqual({ type: 'closed', reason: 'The server is restarting.' })
    }
    expect((await idle.waitClosed()).code).toBe(CLOSE.GOING_AWAY)
    expect(app!.poker!.connections()).toBe(0)
    app = undefined
  })
})

describe('hostile clients', () => {
  it('refuses wrong, missing and cross-site origins and other methods', async () => {
    await boot()
    await expect(Client.open({ origin: 'http://evil.example' })).rejects.toMatchObject({ status: 403 })
    await expect(Client.open({ origin: null })).rejects.toMatchObject({ status: 403 })
    await expect(Client.open({ origin: `http://localhost:${port + 1}` })).rejects.toMatchObject({ status: 403 })
    const status = await new Promise<number>((resolve, reject) => {
      const req = httpRequest({ host: '127.0.0.1', port, path: '/api/poker', method: 'POST', headers: { Origin: `http://127.0.0.1:${port}`, Connection: 'Upgrade', Upgrade: 'websocket' } })
      req.on('response', res => resolve(res.statusCode ?? 0))
      req.on('error', reject)
      req.end()
    }).catch(() => 0)
    expect([404, 405, 0]).toContain(status)
    await expect(Client.open({ path: '/api/other' })).rejects.toThrow()
  })

  it('closes on oversized, binary, malformed and flooding messages', async () => {
    await boot()
    const big = await Client.open()
    big.send('x'.repeat(5000))
    expect((await big.waitClosed()).code).toBe(1009)
    const binary = await Client.open()
    binary.send(Buffer.from([1, 2, 3]))
    expect((await binary.waitClosed()).code).toBe(1003)
    const junk = await Client.open()
    for (const text of ['{bad', '[]', '"x"', '{"type":"nope"}', '{"type":"create"}', '{"type":"ping","x":1}']) junk.send(text)
    expect((await junk.waitClosed()).code).toBe(CLOSE.BAD_MESSAGE)
    expect(junk.errors().every(code => code === 'badMessage')).toBe(true)
    const flood = await Client.open()
    for (let i = 0; i < 80; i++) flood.send({ type: 'ping' })
    expect((await flood.waitClosed()).code).toBe(CLOSE.POLICY)
  })

  it('drops connections that never join a table', async () => {
    await boot({ authTimeoutMs: 120 })
    const idle = await Client.open()
    expect((await idle.waitClosed()).code).toBe(CLOSE.UNAUTHENTICATED)
  })

  it('throttles code guessing and does not reveal whether the code or the token was wrong', async () => {
    await boot()
    const host = await seated('Host')
    const probe = async (message: ClientMessage) => {
      const client = await Client.open()
      client.send(message)
      await until(() => client.errors().length > 0 || client.messages.some(m => m.type === 'welcome'))
      return client.messages.find(m => m.type === 'error') as Extract<ServerMessage, { type: 'error' }> | undefined
    }
    const unknown = await probe({ type: 'resume', code: 'ZZZZZZ', token: host.token })
    const wrong = await probe({ type: 'resume', code: host.code, token: 'x'.repeat(30) })
    expect(unknown).toEqual(wrong)
    for (let i = 0; i < 10; i++) await probe({ type: 'join', code: `ABCD${"ABCDEFGHJK"[i]}2`, name: 'Eve' })
    expect((await probe({ type: 'join', code: 'ABCDE2', name: 'Eve' }))?.code).toBe('rateLimited')
    expect((await probe({ type: 'join', code: host.code, name: 'Eve' }))?.code).toBe('rateLimited')
  })

  it('limits connections per address', async () => {
    await boot({ maxConnectionsPerIp: 3 })
    await Client.open()
    await Client.open()
    await Client.open()
    await expect(Client.open()).rejects.toMatchObject({ status: 429 })
  })

  it('terminates a client that stops answering server pings', async () => {
    await boot({ pingIntervalMs: 60 })
    const client = await Client.open()
    client.ws.pong = () => {}
    ;(client.ws as unknown as { _receiver: { removeAllListeners(name: string): void } })._receiver.removeAllListeners('ping')
    await until(() => client.closed !== null, 2000, 'termination')
    expect(app!.poker!.connections()).toBe(0)
  })
})

describe('poker extras over real sockets', () => {
  it('applies table options, reactions, time bank and show without upsetting the connection', async () => {
    await boot({ managerOptions: { tuning: { nextHandMs: 60_000 } } })
    const host = await Client.open()
    host.send({ type: 'create', name: 'Host', options: { turnSeconds: 15, stack: 1000 } })
    await host.waitState(() => true)
    expect(host.view).toMatchObject({ startingStack: 1000, turnMs: null })
    const guest = await seated('Guest', host.code)
    host.send({ type: 'start' })
    await host.waitState(v => v.phase === 'preflop')
    expect(host.view).toMatchObject({ turnMs: 15_000 })
    const actor = host.view!.turn === host.seat ? host : guest
    const other = actor === host ? guest : host
    const v = host.view!
    actor.send({ type: 'timeBank', handId: v.handId, seq: v.seq })
    await actor.waitState(s => s.turnMs === 45_000)
    expect(actor.view).toMatchObject({ timeBanks: 1, seq: v.seq })
    for (let i = 0; i < 3; i++) { actor.send({ type: 'react', id: 'thinking' }); await new Promise(resolve => setTimeout(resolve, 5)) }
    await until(() => other.messages.some(m => m.type === 'reaction'))
    expect(actor.errors().filter(code => code === 'rateLimited').length).toBe(2)
    expect(actor.closed).toBeNull()
    // fold: nobody sees the loser's cards until the loser chooses to show, even after the winner resumes
    actor.send({ type: 'action', handId: v.handId, seq: v.seq, action: 'fold' })
    await other.waitState(s => s.phase === 'complete')
    expect(other.view!.seats[actor.seat]!.cards).toBeNull()
    expect(other.view!.canShow).toBe(true)
    shown.add(`${v.handId}:${actor.seat}`)
    actor.send({ type: 'show', handId: v.handId })
    await other.waitState(s => s.seats[actor.seat]!.cards !== null)
    expect(other.view!.seats[other.seat]!.cards).toBeNull()
    const token = other.token
    other.ws.terminate()
    const again = await Client.open()
    again.send({ type: 'resume', code: host.code, token })
    await again.waitState(() => true)
    expect(again.view!.seats[actor.seat]!.cards).toHaveLength(2)
    expect(again.view!.seats[again.seat]!.cards).toBeNull()
    assertPrivate(again, [actor])
    assertPrivate(actor, [again])
    // bad options never reach the manager
    const bad = await Client.open()
    bad.send({ type: 'create', name: 'X', options: { turnSeconds: 7, stack: 2000 } })
    await bad.expectError('badMessage')
  })
})
