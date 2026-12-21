import { useEffect, useRef, useState } from 'react'
import { arm, canArm, decide, stillValid } from './preaction'
import type { PreAction, PreKind } from './preaction'
import type { ActionType, TableView } from './protocol'

// Client-side only. It fires at most once, on your own turn, with the server's own legal moves, and never raises.
export function usePreAction(table: TableView, status: string, staging: boolean, act: (action: ActionType) => boolean | void, busy: boolean) {
  const [pre, setPre] = useState<PreAction | null>(null)
  const [lastStatus, setLastStatus] = useState(status)
  const sent = useRef('')
  if (status !== lastStatus) { setLastStatus(status); if (pre) setPre(null) }
  const valid = pre !== null && status === 'live' && !staging && stillValid(pre, table)
  if (pre && !valid) setPre(null)
  const myTurn = table.you !== null && table.turn === table.you && table.legal !== null
  useEffect(() => {
    if (!pre || !valid || !myTurn || busy) return
    const key = `${table.handId}:${table.seq}`
    if (sent.current === key) return
    const decision = decide(pre, table)
    sent.current = key
    // oxlint-disable-next-line react/set-state-in-effect -- the armed action is spent the moment it is used
    setPre(null)
    if (decision) act(decision.action)
  }, [pre, valid, myTurn, busy, table, act])
  return {
    pre: valid ? pre : null,
    toggle(kind: PreKind) { setPre(current => current?.kind === kind ? null : arm(kind, table)) },
    available: status === 'live' && !staging && canArm(table),
  }
}
