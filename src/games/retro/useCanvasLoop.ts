import { useCallback, useEffect, useRef } from 'react'
import type { RefObject } from 'react'
import { useThemeName } from './theme'

export const STEP = 1 / 120
const MAX_BACKLOG = 0.1

export type CanvasLoop = {
  width: number // logical size: step and draw never see device pixels
  height: number
  running: boolean
  step: (dt: number) => void
  draw: (ctx: CanvasRenderingContext2D, time: number) => void
}

export function useCanvasLoop(canvasRef: RefObject<HTMLCanvasElement | null>, { width, height, running, step, draw }: CanvasLoop) {
  useThemeName() // a theme change re-renders, which repaints a still board
  const latest = useRef({ step, draw })
  const time = useRef(0) // simulated seconds, so animations freeze with the game
  const context = useRef<{ canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D | null } | null>(null)
  useEffect(() => { latest.current = { step, draw } })

  const paint = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    if (context.current?.canvas !== canvas) {
      let ctx: CanvasRenderingContext2D | null = null
      try { ctx = canvas.getContext('2d') } catch { /* no canvas here: the game still steps */ }
      context.current = { canvas, ctx }
    }
    const { ctx } = context.current
    if (!ctx) return
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0)
    latest.current.draw(ctx, time.current)
  }, [canvasRef, width, height])

  const fit = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ratio = Math.min(window.devicePixelRatio || 1, 2)
    const cssWidth = canvas.clientWidth || width
    const w = Math.round(cssWidth * ratio)
    const h = Math.round((canvas.clientHeight || cssWidth * height / width) * ratio)
    // Assigning either size wipes the canvas, so only do it when it changes.
    if (canvas.width !== w) canvas.width = w
    if (canvas.height !== h) canvas.height = h
  }, [canvasRef, width, height])

  useEffect(() => {
    const resize = () => { fit(); paint() }
    resize()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize)
    if (canvasRef.current) observer?.observe(canvasRef.current)
    window.addEventListener('resize', resize)
    return () => { observer?.disconnect(); window.removeEventListener('resize', resize) }
  }, [canvasRef, fit, paint])

  useEffect(() => { if (!running) paint() })

  useEffect(() => {
    if (!running) return
    let last: number | null = null
    let backlog = 0
    let id = requestAnimationFrame(function frame(now) {
      id = requestAnimationFrame(frame)
      if (last !== null) backlog = Math.min(MAX_BACKLOG, backlog + Math.max(0, now - last) / 1000)
      last = now
      while (backlog >= STEP - 1e-9) {
        backlog -= STEP
        time.current += STEP
        latest.current.step(STEP)
      }
      paint()
    })
    return () => cancelAnimationFrame(id)
  }, [running, paint])
}
