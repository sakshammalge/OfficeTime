import type { KeyboardEvent } from 'react'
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
