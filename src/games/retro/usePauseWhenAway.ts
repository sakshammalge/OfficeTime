import { useEffect, useRef } from 'react'

export function usePauseWhenAway(onAway: () => void) {
  const latest = useRef(onAway)
  useEffect(() => { latest.current = onAway })
  useEffect(() => {
    const hidden = () => { if (document.hidden) latest.current() }
    const blurred = () => latest.current()
    document.addEventListener('visibilitychange', hidden)
    window.addEventListener('blur', blurred)
    return () => { document.removeEventListener('visibilitychange', hidden); window.removeEventListener('blur', blurred) }
  }, [])
}
