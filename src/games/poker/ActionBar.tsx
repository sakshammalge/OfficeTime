import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { highestBet, toCall } from './preaction'
import type { PreAction, PreKind } from './preaction'
import { REACTIONS } from './protocol'
import { REACTION_TEXT } from './labels'
import type { ActionType, LegalView, ReactionId, TableView } from './protocol'


type Fmt = (n: number) => string
const presets = (table: TableView, legal: LegalView) => {
  const high = highestBet(table)
  const potAfterCall = table.potTotal + legal.callAmount
  const raiseBy = (fraction: number) => high + fraction * potAfterCall
  return table.phase === 'preflop'
    ? [['2.5x', Math.max(high, table.bigBlind) * 2.5], ['3x', Math.max(high, table.bigBlind) * 3], ['Pot', raiseBy(1)], ['All-in', legal.maxRaiseTo]] as [string, number][]
    : [['1/3', raiseBy(1 / 3)], ['1/2', raiseBy(1 / 2)], ['3/4', raiseBy(3 / 4)], ['Pot', raiseBy(1)], ['All-in', legal.maxRaiseTo]] as [string, number][]
}

const useWide = () => {
  const query = '(min-width: 900px) and (min-height: 521px)'
  const [wide, setWide] = useState(() => typeof window.matchMedia !== 'function' || window.matchMedia(query).matches)
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const list = window.matchMedia(query)
    const change = () => setWide(list.matches)
    list.addEventListener('change', change)
    return () => list.removeEventListener('change', change)
  }, [])
  return wide
}

// Fold, check/call and bet/raise in one row, as on the big sites. On a phone the sizing controls open under the Raise button.
function TurnRow({ table, legal, disabled, fmt, onAct, inputRef, open, setOpen, showKeys, free, calling }: {
  table: TableView; legal: LegalView; disabled: boolean; fmt: Fmt; onAct: (action: ActionType, to?: number) => void; inputRef: RefObject<HTMLInputElement | null>
  open: boolean; setOpen: (open: boolean) => void; showKeys: boolean; free: boolean; calling: boolean
}) {
  const wide = useWide()
  const { minRaiseTo: min, maxRaiseTo: max } = legal
  const clamp = (value: number) => Math.min(max, Math.max(min, Number.isFinite(value) ? Math.round(value) : min))
  const [text, setText] = useState(String(min))
  const [armedAmount, setArmedAmount] = useState<number | null>(null)
  const amount = clamp(Number(text))
  const verb = highestBet(table) > 0 ? 'Raise' : 'Bet'
  const set = (value: number) => { setText(String(clamp(value))); setArmedAmount(null) }
  const allIn = amount >= max
  const confirming = allIn && armedAmount === amount
  const sizing = legal.canRaise && max > min && (wide || open)
  const submit = () => {
    if (disabled) return
    if (!wide && !open && max > min) { setOpen(true); return }
    if (allIn && !confirming) { setArmedAmount(amount); return }
    onAct('raise', amount)
  }
  const step = Math.max(1, table.bigBlind)
  return <div className="pk-turnrow">
    <div className="pk-mainrow">
      <button type="button" className={`pk-button pk-big ${free ? 'pk-quiet' : 'pk-danger'}`} disabled={disabled} onClick={() => onAct('fold')}>Fold{showKeys && !free && <kbd className="pk-key" aria-hidden="true">F</kbd>}</button>
      {free ? <button type="button" className="pk-button pk-big pk-primary" disabled={disabled} onClick={() => onAct('check')}>Check{showKeys && <kbd className="pk-key" aria-hidden="true">C</kbd>}</button>
        : <button type="button" className="pk-button pk-big pk-primary" disabled={disabled} onClick={() => onAct('call')}>Call {fmt(legal.callAmount)}{calling ? ' (all-in)' : ''}{showKeys && <kbd className="pk-key" aria-hidden="true">C</kbd>}</button>}
      {legal.canRaise && <button type="button" aria-expanded={wide || max <= min ? undefined : open} className={`pk-button pk-big pk-raise-go${allIn ? ' pk-allin' : ''}`} disabled={disabled} onClick={submit}>
        {max <= min ? (confirming || armedAmount === max ? 'Confirm all-in' : `All-in ${fmt(max)}`) : confirming ? 'Confirm all-in' : !wide && !open ? <>{verb}…</> : allIn ? `All-in ${fmt(amount)}` : <>{verb} to {fmt(amount)}{showKeys && <kbd className="pk-key" aria-hidden="true">R</kbd>}</>}
      </button>}
    </div>
    {sizing && <div className="pk-raise">
      <div className="pk-presets" role="group" aria-label="Bet sizes">
        {presets(table, legal).map(([label, to]) => <button key={label} type="button" className="pk-button pk-preset" disabled={disabled} onClick={() => set(to)}>{label}</button>)}
      </div>
      <div className="pk-sizer">
        <button type="button" className="pk-button pk-step" aria-label="Decrease by one big blind" disabled={disabled} onClick={() => set(amount - step)}>−</button>
        <input type="range" aria-label={`${verb} amount`} min={min} max={max} step={1} value={amount} disabled={disabled} onChange={event => set(Number(event.target.value))} />
        <button type="button" className="pk-button pk-step" aria-label="Increase by one big blind" disabled={disabled} onClick={() => set(amount + step)}>+</button>
        <input ref={inputRef} className="pk-amount" type="number" inputMode="numeric" aria-label={`${verb} to`} min={min} max={max} value={text} disabled={disabled}
          onChange={event => { setText(event.target.value); setArmedAmount(null) }} onBlur={() => set(Number(text))}
          onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); setText(String(amount)); submit() } }} />
      </div>
    </div>}
  </div>
}

function ReactMenu({ onReact, onClose, canReact }: { onReact: (id: ReactionId) => void; onClose: () => void; canReact: boolean }) {
  return <div className="pk-react-menu" role="group" aria-label="Reactions">
    {REACTIONS.map(id => <button key={id} type="button" className="pk-button" disabled={!canReact} onClick={() => { onReact(id); onClose() }}>{REACTION_TEXT[id]}</button>)}
  </div>
}

type Props = {
  table: TableView; legal: LegalView | null; myTurn: boolean; busy: boolean; staging: boolean; folded: boolean; allIn: boolean; myBet: number; myStack: number
  fmt: Fmt; pre: PreAction | null; canPre: boolean; onPre: (kind: PreKind) => void
  onAct: (action: ActionType, to?: number) => void; onTimeBank: () => void; onShow: () => void; onReact: (id: ReactionId) => boolean
  inputRef: RefObject<HTMLInputElement | null>; raiseOpen: boolean; setRaiseOpen: (open: boolean) => void; reactOpen: boolean; setReactOpen: (open: boolean) => void; canReact: boolean; showKeys: boolean
}
export function ActionBar(p: Props) {
  const { table, legal, myTurn, busy, staging } = p
  const free = !!legal?.canCheck
  const owed = toCall(table)
  const reactButton = useRef<HTMLButtonElement>(null)
  const calling = legal && !legal.canCheck && legal.callAmount >= p.myStack
  return <div className="pk-bar" role="group" aria-label="Your actions">
    {myTurn && legal ? <TurnRow key={`${table.handId}:${table.seq}`} table={table} legal={legal} disabled={busy} fmt={p.fmt} onAct={p.onAct} inputRef={p.inputRef} open={p.raiseOpen} setOpen={p.setRaiseOpen} showKeys={p.showKeys} free={free} calling={!!calling} /> : p.canPre ? <div className="pk-prerow" role="group" aria-label="Act in advance">
      <span className="pk-prelabel">Act in advance</span>
      <button type="button" className="pk-button pk-pre" aria-pressed={p.pre?.kind === 'checkFold'} onClick={() => p.onPre('checkFold')}>Check/Fold</button>
      {owed === 0 ? <button type="button" className="pk-button pk-pre" aria-pressed={p.pre?.kind === 'check'} onClick={() => p.onPre('check')}>Check</button>
        : <button type="button" className="pk-button pk-pre" aria-pressed={p.pre?.kind === 'call'} onClick={() => p.onPre('call')}>Call {p.fmt(owed)}</button>}
    </div> : <p className="pk-barinfo">{staging ? 'Dealing out the board…' : p.folded ? 'You folded this hand.' : p.allIn ? 'You are all-in.' : table.phase === 'waiting' ? 'Waiting for the hand to start.' : table.phase === 'complete' ? 'Hand over.' : 'Waiting for the next hand.'}</p>}
    <div className="pk-utils">
      {myTurn && <button type="button" className="pk-button" disabled={busy || !table.canTimeBank} onClick={p.onTimeBank}>Extra time ({table.timeBanks})<kbd className="pk-key" aria-hidden="true">T</kbd></button>}
      {table.canShow && !staging && <button type="button" className="pk-button" disabled={busy} onClick={p.onShow}>Show cards</button>}
      <span className="pk-react-wrap">
        <button ref={reactButton} type="button" className="pk-button" aria-expanded={p.reactOpen} aria-haspopup="true" onClick={() => p.setReactOpen(!p.reactOpen)}>React</button>
        {p.reactOpen && <ReactMenu canReact={p.canReact} onReact={id => p.onReact(id)} onClose={() => { p.setReactOpen(false); reactButton.current?.focus() }} />}
      </span>
    </div>
  </div>
}
