import { useCallback, useEffect, useRef, useState } from 'react'
import type { TableView } from './protocol'
import { reducedMotion } from './display'

// Milliseconds left on a deadline that restarts with every fresh state message (the token). Ticks about four times a second.
export function useCountdownMs(ms: number | null, token: unknown) {
  const [left, setLeft] = useState(ms)
  useEffect(() => {
    if (ms === null) return
    const deadline = Date.now() + ms
    const tick = () => setLeft(Math.max(0, deadline - Date.now()))
    tick()
    const id = setInterval(tick, 250)
    return () => clearInterval(id)
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- every fresh state message restarts the local deadline
  }, [ms, token])
  return ms === null ? null : left
}

// An all-in run-out arrives as one message. Show it street by street, with the stacks from before the hand ended.
export function useRunout(table: TableView) {
  const [seen, setSeen] = useState(table)
  const [run, setRun] = useState<{ before: TableView; shown: number } | null>(null)
  let active = run
  if (table !== seen) {
    setSeen(table)
    if (table.phase === 'complete' && seen.handId === table.handId && seen.phase !== 'complete' && seen.phase !== 'waiting' && table.result?.showdown &&
      table.board.length > seen.board.length && !reducedMotion()) { active = { before: seen, shown: seen.board.length }; setRun(active) }
    else if (run && run.before.handId !== table.handId) { active = null; setRun(null) }
  }
  const target = table.board.length
  useEffect(() => {
    if (!run) return
    const id = setTimeout(() => setRun(current => current && (current.shown >= target ? null : { ...current, shown: current.shown === 0 ? 3 : current.shown + 1 })), 1200)
    return () => clearTimeout(id)
  }, [run, target])
  if (!active) return { view: table, staging: false }
  const before = active.before
  const seats = before.seats.map((seat, index) => seat && { ...seat, cards: table.seats[index]?.cards ?? null })
  return { view: { ...before, seats, board: table.board.slice(0, active.shown), turn: null, legal: null, turnMsLeft: null, turnMs: null, result: null, yourHand: null, canShow: false, canTimeBank: false }, staging: true }
}

// Width and height of an element, kept current. Falls back to the window where ResizeObserver does not exist.
export function useSize<T extends HTMLElement>() {
  const [size, setSize] = useState({ w: 0, h: 0 })
  const node = useRef<T | null>(null)
  const observer = useRef<ResizeObserver | null>(null)
  const ref = useCallback((element: T | null) => {
    observer.current?.disconnect()
    observer.current = null
    node.current = element
    if (!element) return
    const read = () => { const box = element.getBoundingClientRect(); setSize(current => current.w === Math.round(box.width) && current.h === Math.round(box.height) ? current : { w: Math.round(box.width), h: Math.round(box.height) }) }
    read()
    if (typeof ResizeObserver === 'undefined') return
    observer.current = new ResizeObserver(read)
    observer.current.observe(element)
  }, [])
  return [ref, size] as const
}
