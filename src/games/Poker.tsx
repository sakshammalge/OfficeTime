import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Button, Segmented, TextInput } from '../ui'
import { LobbyScreen } from './online/LobbyScreen'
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

const FRAME = { game: 'poker', title: 'Poker with friends' } as const
const count = (value: number) => ({ id: String(value), label: value.toLocaleString() })

function Lobby({ onQuick, onCreate, onJoin, onReturn, error, notice }: { onQuick: (name: string) => void; onCreate: (name: string, options?: TableSettings) => void; onJoin: (code: string, name: string) => void; onReturn: () => void; error: string; notice: string }) {
  const saved = readSession()?.code
  const [name, setName] = useState(() => readName().slice(0, NAME_MAX))
  const [code, setCode] = useState(() => tableParam() ?? '')
  const [problem, setProblem] = useState('')
  const [turnSeconds, setTurnSeconds] = useState<TableSettings['turnSeconds']>(DEFAULT_OPTIONS.turnSeconds)
  const [stack, setStack] = useState<TableSettings['stack']>(DEFAULT_OPTIONS.stack)
  // Arriving with a code, only a nickname is needed. A refused code brings the whole lobby back to correct it.
  const [invited, setInvited] = useState(() => tableParam() !== null && !error)
  const joining = invited && !error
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
  const typed = normalizeCode(code) !== null
  return <LobbyScreen {...FRAME} intro={joining ? 'You have been invited. Pick a nickname and sit down.' : 'Texas hold\u2019em for up to eight, with friends or bots.'}>
    <p className="or-note">Play chips only. No real money and no prizes, and nothing you win here has any value.</p>
    {(notice || error || problem) && <p className="or-message" role={error || problem ? 'alert' : 'status'}>{problem || error || notice}</p>}
    {saved && <div className="or-return"><p>You still have a seat at table <strong className="or-code">{saved}</strong>.</p>
      <Button icon="restart" onClick={onReturn}>Return to table {saved}</Button></div>}
    <form onSubmit={join} className="or-form" noValidate>
      <label className="or-field">Your nickname<TextInput value={name} maxLength={NAME_MAX} autoComplete="nickname" onChange={event => setName(event.target.value)} /></label>
      {joining ? <div className="or-invite">
        <p>Table <strong className="or-code">{code}</strong></p>
        <Button type="submit" variant="primary" size="l" full icon="play">Join table</Button>
        <Button variant="ghost" onClick={() => { setInvited(false); setCode('') }}>Use another code or host your own</Button>
      </div> : <>
        <section aria-label="Quick game" className="or-quick">
          <div><h3>Quick game with bots</h3><p>You and {QUICK_BOTS} bots, dealt right away.</p></div>
          <Button variant={typed ? 'secondary' : 'primary'} icon="play" onClick={() => {
            const value = normalizeName(name)
            if (value) writeName(value)
            setProblem('')
            onQuick(value ?? 'Player')
          }}>Quick game</Button>
        </section>
        <div className="or-choices">
          <section aria-label="Join a table"><h3>Join a friend</h3>
            <label className="or-field">Table code<TextInput className="or-code-input" value={code} maxLength={6} autoCapitalize="characters" autoComplete="off" spellCheck={false} onChange={event => setCode(event.target.value.toUpperCase())} /></label>
            <Button type="submit" variant={typed ? 'primary' : 'secondary'} full icon="play">Join table</Button></section>
          <section aria-label="Create a table"><h3>Host a table</h3><p>Share a code with friends. Add bots any time.</p>
            <Segmented label="Turn time" className="or-choice" value={String(turnSeconds)} options={TURN_SECONDS.map(value => ({ id: String(value), label: `${value} s` }))}
              onChange={value => setTurnSeconds(Number(value) as TableSettings['turnSeconds'])} />
            <Segmented label="Starting chips" className="or-choice" value={String(stack)} options={STACK_SIZES.map(count)} onChange={value => setStack(Number(value) as TableSettings['stack'])} />
            <Button full icon="users" onClick={() => {
              const value = nickname()
              if (value) onCreate(value, turnSeconds === DEFAULT_OPTIONS.turnSeconds && stack === DEFAULT_OPTIONS.stack ? undefined : { turnSeconds, stack })
            }}>Create table</Button></section>
        </div>
      </>}
    </form>
    <p className="or-note">While you play, your nickname and moves are sent to this site. Tables are not kept, and end if the site restarts.</p>
  </LobbyScreen>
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
  if (status === 'connecting' || status === 'waking') return <LobbyScreen {...FRAME} intro="One moment.">
    <p className="or-message" role="status">{status === 'waking' ? 'Waking things up. After a quiet spell this can take up to a minute.' : 'Connecting to the table\u2026'}</p>
    <Button onClick={poker.cancel}>Cancel</Button>
  </LobbyScreen>
  if (status === 'failed') return <LobbyScreen {...FRAME} intro="Your seat is still here.">
    <p className="or-message" role="alert">{poker.error || 'The table could not be reached.'}</p>
    <div className="or-actions"><Button variant="primary" onClick={poker.retry}>Retry</Button><Button onClick={poker.leave}>Forget this seat</Button></div>
  </LobbyScreen>
  return <Lobby onQuick={name => { quick.current = { bots: 0 }; poker.create(name) }} onCreate={(name, options) => { quick.current = null; poker.create(name, options) }} onJoin={(code, name) => { quick.current = null; poker.join(code, name) }} onReturn={poker.retry} error={poker.error} notice={poker.notice} />
}
