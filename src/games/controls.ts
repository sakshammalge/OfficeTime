import { useEffect, useMemo, useRef } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import type { Direction } from './rules'
import type { RecordScore } from './shared'

export function directionKey(event: KeyboardEvent<HTMLElement>): Direction | null {
  const mapping: Record<string, Direction> = {
    ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
    w: 'up', s: 'down', a: 'left', d: 'right',
  }
  const direction = mapping[event.key] ?? mapping[event.key.toLowerCase()]
  if (direction) event.preventDefault()
  return direction ?? null
}

export function replaceRecord(onRecord: RecordScore, bests: Record<string, number>, key: string, value: number) {
  onRecord(key, value, value >= (bests[key] ?? 0) ? 'max' : 'min')
}

const SWIPE_THRESHOLD = 24

// Spread on a board that also has the `game-swipe` class. Mouse drags are ignored.
export function useSwipe(onSwipe: (direction: Direction) => void) {
  const latest = useRef(onSwipe)
  const start = useRef<{ id: number; x: number; y: number } | null>(null)
  useEffect(() => { latest.current = onSwipe })
  return useMemo(() => ({
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (event.pointerType !== 'mouse') start.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
    },
    onPointerUp(event: PointerEvent<HTMLElement>) {
      const from = start.current
      if (!from || from.id !== event.pointerId) return
      start.current = null
      const x = event.clientX - from.x
      const y = event.clientY - from.y
      if (Math.max(Math.abs(x), Math.abs(y)) < SWIPE_THRESHOLD) return
      latest.current(Math.abs(x) > Math.abs(y) ? x > 0 ? 'right' : 'left' : y > 0 ? 'down' : 'up')
    },
    onPointerCancel() { start.current = null },
  }), [])
}
