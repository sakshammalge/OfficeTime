import { expect } from 'vitest'
import type { ShipPlacement } from '../../src/games/rules.ts'
import { parseRoomServerMessage } from '../../src/games/online/protocol.ts'
import type { RoomServerMessage } from '../../src/games/online/protocol.ts'

// Two layouts with no ship in common, so a leaked ship can be told apart from your own.
export const fleetA: ShipPlacement[] = [
  { id: 'carrier', cells: [0, 1, 2, 3, 4] }, { id: 'battleship', cells: [20, 21, 22, 23] }, { id: 'cruiser', cells: [40, 41, 42] },
  { id: 'submarine', cells: [60, 61, 62] }, { id: 'destroyer', cells: [80, 81] },
]
export const fleetB: ShipPlacement[] = [
  { id: 'carrier', cells: [15, 25, 35, 45, 55] }, { id: 'battleship', cells: [17, 27, 37, 47] }, { id: 'cruiser', cells: [19, 29, 39] },
  { id: 'submarine', cells: [75, 76, 77] }, { id: 'destroyer', cells: [98, 99] },
]

/** One client's whole history: every frame must parse, carry nobody else's token, and keep every secret until it is public. */
export type Secrets = {
  token: string; otherTokens: string[]
  fleet?: ShipPlacement[]; enemyFleet?: ShipPlacement[]
  /** words this client may only see once revealed; `letters` are the letters this client sent, per match turn */
  words?: string[]; letters?: Map<number, Set<string>>
  secret?: string; enemySecret?: string
}
export function assertSecret(frames: string[], s: Secrets) {
  expect(frames.length).toBeGreaterThan(0)
  for (const text of frames) {
    const parsed = parseRoomServerMessage(JSON.parse(text))
    expect(parsed.ok, text).toBe(true)
    const message = JSON.parse(text) as RoomServerMessage
    for (const token of s.otherTokens) expect(text).not.toContain(token)
    if (message.type !== 'welcome') expect(text).not.toContain(s.token)
    if (message.type !== 'state') {
      for (const word of [...s.words ?? [], ...(s.enemySecret ? [s.enemySecret] : [])]) expect(text).not.toContain(word)
      continue
    }
    const board = message.room.board
    if (!board) continue
    if (board.kind === 'battleship' && board.stage !== 'over') {
      expect(board.enemyFleet).toBeNull()
      const sunk = (s.enemyFleet ?? []).filter(ship => ship.cells.every(cell => board.yourShots.includes(cell)))
      expect(board.enemySunk).toEqual(sunk)
      expect(board.yourHits).toEqual(board.yourShots.filter(cell => (s.enemyFleet ?? []).some(ship => ship.cells.includes(cell))))
      // no other list of squares anywhere in the frame may spell out an unsunk enemy ship
      for (const ship of s.enemyFleet ?? []) if (!sunk.some(one => one.id === ship.id)) expect(text).not.toContain(JSON.stringify(ship.cells))
      if (board.yourFleet) expect(board.yourFleet).toEqual(s.fleet)
    }
    if (board.kind === 'hangman') {
      const open = board.stage === 'reveal' || board.stage === 'over'
      const setter = board.setter === message.room.you
      const sent = s.letters?.get(board.turn) ?? new Set<string>()
      for (const letter of [...board.guesses, ...board.wrong]) expect(sent.has(letter), `letter ${letter} not sent by this client`).toBe(true)
      if (!open && !setter) {
        expect(board.word).toBeNull()
        for (const char of board.mask) if (/[A-Z]/.test(char)) expect(sent.has(char), `mask shows ${char}`).toBe(true)
        const revealed = board.recap.map(entry => entry.word)
        for (const word of s.words ?? []) if (!revealed.includes(word)) expect(text).not.toContain(word)
      }
    }
    if (board.kind === 'whodunit') {
      expect([null, s.secret ?? null]).toContain(board.yourSecret)
      if (board.stage !== 'over') {
        expect(board.secrets).toBeNull()
        if (s.enemySecret) expect(text).not.toContain(s.enemySecret)
      }
    }
  }
}
