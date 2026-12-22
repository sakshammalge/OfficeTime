import { useEffect, type ReactNode, type RefObject } from 'react'
import type { RoomGameMessage, RoomView } from './protocol'

export type BoardProps<View> = {
  room: RoomView
  view: View
  busy: boolean // an answer is pending
  live: boolean // false while reconnecting
  send: (message: RoomGameMessage) => boolean
  notes?: ReactNode // connection trouble, above the turn
  tools?: ReactNode // room code, copy and leave, below the board
}

// Someone who left may already be off the player list.
export function opponentName(room: RoomView, fallback = 'Your opponent') {
  return room.players.find(player => player.seat !== room.you)?.name ?? room.result?.leaver ?? fallback
}

// Focus follows the stage, but never out of a field somebody is typing in. null leaves it alone.
export function useStageFocus(ref: RefObject<HTMLElement | null>, stage: string | null) {
  useEffect(() => {
    const active = document.activeElement
    if (stage === null || active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) return
    ref.current?.focus({ preventScroll: true })
  }, [ref, stage])
}
