import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { GameProps } from './shared'
import { NAME_MAX, normalizeCode, normalizeName, STACK_SIZES, TURN_SECONDS } from './poker/protocol'
import type { ReactionId, TableSettings } from './poker/protocol'
import { clearTableParam, tableParam } from './poker/display'
import { readName, readSession, writeName } from './poker/session'
import { TableScreen } from './poker/TableScreen'
import type { Bubble } from './poker/Stage'
import { usePokerTable } from './poker/usePokerTable'
import './poker/poker.css'

const DEFAULT_OPTIONS: TableSettings = { turnSeconds: 30, stack: 2000 }
const BUBBLE_MS = 3000
const QUICK_BOTS = 3

function Lobby({ onQuick, onCreate, onJoin, onReturn, error, notice }: { onQuick: (name: string) => void; onCreate: (name: string, options?: TableSettings) => void; onJoin: (code: string, name: string) => void; onReturn: () => void; error: string; notice: string }) {
  const saved = readSession()?.code
  const [name, setName] = useState(() => readName().slice(0, NAME_MAX))
  const [code, setCode] = useState(() => tableParam() ?? '')
  const [problem, setProblem] = useState('')
  const [turnSeconds, setTurnSeconds] = useState<TableSettings['turnSeconds']>(DEFAULT_OPTIONS.turnSeconds)
  const [stack, setStack] = useState<TableSettings['stack']>(DEFAULT_OPTIONS.stack)
  const [fromLink] = useState(() => tableParam() !== null)
  const nickname = () => {
    const value = normalizeName(name)
    if (!value) { setProblem(`Choose a nickname of 1 to ${NAME_MAX} characters.`); return null }
    writeName(value)
    setProblem('')
    return value
  }
  function join(event: FormEvent) {
    event.preventDefault()
    const clean = normalizeCode(code)
    const value = nickname()
    if (!value) return
    if (!clean) { setProblem('Enter the 6-character table code.'); return }
    onJoin(clean, value)
  }
  return <div className="game-content pk-lobby">
    <p className="pk-banner">Play chips only. No real money and no prizes, and nothing you win here has any value.</p>
    {(notice || error || problem) && <p className="pk-message" role={error || problem ? 'alert' : 'status'}>{problem || error || notice}</p>}
    {saved && <p className="pk-return">You still have a seat at table <strong>{saved}</strong>. <button type="button" className="pk-button pk-primary" onClick={onReturn}>Return to table {saved}</button></p>}
    <form onSubmit={join} className="pk-form" noValidate>
      <label className="pk-nickname">Your nickname<input value={name} maxLength={NAME_MAX} autoComplete="nickname" onChange={event => setName(event.target.value)} /></label>
      <section aria-label="Quick game" className="pk-quick">
        <div><h3>Quick game with bots</h3><p>You and {QUICK_BOTS} bots, dealt right away.</p></div>
        <button type="button" className="pk-button pk-primary" onClick={() => {
          const value = normalizeName(name)
          if (value) writeName(value)
          setProblem('')
          onQuick(value ?? 'Player')
        }}>Quick game</button>
      </section>
      <div className="pk-lobby-actions">
        <section aria-label="Create a table"><h3>Host a table</h3><p>Share a code with friends. Add bots any time.</p>
          <div className="pk-options">
            <label>Turn time<select value={turnSeconds} onChange={event => setTurnSeconds(Number(event.target.value) as TableSettings['turnSeconds'])}>{TURN_SECONDS.map(value => <option key={value} value={value}>{value} seconds</option>)}</select></label>
            <label>Starting chips<select value={stack} onChange={event => setStack(Number(event.target.value) as TableSettings['stack'])}>{STACK_SIZES.map(value => <option key={value} value={value}>{value.toLocaleString()}</option>)}</select></label>
          </div>
          <button type="button" className="pk-button pk-primary" onClick={() => {
            const value = nickname()
            if (value) onCreate(value, turnSeconds === DEFAULT_OPTIONS.turnSeconds && stack === DEFAULT_OPTIONS.stack ? undefined : { turnSeconds, stack })
          }}>Create table</button></section>
        <section aria-label="Join a table"><h3>Join with a code</h3>{fromLink && <p>You opened a shared link. Pick a nickname to sit down.</p>}
          <label>Table code<input value={code} maxLength={6} autoCapitalize="characters" autoComplete="off" spellCheck={false} onChange={event => setCode(event.target.value.toUpperCase())} /></label>
          <button type="submit" className="pk-button pk-primary">Join table</button></section>
      </div>
    </form>
  </div>
}

export function Poker({ finish, onExit, onTurn }: GameProps) {
  const [bubbles, setBubbles] = useState<Bubble[]>([])
  const counter = useRef(0)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const onReaction = useCallback((seat: number, id: ReactionId) => {
    const key = ++counter.current
    setBubbles(list => [...list.filter(item => item.seat !== seat), { key, seat, id }])
    timers.current.push(setTimeout(() => setBubbles(list => list.filter(item => item.key !== key)), BUBBLE_MS))
  }, [])
  useEffect(() => () => { timers.current.forEach(clearTimeout) }, [])
  const poker = usePokerTable(onReaction)
  const { table, status, busy, error, command } = poker
  // A quick game waiting to seat its bots and deal. Held in memory only, so a refresh drops it.
  const quick = useRef<{ bots: number } | null>(null)
  useEffect(() => {
    const job = quick.current
    if (!job) return
    // Anything unexpected ends the automation and leaves an ordinary table.
    if (error || status === 'idle' || status === 'reconnecting' || status === 'failed' || status === 'replaced') { quick.current = null; return }
    if (!table || busy || status !== 'live') return
    // The second check catches a bot that was asked for and never arrived.
    if (!table.isHost || table.phase !== 'waiting' || table.seats.filter(seat => seat?.isBot).length < job.bots) { quick.current = null; return }
    if (job.bots < QUICK_BOTS) { if (command({ type: 'addBot' })) job.bots++ }
    else if (command({ type: 'start' })) quick.current = null
  }, [table, status, busy, error, command])
  const seated = table !== null
  useEffect(() => { if (seated) clearTableParam() }, [seated])
  if (table) return <TableScreen table={table} status={status} error={poker.error} busy={poker.busy} api={poker} finish={finish} onExit={onExit ?? (() => {})} onTurn={onTurn} bubbles={bubbles} />
  if (status === 'connecting' || status === 'waking') return <div className="game-content pk-lobby" role="status">
    <p className="pk-banner">{status === 'waking' ? 'Waking the table server. The free plan sleeps when idle, so this can take up to a minute.' : 'Connecting to the table server…'}</p>
    <button type="button" className="pk-button pk-quiet" onClick={poker.cancel}>Cancel</button>
  </div>
  if (status === 'failed') return <div className="game-content pk-lobby">
    <p className="pk-message" role="alert">{poker.error || 'The table server could not be reached.'}</p>
    <div className="pk-lobby-actions"><button type="button" className="pk-button pk-primary" onClick={poker.retry}>Retry</button><button type="button" className="pk-button pk-quiet" onClick={poker.leave}>Forget this seat</button></div>
  </div>
  return <Lobby onQuick={name => { quick.current = { bots: 0 }; poker.create(name) }} onCreate={(name, options) => { quick.current = null; poker.create(name, options) }} onJoin={(code, name) => { quick.current = null; poker.join(code, name) }} onReturn={poker.retry} error={poker.error} notice={poker.notice} />
}
