import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import WebSocket from 'ws'
import { createAppServer } from '../index.ts'
import type { AppOptions } from '../index.ts'
import { assertSecret, fleetA, fleetB } from './test-utils.ts'
import { CLOSE } from '../../src/games/poker/protocol.ts'
import type { RoomBoard, RoomClientMessage, RoomGame, RoomServerMessage, RoomSettings, RoomView } from '../../src/games/online/protocol.ts'

let app: ReturnType<typeof createAppServer> | undefined
let port = 0
let dist = ''
const clients: Client[] = []

async function boot(rooms: Exclude<AppOptions['rooms'], false | undefined> = {}) {
  dist = await mkdtemp(join(tmpdir(), 'rooms-'))
  await writeFile(join(dist, 'index.html'), '<!doctype html>')
  // the test clients answer at machine speed
  app = createAppServer({ distDir: dist, apiKey: 'k', rooms: { messagesPerSecond: 400, burst: 200, managerOptions: { tuning: { nextWordMs: 40 } }, ...rooms } })
  await new Promise<void>(done => app!.server.listen(0, '127.0.0.1', done))
  port = (app.server.address() as { port: number }).port
}
afterEach(async () => {
  for (const client of clients.splice(0)) client.ws.terminate()
  await app?.close()
  app = undefined
  if (dist) await rm(dist, { recursive: true, force: true })
  dist = ''
})

const until = async (condition: () => boolean, what = 'condition', ms = 3000) => {
  const stop = Date.now() + ms
  while (!condition()) {
    if (Date.now() > stop) throw new Error(`Timed out waiting for ${what}`)
    await new Promise(resolve => setTimeout(resolve, 3))
  }
}

class Client {
  ws: WebSocket
  frames: string[] = []
  messages: RoomServerMessage[] = []
  closed: { code: number; reason: string } | null = null
  view: RoomView | null = null
  token = ''
  seat = -1
  code = ''
  constructor(ws: WebSocket) {
    this.ws = ws
    ws.on('message', data => {
      const text = String(data)
      this.frames.push(text)
      const message = JSON.parse(text) as RoomServerMessage
      this.messages.push(message)
      if (message.type === 'welcome') { this.token = message.token; this.seat = message.seat; this.code = message.code }
      if (message.type === 'state') this.view = message.room
    })
    ws.on('close', (code, reason) => { this.closed = { code, reason: reason.toString() } })
    ws.on('error', () => {})
  }
  static open(origin = `http://127.0.0.1:${port}`) {
    return new Promise<Client>((resolve, reject) => {
      const ws = new WebSocket(`ws://127.0.0.1:${port}/api/rooms`, { origin })
      const client = new Client(ws)
      clients.push(client)
      ws.once('open', () => resolve(client))
      ws.once('unexpected-response', (_req, res) => reject(Object.assign(new Error(`HTTP ${res.statusCode}`), { status: res.statusCode })))
      ws.once('error', reject)
    })
  }
  send(message: RoomClientMessage | Record<string, unknown> | string) { this.ws.send(typeof message === 'string' ? message : JSON.stringify(message)) }
  errors() { return this.messages.flatMap(m => (m.type === 'error' ? [m.code] : [])) }
  board<K extends RoomBoard['kind']>() { return this.view!.board as Extract<RoomBoard, { kind: K }> }
  async when(condition: (view: RoomView) => boolean, what = 'state') { await until(() => !!this.view && condition(this.view), what) }
  async expectError(code: string) { const seen = this.errors().length; await until(() => this.errors().length > seen, `error ${code}`); expect(this.errors().at(-1)).toBe(code) }
}
async function open(game: RoomGame, name: string, settings: RoomSettings, code?: string) {
  const client = await Client.open()
  client.send(code ? { type: 'join', game, code, name } : { type: 'create', game, name, settings })
  await client.when(() => true)
  return client
}
async function resume(old: Client) {
  old.ws.terminate()
  const client = await Client.open()
  client.send({ type: 'resume', code: old.code, token: old.token })
  await client.when(() => true)
  client.frames.unshift(...old.frames)
  return client
}
async function pair(game: RoomGame, settings: RoomSettings) {
  const a = await open(game, 'Ann', settings)
  const b = await open(game, 'Bo', settings, a.code)
  await a.when(v => v.phase === 'playing')
  return [a, b]
}

describe('full games over real sockets', () => {
  it('plays battleship without ever showing an unsunk enemy ship', async () => {
    await boot()
    let [a, b] = await pair('battleship', {})
    a.send({ type: 'place', match: 1, fleet: fleetA })
    await b.when(() => b.board<'battleship'>().locked.length === 1)
    b = await resume(b)
    b.send({ type: 'place', match: 1, fleet: fleetB })
    await a.when(() => a.board<'battleship'>().stage === 'battle')
    const targets = fleetB.flatMap(ship => ship.cells)
    for (const [i, cell] of targets.entries()) {
      await a.when(() => a.board<'battleship'>().turn === a.seat)
      a.send({ type: 'fire', match: 1, seq: a.board<'battleship'>().seq, cell })
      if (i === targets.length - 1) break
      await b.when(() => b.board<'battleship'>().turn === b.seat)
      if (i === 6) { a = await resume(a); b = await resume(b) }
      b.send({ type: 'fire', match: 1, seq: b.board<'battleship'>().seq, cell: 30 + i })
    }
    await b.when(v => v.phase === 'finished')
    expect(b.view!.result).toEqual({ winners: [{ seat: a.seat, name: 'Ann' }], reason: 'played', leaver: null })
    expect(b.board<'battleship'>().enemyFleet).toEqual(fleetA)
    assertSecret(a.frames, { token: a.token, otherTokens: [b.token], fleet: fleetA, enemyFleet: fleetB })
    assertSecret(b.frames, { token: b.token, otherTokens: [a.token], fleet: fleetB, enemyFleet: fleetA })
  })

  it('plays hangman with three people, keeping each word and each guess to its owner', async () => {
    await boot()
    const a = await open('hangman', 'Ann', { rounds: 1 })
    let b = await open('hangman', 'Bo', { rounds: 1 }, a.code)
    const c = await open('hangman', 'Cy', { rounds: 1 }, a.code)
    a.send({ type: 'start' })
    const words = ['WALRUS', 'JUKEBOX', 'PYTHON']
    const sent = [new Map<number, Set<string>>(), new Map<number, Set<string>>(), new Map<number, Set<string>>()]
    for (let turn = 1; turn <= 3; turn++) {
      const all = [a, b, c]
      const setter = all[turn - 1]
      await Promise.all(all.map(p => p.when(v => v.board !== null && p.board<'hangman'>().turn === turn && p.board<'hangman'>().stage === 'setting')))
      setter.send({ type: 'word', match: 1, seq: setter.board<'hangman'>().seq, word: words[turn - 1].toLowerCase() })
      await Promise.all(all.map(p => p.when(() => p.board<'hangman'>().stage === 'guessing')))
      const [first, second] = all.filter(p => p !== setter)
      const guess = (p: Client, text: string) => {
        const index = [a, b, c].indexOf(p)
        sent[index].set(turn, new Set([...(sent[index].get(turn) ?? []), ...text]))
        for (const letter of text) p.send({ type: 'letter', match: 1, turn, letter })
      }
      guess(first, [...new Set(words[turn - 1])].slice(0, 3).join(''))
      await first.when(() => first.board<'hangman'>().guesses.length === 3)
      if (turn === 1) b = await resume(b)
      const player = (p: Client) => (p.seat === b.seat ? b : p)
      guess(player(first), [...new Set(words[turn - 1])].slice(3).join(''))
      guess(player(second), 'QZXVFG'.split('').filter(l => !words[turn - 1].includes(l)).join('') + 'DMC')
      await Promise.all([a, b, c].map(p => p.when(() => p.board<'hangman'>().recap.length === turn)))
    }
    await Promise.all([a, b, c].map(p => p.when(v => v.phase === 'finished')))
    expect(c.board<'hangman'>().recap.map(r => r.word)).toEqual(words)
    expect(c.view!.result!.reason).toBe('played')
    for (const [i, p] of [a, b, c].entries()) assertSecret(p.frames, { token: p.token, otherTokens: [a, b, c].filter(o => o !== p).map(o => o.token), words, letters: sent[i] })
  })

  it('plays whodunit without ever sending the other secret early, and again after both are ready', async () => {
    await boot()
    let [a, b] = await pair('whodunit', { category: 'bollywood' })
    a.send({ type: 'pick', match: 1, candidate: 'Rekha' })
    await b.when(() => b.board<'whodunit'>().picked.length === 1)
    b = await resume(b)
    b.send({ type: 'pick', match: 1, candidate: 'Kajol' })
    await a.when(() => a.board<'whodunit'>().stage === 'asking')
    a.send({ type: 'ask', match: 1, seq: a.board<'whodunit'>().seq, question: 'Still acting?' })
    await b.when(() => b.board<'whodunit'>().question === 'Still acting?')
    b.send({ type: 'answer', match: 1, seq: b.board<'whodunit'>().seq, answer: 'yes' })
    await b.when(() => b.board<'whodunit'>().turn === b.seat && b.board<'whodunit'>().stage === 'asking')
    a = await resume(a)
    b.send({ type: 'guess', match: 1, seq: b.board<'whodunit'>().seq, candidate: 'Rekha' })
    await a.when(v => v.phase === 'finished')
    expect(a.view!.result!.winners).toEqual([{ seat: b.seat, name: 'Bo' }])
    expect(a.board<'whodunit'>().secrets).toHaveLength(2)
    assertSecret(a.frames, { token: a.token, otherTokens: [b.token], secret: 'Rekha', enemySecret: 'Kajol' })
    assertSecret(b.frames, { token: b.token, otherTokens: [a.token], secret: 'Kajol', enemySecret: 'Rekha' })
    a.send({ type: 'ready' })
    b.send({ type: 'ready' })
    await a.when(v => v.match === 2 && v.board !== null && v.board.kind === 'whodunit' && v.board.stage === 'picking')
    expect(a.board<'whodunit'>()).toMatchObject({ yourSecret: null, secrets: null, history: [] })
    a.send({ type: 'pick', match: 1, candidate: 'Rekha' })
    await a.expectError('stale')
  })

  it('plays four in a row to a line, then a rematch with the other player starting', async () => {
    await boot()
    let [a, b] = await pair('fourrow', {})
    for (const [i, column] of [0, 1, 0, 1, 0, 1, 0].entries()) {
      const p = i % 2 ? b : a
      await p.when(() => p.board<'fourrow'>().turn === p.seat)
      p.send({ type: 'drop', match: 1, seq: p.board<'fourrow'>().seq, column })
      if (i === 3) { b = await resume(b) }
    }
    await b.when(v => v.phase === 'finished')
    expect(b.view!.result).toEqual({ winners: [{ seat: a.seat, name: 'Ann' }], reason: 'played', leaver: null })
    expect(b.board<'fourrow'>().line).toEqual([14, 21, 28, 35])
    a.send({ type: 'ready' })
    b.send({ type: 'ready' })
    await a.when(v => v.match === 2)
    expect(a.board<'fourrow'>()).toMatchObject({ first: b.seat, turn: b.seat, stage: 'playing' })
    assertSecret(a.frames, { token: a.token, otherTokens: [b.token] })
    assertSecret(b.frames, { token: b.token, otherTokens: [a.token] })
  })

  it('plays dots and boxes with three people until every box has an owner', async () => {
    await boot()
    const a = await open('dots', 'Ann', { size: 'small' })
    let b = await open('dots', 'Bo', { size: 'small' }, a.code)
    const c = await open('dots', 'Cy', { size: 'small' }, a.code)
    a.send({ type: 'start' })
    for (let edge = 0; edge < 24; edge++) {
      const all = [a, b, c]
      await Promise.all(all.map(p => p.when(v => v.board !== null && p.board<'dots'>().seq === edge)))
      const mover = all[a.board<'dots'>().turn!]
      mover.send({ type: 'line', match: 1, seq: edge, edge })
      if (edge === 8) { await b.when(() => b.board<'dots'>().seq === 9); b = await resume(b) }
    }
    await Promise.all([a, b, c].map(p => p.when(v => v.phase === 'finished')))
    expect(c.board<'dots'>().slots.reduce((sum, slot) => sum + slot.boxes, 0)).toBe(9)
    expect(c.view!.result!.reason).toBe('played')
    for (const p of [a, b, c]) assertSecret(p.frames, { token: p.token, otherTokens: [a, b, c].filter(o => o !== p).map(o => o.token) })
  })

  it('shows a leaver nothing more, and the one who stays only the finished match', async () => {
    await boot()
    const [a, b] = await pair('battleship', {})
    a.send({ type: 'place', match: 1, fleet: fleetA })
    b.send({ type: 'place', match: 1, fleet: fleetB })
    await a.when(() => a.board<'battleship'>().stage === 'battle')
    b.send({ type: 'leave' })
    await until(() => b.closed !== null)
    expect(b.closed!.code).toBe(CLOSE.LEFT)
    await a.when(v => v.phase === 'finished')
    expect(a.view!.result).toMatchObject({ reason: 'left', leaver: 'Bo' })
    assertSecret(a.frames, { token: a.token, otherTokens: [b.token], fleet: fleetA, enemyFleet: fleetB })
    assertSecret(b.frames, { token: b.token, otherTokens: [a.token], fleet: fleetB, enemyFleet: fleetA })
    const c = await open('battleship', 'Cy', {}, a.code)
    expect(c.board<'battleship'>()).toMatchObject({ stage: 'placing', enemyFleet: null, yourFleet: null, locked: [] })
  })
})

describe('the endpoint', () => {
  it('refuses cross-site pages, strangers without a seat and junk', async () => {
    await boot({ messagesPerSecond: 8, burst: 20 })
    await expect(Client.open('http://evil.example')).rejects.toMatchObject({ status: 403 })
    const client = await Client.open()
    client.send({ type: 'ready' })
    await client.expectError('notInRoom')
    client.send({ type: 'ping' })
    await until(() => client.messages.some(m => m.type === 'pong'))
    for (const text of ['{bad', '[]', '{"type":"__proto__"}', '{"type":"nope"}', '{"__proto__":{"type":"ping"}}', 'null']) client.send(text)
    await until(() => client.closed !== null)
    expect(client.closed!.code).toBe(CLOSE.BAD_MESSAGE)
    const big = await Client.open()
    big.send('x'.repeat(5000))
    await until(() => big.closed !== null)
    expect(big.closed!.code).toBe(1009)
  })

  it('tells players the server is going away', async () => {
    await boot()
    const [a, b] = await pair('battleship', {})
    await app!.close()
    for (const client of [a, b]) {
      await until(() => client.closed !== null)
      expect(client.closed!.code).toBe(CLOSE.GOING_AWAY)
      expect(client.messages.at(-1)).toEqual({ type: 'closed', reason: 'The server is restarting.' })
    }
    expect(app!.rooms!.connections()).toBe(0)
    app = undefined
  })

  it('can be left out', async () => {
    await boot()
    await app!.close()
    app = createAppServer({ distDir: dist, apiKey: 'k', rooms: false })
    await new Promise<void>(done => app!.server.listen(0, '127.0.0.1', done))
    port = (app.server.address() as { port: number }).port
    await expect(Client.open()).rejects.toThrow()
  })
})
