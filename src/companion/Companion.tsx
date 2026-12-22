import { useEffect, useEffectEvent, useId, useImperativeHandle, useRef, useState } from 'react'
import type { CSSProperties, FormEvent, ReactElement, ReactNode, Ref } from 'react'
import { createPortal } from 'react-dom'
import { useCompanionSlot } from '../shell/slot'
import { routeHash, useRoute } from '../lib/route'
import { Button, IconButton } from '../ui'
import { companionConfig as config } from '../../companion.config'
import { characters } from './dialogue'
import { CompanionArt } from './CompanionArt'
import { awayMessage, shortName, useCompanion } from './useCompanion'
import type { CompanionProps } from './useCompanion'

export type CompanionHandle = { openChat: () => void }

const phone = () => !!window.matchMedia?.('(max-width: 700px)').matches

export function Companion({ handle, ...props }: CompanionProps & { handle?: Ref<CompanionHandle> }) {
  const companion = useCompanion(props)
  const slot = useCompanionSlot()
  const route = useRoute()
  const { preferences, stage, connection, pending, error, storageError, open } = companion
  const character = characters[companion.character]
  const short = shortName(companion.character)
  const history = companion.currentHistory
  const [draft, setDraft] = useState('')
  const [outgoing, setOutgoing] = useState<{ text: string } | null>(null)
  const [menu, setMenu] = useState(false)
  const [greeted, setGreeted] = useState('')
  const launcher = useRef<HTMLButtonElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  const returnFocus = useRef(false)
  const panel = useRef<HTMLDivElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const panelId = useId()
  const messageId = useId()

  // The sheet covers the page on phones, so what is behind it is out of reach too.
  useEffect(() => {
    if (!open || !phone()) return
    const behind = [...document.querySelectorAll<HTMLElement>('#main, .topbar, .gamebar, .site-footer, .skip-link')].filter(node => !node.inert)
    for (const node of behind) node.inert = true
    return () => { for (const node of behind) node.inert = false }
  }, [open])
  // The tab bar stays in reach under the sheet: going somewhere, by tab or by Back, puts the sheet away.
  const at = routeHash(route)
  const leave = useEffectEvent(() => { if (open && phone()) companion.closeChat() })
  useEffect(() => { leave() }, [at])
  useEffect(() => {
    const tabs = document.querySelector('.tabbar')
    const tapped = (event: Event) => { if ((event.target as Element).closest('a')) leave() }
    tabs?.addEventListener('click', tapped)
    return () => tabs?.removeEventListener('click', tapped)
  }, [open])
  // An on-screen keyboard shrinks only the visual viewport on some phones; the sheet follows it.
  useEffect(() => {
    const view = window.visualViewport
    if (!open || !view) return
    const fit = () => {
      panel.current?.style.setProperty('--view-h', `${view.height}px`)
      panel.current?.style.setProperty('--view-top', `${view.offsetTop}px`)
    }
    fit()
    view.addEventListener('resize', fit)
    view.addEventListener('scroll', fit)
    return () => { view.removeEventListener('resize', fit); view.removeEventListener('scroll', fit) }
  }, [open])
  useEffect(() => {
    if (open) panel.current?.querySelector<HTMLElement>('[data-chat-focus]')?.focus({ preventScroll: true })
    else if (returnFocus.current) {
      returnFocus.current = false
      const target = opener.current?.isConnected ? opener.current : launcher.current
      target?.focus({ preventScroll: true })
    }
  }, [open])
  // Sending disables the box for a moment; hand it back once the answer is in.
  useEffect(() => {
    if (open && !pending && document.activeElement === document.body) input.current?.focus({ preventScroll: true })
  }, [open, pending])
  // A new chat starts at the top, where the privacy note is; a running one stays at the newest message.
  useEffect(() => {
    const node = scroller.current
    if (node) node.scrollTop = history.length || pending || error ? node.scrollHeight : 0
  }, [open, history, pending, error, connection])
  // Drafts are private to the currently visible chat, not carried across characters or handoffs.
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- Clear unsent private input when its owner or visibility changes.
    setDraft('')
    setOutgoing(null)
    setMenu(false)
  }, [companion.character, preferences.hidden, preferences.minimized, props.suppressed, props.resultOnly])

  function closeChat() {
    returnFocus.current = true
    companion.closeChat()
  }
  function openChat(from: Element | null) {
    opener.current = from instanceof HTMLElement && from !== document.body ? from : document.querySelector<HTMLElement>('.tabbar button')
    companion.toggleChat()
  }
  // The phone tab bar's Chat button, which works even while the figure itself is put away.
  useImperativeHandle(handle, () => ({
    openChat() {
      if (preferences.hidden) companion.changePreferences({ hidden: false })
      if (open) closeChat()
      else openChat(document.activeElement)
    },
  }))
  const place = (node: ReactElement) => slot ? createPortal(node, slot) : node
  if (props.suppressed) return null
  if (preferences.hidden) return place(<div className={`companion-restore${slot ? ' in-slot' : ''}`}>
    <Button icon="eye" onClick={() => companion.changePreferences({ hidden: false })}>Show desk companion</Button>
    {storageError && <p role="status">{storageError}</p>}
  </div>)

  // What the site already has to say about this character; no model is asked for it.
  const line = stage === 'packing' || stage === 'leaving' || stage === 'complete' ? character.stages[stage] :
    `${character.name} is ${character.activity[0].toLowerCase()}${character.activity.slice(1)}`
  // Once something has been said, the greeting does not come back.
  if (companion.bubble && greeted !== line) setGreeted(line)
  const greeting = slot && route.page === 'home' && !open && !preferences.muted && !props.resultOnly && greeted !== line ? line : ''
  const said = companion.bubble || greeting
  const local = config.provider !== 'gemini'
  const failed = connection === 'error'
  const status = connection === 'ready' ? (local ? 'Connected locally' : `${short} is here.`) :
    connection === 'checking' ? (local ? 'Checking the local model...' : `Looking for ${short}...`) :
      failed ? '' : local ? 'Not connected yet.' : `Looking for ${short}...`
  const trouble = failed ? error || awayMessage(companion.character) : error
  const style = { '--companion-color': character.color } as CSSProperties

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (connection !== 'ready' || !draft.trim()) return
    const mine = { text: draft }
    setOutgoing(mine)
    const sent = await companion.send(draft)
    setOutgoing(current => current === mine ? null : current)
    if (sent) setDraft('')
  }
  const bubble = (role: 'user' | 'assistant', content: ReactNode, key: string | number) =>
    <p key={key} className={`companion-turn turn-${role}`}><strong className="sr-only">{role === 'user' ? 'You' : character.name}</strong><span>{content}</span></p>

  const chat = <div className={`companion-panel${props.resultOnly ? ' result-only' : ''}`} id={panelId} ref={panel} role="dialog"
    aria-label={`${character.name}'s desk chat`} tabIndex={-1} style={style}
    onPointerDown={event => { if (menu && !(event.target as Element).closest('.companion-menu, .companion-menu-button')) setMenu(false) }}>
    <header className="companion-panel-header">
      <span className="companion-avatar"><CompanionArt character={companion.character} stage={stage} portrait /></span>
      <div className="companion-who"><h2>{character.name}</h2><p>{character.title}</p></div>
      <IconButton className="companion-menu-button" icon="settings" label="Companion settings" aria-expanded={menu} onClick={() => setMenu(value => !value)} />
      <IconButton icon="close" label="Close companion chat" onClick={closeChat} />
      {menu && <div className="companion-menu" onKeyDown={event => {
        if (event.key !== 'Escape') return
        event.stopPropagation()
        setMenu(false)
        panel.current?.querySelector<HTMLElement>('.companion-menu-button')?.focus()
      }}>
        <Button variant="ghost" full icon={preferences.muted ? 'sound-off' : 'bell'} aria-pressed={preferences.muted}
          onClick={() => companion.changePreferences({ muted: !preferences.muted })}>{preferences.muted ? 'Automatic reactions muted' : 'Mute automatic reactions'}</Button>
        <Button variant="ghost" full icon="eye-off" onClick={() => companion.changePreferences({ hidden: true })}>Hide companion</Button>
        {!props.resultOnly && <Button variant="ghost" full icon="trash" aria-label={`Clear chat with ${character.name}`}
          onClick={() => { companion.clearChat(); setDraft(''); setMenu(false) }}>Clear chat</Button>}
        <p>Your companion follows the theme. Switch theme to meet someone else.</p>
      </div>}
    </header>
    <div className="companion-conversation" ref={scroller}>
      {local ? <p className="companion-notice">A quick note: replies are written by an AI model running on this computer, so what you type is not sent to an online AI service.</p> :
        <p className="companion-notice">A quick note before you chat. Replies come from Google Gemini, which connects automatically. Your chat messages, recent public activity and countdown context are sent to Google. On the free tier, Google may use this content to improve its products. Do not enter work or private information, please. Mute automatic reactions or Hide companion stops automatic sending.</p>}
      {storageError && <p className="companion-error" role="status">{storageError}</p>}
      {props.resultOnly ? <p className="companion-private-note">Only the public match result is shared. Chat stays closed until you return to the arcade.</p> : <>
        {history.length === 0 && !pending && <div className="companion-empty">
          <h3>Say hello to {short}</h3>
          <p className="companion-activity">{line}</p>
          <p>This chat is just for you and is gone when you refresh.</p>
        </div>}
        <div className="companion-transcript" role="log" aria-label={`Chat with ${character.name}`}>
          {history.map((turn, index) => bubble(turn.role, turn.content, index))}
          {pending && outgoing && bubble('user', outgoing.text, 'outgoing')}
        </div>
      </>}
      {pending && <p className="companion-typing" role="status"><span className="sr-only">{short} is typing</span><i /><i /><i /></p>}
      {status && !pending && <p className={`companion-connection connection-${connection}`} role="status">{status}</p>}
      {trouble && <div className="companion-trouble">
        <p className="companion-error" role="alert">{trouble}</p>
      </div>}
      {(local ? connection !== 'ready' : failed) && <Button className="companion-retry" data-chat-focus icon={failed ? 'restart' : undefined}
        disabled={connection === 'checking'} onClick={() => void companion.connect()}>{failed ? 'Try again' : 'Connect locally'}</Button>}
    </div>
    {!props.resultOnly && <form className="companion-composer" onSubmit={event => void submit(event)}>
      <div className="companion-field">
        <label className="sr-only" htmlFor={messageId}>Message {character.name}</label>
        <textarea id={messageId} ref={input} data-chat-focus rows={1} maxLength={config.inputChars} value={pending ? '' : draft} disabled={pending}
          onChange={event => setDraft(event.target.value)} placeholder={`Message ${short}`}
          onKeyDown={event => {
            if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing || window.matchMedia?.('(pointer: coarse)').matches) return
            event.preventDefault()
            event.currentTarget.form?.requestSubmit()
          }} />
        {pending ? <IconButton key="cancel" variant="secondary" icon="close" label="Cancel response" onClick={companion.cancel} /> :
          <IconButton key="send" variant="primary" icon="send" label="Send message" type="submit" disabled={connection !== 'ready' || !draft.trim()} />}
      </div>
      <p className="companion-hint"><span>Avoid private information.</span>{draft.length > config.inputChars * 0.8 && <span>{draft.length}/{config.inputChars}</span>}</p>
    </form>}
  </div>

  return place(<section className={`desk-companion${slot ? ' in-slot' : ''}`} aria-label="Desk companion" style={style} onKeyDown={event => {
    if (event.key === 'Escape' && open) { event.stopPropagation(); closeChat() }
  }}>
    {/* Outside the slot, so nothing on the page can trap or clip it. */}
    {open && createPortal(chat, document.body)}
    {!open && storageError && <p className="companion-error companion-floating-error" role="status">{storageError}</p>}
    {said && <div className="companion-speech" role={companion.bubble ? 'status' : undefined}
      onMouseEnter={() => companion.holdReaction(true)} onMouseLeave={() => companion.holdReaction(false)}
      onFocus={() => companion.holdReaction(true)} onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) companion.holdReaction(false)
      }}>
      <p tabIndex={said.length > 120 ? 0 : undefined}><span className="sr-only">{character.name} says: </span><span>{said}</span></p>
      <IconButton size="s" icon="close" label="Dismiss companion reaction" onClick={() => {
        setGreeted(line)
        if (companion.bubble) companion.dismissReaction()
      }} />
    </div>}
    <button className="companion-launcher" type="button" ref={launcher} aria-label={`Chat with ${character.name}`}
      aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? panelId : undefined}
      onClick={event => { if (open) closeChat(); else openChat(event.currentTarget) }}>
      <CompanionArt character={companion.character} stage={stage} />
      <span className="companion-launcher-name">{character.name}<span aria-hidden="true">Chat</span></span>
    </button>
  </section>)
}
