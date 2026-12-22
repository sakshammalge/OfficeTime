import { useState } from 'react'
import type { ReactNode } from 'react'

// Space or Enter on the result heading starts again, as it did on the board.
export function EndScreen({ onReplay, children }: { onReplay?: () => void; children: ReactNode }) {
  const [since] = useState(() => Date.now())
  return <div className="solo-end" onKeyDown={event => {
    if (event.key !== ' ' && event.key !== 'Enter') return
    if (!(event.target instanceof HTMLHeadingElement)) return
    event.preventDefault()
    // A shot still being mashed as the run ended must not skip the results.
    if (!event.repeat && Date.now() - since > 400) onReplay?.()
  }}>{children}</div>
}
