import type { RoomErrorCode } from '../../src/games/online/protocol.ts'

// What the three match engines share. They are pure: no timers, no sockets, and a refused move changes nothing.
export type Player = { seat: number; name: string }
export type Move<S> = { ok: true; state: S } | { ok: false; code: RoomErrorCode; message: string }
export const accept = <S>(state: S): Move<S> => ({ ok: true, state })
export const refuse = (code: RoomErrorCode, message: string): { ok: false; code: RoomErrorCode; message: string } => ({ ok: false, code, message })
export const over = () => refuse('illegalAction', 'This match is over.')
export const wrongGame = () => refuse('illegalAction', 'That move does not belong to this game.')
export const stale = () => refuse('stale', 'That turn has already passed.')
export const notYourTurn = () => refuse('notYourTurn', 'It is not your turn.')
