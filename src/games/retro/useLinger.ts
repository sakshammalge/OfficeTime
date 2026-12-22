import { useEffect, useState } from 'react'

// Lets the last moment of a run be seen before the results take over.
export function useLinger(ended: boolean, ms = 900) {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    if (!ended) return
    const timer = setTimeout(() => setShown(true), ms)
    return () => { clearTimeout(timer); setShown(false) }
  }, [ended, ms])
  return ended && shown
}
