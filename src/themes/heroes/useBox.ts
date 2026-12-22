import { useEffect, useState } from 'react'
import type { RefObject } from 'react'

// The box a drawing has to fill, so it can be composed at that size instead of being stretched or cut.
export function useBox(ref: RefObject<HTMLElement | null>, width: number, height: number) {
  const [box, setBox] = useState<[number, number]>([width, height])
  useEffect(() => {
    const node = ref.current
    if (!node || typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(() => {
      const w = Math.round(node.clientWidth), h = Math.round(node.clientHeight)
      if (w && h) setBox(old => old[0] === w && old[1] === h ? old : [w, h])
    })
    watch.observe(node)
    return () => watch.disconnect()
  }, [ref])
  return box
}
