import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { FinishClock } from '../shared'
import { clearTableParam } from './display'
import { useCountdownMs, useRunout } from './hooks'
import { PlayersPanel, RankingsPanel, RecentPanel, SettingsPanel, SidePanel } from './Panels'
import type { PanelId } from './Panels'
import { formatAmount, usePrefs } from './prefs'
import type { ReactionId, SeatView, TableView } from './protocol'
import { remember, summarize } from './recent'
import type { RecentHand } from './recent'
import { createSound } from './sound'
import type { Sound } from './sound'
import { Stage } from './Stage'
import type { Bubble } from './Stage'
import { TopBar } from './TopBar'
import { usePreAction } from './usePreAction'
import type { usePokerTable } from './usePokerTable'
import { REACTION_TEXT } from './labels'

type Api = ReturnType<typeof usePokerTable>
type Props = { table: TableView; status: string; error: string; busy: boolean; api: Api; finish?: FinishClock; onExit: () => void; onTurn?: (yourTurn: boolean) => void; bubbles: Bubble[] }

export function TableScreen({ table, status, error, busy, api, finish, onExit, onTurn, bubbles }: Props) {
  const { act, command, react, leave, retry } = api
  const [prefs, setPref] = usePrefs()
  const { view, staging } = useRunout(table)
  const you = table.you
  const mine = you !== null ? view.seats[you] : null
  const [panel, setPanel] = useState<PanelId | null>(null)
  const [reactOpen, setReactOpen] = useState(false)
  const [canReact, setCanReact] = useState(true)
  const [raiseKey, setRaiseKey] = useState<string | null>(null)
  const [focusRaise, setFocusRaise] = useState(0)
  const [copy, setCopy] = useState<string>('')
  const [recents, setRecents] = useState<RecentHand[]>([])
  const [recorded, setRecorded] = useState<number | null>(null)
  const layer = useRef<HTMLDivElement>(null)
  const raiseInput = useRef<HTMLInputElement>(null)
  const linkField = useRef<HTMLInputElement>(null)
  const sound = useRef<Sound | null>(null)
  const link = `${window.location.origin}${window.location.pathname}?table=${table.code}`
  const fmt = useMemo(() => (amount: number) => formatAmount(amount, table.bigBlind, prefs.bigBlinds), [table.bigBlind, prefs.bigBlinds])
  const ringLeft = useCountdownMs(view.turnMsLeft, table)
  const nextMs = useCountdownMs(view.nextHandMs, table)
  const nextSecs = nextMs === null ? null : Math.ceil(nextMs / 1000)
  const myTurn = !staging && you !== null && table.turn === you && table.legal !== null && status === 'live'
  const legal = table.legal
  const preAction = usePreAction(table, status, staging, act, busy)

  // Hold the result back until a run-out has finished, then remember it for the Recent hands panel.
  const finishedHand = !staging && table.result ? table.result.handId : null
  if (finishedHand !== null && finishedHand !== recorded) {
    setRecorded(finishedHand)
    const entry = summarize(table)
    if (entry) setRecents(list => remember(list, entry))
  }

  const announcement = useMemo(() => {
    if (staging) return ''
    if (table.phase === 'complete' && table.result) return table.result.pots.flatMap(pot => pot.winners.map(winner => `${winner.name} wins ${winner.amount}${winner.hand ? ` with ${winner.hand}` : ''}.`)).join(' ')
    if (table.phase === 'waiting' || table.turn === null) return ''
    if (table.turn === you && table.legal) return `Your turn. ${table.legal.canCheck ? 'You can check.' : `${table.legal.callAmount} to call.`}`
    return `${table.seats[table.turn]?.name ?? 'Someone'}'s turn.`
  }, [staging, table.phase, table.handId, table.seq, table.turn]) // oxlint-disable-line react/exhaustive-deps -- announce once per turn or result, not on every state message
  const shownBubbles = prefs.muteReactions ? [] : bubbles
  const latest = shownBubbles[shownBubbles.length - 1]
  const said = latest ? `${table.seats[latest.seat]?.name ?? 'Someone'}: ${REACTION_TEXT[latest.id]}.` : ''

  // The table is a full-screen layer: the page behind it is inert and does not scroll.
  useEffect(() => {
    const root = document.getElementById('root')
    root?.setAttribute('inert', '')
    document.documentElement.classList.add('pk-locked')
    layer.current?.focus()
    return () => { root?.removeAttribute('inert'); document.documentElement.classList.remove('pk-locked') }
  }, [])
  useEffect(() => { onTurn?.(myTurn); return () => onTurn?.(false) }, [myTurn, onTurn])
  useEffect(() => () => { sound.current?.close(); sound.current = null }, [])

  // Sound cues. They follow what is visible, so a run-out stays a surprise until it is dealt.
  const before = useRef({ turn: false, board: view.board.length, pot: view.potTotal, won: finishedHand })
  useEffect(() => {
    const was = before.current
    const play = (cue: Parameters<Sound['play']>[0]) => { if (prefs.sound) { sound.current ??= createSound(); sound.current.play(cue) } }
    if (myTurn && !was.turn) play('turn')
    if (view.board.length > was.board) play('card')
    else if (view.potTotal > was.pot) play('chips')
    if (finishedHand !== null && finishedHand !== was.won && table.result?.pots.some(pot => pot.winners.some(winner => winner.seat === you))) play('win')
    before.current = { turn: myTurn, board: view.board.length, pot: view.potTotal, won: finishedHand }
  }, [myTurn, view.board.length, view.potTotal, finishedHand, prefs.sound, table.result, you])

  useEffect(() => { if (focusRaise > 0) { raiseInput.current?.focus(); raiseInput.current?.select() } }, [focusRaise])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return
      const target = event.target as HTMLElement | null
      if ((target instanceof Element && target.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')) || panel) return
      if (!myTurn || busy || !legal) return
      const key = event.key.toLowerCase()
      if (key === 'f' && !legal.canCheck) { event.preventDefault(); act('fold') }
      else if (key === 'c') { event.preventDefault(); act(legal.canCheck ? 'check' : 'call') }
      else if (key === 'r' && legal.canRaise) { event.preventDefault(); setRaiseKey(`${table.handId}:${table.seq}`); setFocusRaise(count => count + 1) }
      else if (key === 't' && table.canTimeBank) { event.preventDefault(); command({ type: 'timeBank', handId: table.handId, seq: table.seq }) }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [myTurn, busy, legal, panel, act, command, table.canTimeBank, table.handId, table.seq])

  async function copyLink() {
    try { await navigator.clipboard.writeText(link); setCopy('Link copied.') } catch { setCopy('Copy this link:'); setTimeout(() => linkField.current?.select(), 0) }
  }
  function doLeave() { if (window.confirm('Leave this table? Your seat and chips will be given up.')) { leave(); clearTableParam() } }
  function remove(seat: SeatView) {
    if (!seat.isBot && !window.confirm(`Remove ${seat.name} from the table?`)) return
    command({ type: 'removeSeat', seat: seat.seat })
  }
  function sendReaction(id: ReactionId) {
    sound.current?.unlock()
    if (!react(id)) return false
    setCanReact(false)
    setTimeout(() => setCanReact(true), 2000)
    return true
  }
  const roster = table.seats.flatMap(seat => seat ? [seat] : [])
  const copyNote = copy && <>{copy}{copy.startsWith('Copy') && <input ref={linkField} readOnly aria-label="Table link" value={link} onFocus={event => event.target.select()} />}<button type="button" className="pk-button" onClick={() => setCopy('')}>Dismiss</button></>

  return createPortal(<div ref={layer} className={`pk-layer${prefs.fourColor ? ' pk-fourcolor' : ''}`} role="region" aria-label="Poker table" tabIndex={-1}
    onKeyDown={event => { if (event.key === 'Escape' && !panel && reactOpen) { setReactOpen(false) } }}>
    <div className="pk-sr pk-live" role="status" aria-live="polite" aria-atomic="true">{said || announcement}</div>
    <div className="pk-main" inert={panel !== null}>
      <TopBar code={table.code} blinds={`Blinds ${fmt(table.smallBlind)}/${fmt(table.bigBlind)}`} finish={finish} copy={copyNote} onCopy={() => void copyLink()} onSettings={() => setPanel('settings')} onLeave={doLeave} onExit={onExit} settingsOpen={panel !== null} />
      {status === 'reconnecting' && <p className="pk-banner-row" role="status">Reconnecting&hellip; your seat is held.</p>}
      {status === 'replaced' && <p className="pk-banner-row" role="alert">This seat is open in another window. <button type="button" className="pk-button" onClick={retry}>Take it back here</button></p>}
      {status === 'failed' && <p className="pk-banner-row" role="alert">{error || 'The connection stopped.'} <button type="button" className="pk-button" onClick={retry}>Retry</button></p>}
      {status === 'live' && error && <p className="pk-banner-row" role="alert">{error}</p>}
      <Stage table={table} view={view} staging={staging} busy={busy} fmt={fmt} ringLeftMs={ringLeft} bubbles={shownBubbles} nextSecs={nextSecs}
        onStart={() => command({ type: 'start' })} onAddBot={() => command({ type: 'addBot' })} onRebuy={() => command({ type: 'rebuy' })} onSitOut={value => command({ type: 'sitOut', value })} onCopy={() => void copyLink()}
        bar={{ legal: myTurn ? legal : null, myTurn, busy, staging, folded: !!mine?.folded, allIn: !!mine?.allIn, myBet: mine?.bet ?? 0, myStack: mine?.stack ?? 0, fmt, pre: preAction.pre, canPre: preAction.available, onPre: preAction.toggle,
          onAct: act, onTimeBank: () => command({ type: 'timeBank', handId: table.handId, seq: table.seq }), onShow: () => command({ type: 'show', handId: table.handId }), onReact: sendReaction,
          inputRef: raiseInput, raiseOpen: raiseKey === `${table.handId}:${table.seq}`, setRaiseOpen: open => setRaiseKey(open ? `${table.handId}:${table.seq}` : null), reactOpen, setReactOpen, canReact: canReact && status === 'live', showKeys: true }} />
    </div>
    {panel && <SidePanel panel={panel} onPanel={setPanel} onClose={() => setPanel(null)}>
      {panel === 'hands' && <RecentPanel hands={recents} fmt={fmt} />}
      {panel === 'rankings' && <RankingsPanel />}
      {panel === 'settings' && <SettingsPanel prefs={prefs} onPref={(key, value) => { if (key === 'sound' && value) { sound.current ??= createSound(); sound.current.unlock() } setPref(key, value) }} />}
      {panel === 'players' && <PlayersPanel table={table} seats={roster} fmt={fmt} busy={busy} onAddBot={() => command({ type: 'addBot' })} onRemove={remove} onStart={() => command({ type: 'start' })}
        onSitOut={() => command({ type: 'sitOut', value: !mine?.sittingOut })} onCopy={() => void copyLink()} sittingOut={!!mine?.sittingOut} />}
    </SidePanel>}
  </div>, document.body)
}
