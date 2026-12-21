import { useEffect, useId, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { companionConfig as config, providerLabel } from '../../companion.config'
import { characters, isCharacter } from './dialogue'
import { CompanionArt } from './CompanionArt'
import { useCompanion } from './useCompanion'
import type { CompanionProps } from './useCompanion'
import './companion.css'

export function Companion(props: CompanionProps) {
  const companion = useCompanion(props)
  const { preferences, stage, connection, pending, error, quietError, storageError } = companion
  const character = characters[preferences.character]
  const [draft, setDraft] = useState('')
  const launcher = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const panelId = useId()
  const headingId = useId()
  useEffect(() => {
    if (companion.open) panel.current?.querySelector<HTMLElement>('[data-chat-focus]')?.focus({ preventScroll: true })
  }, [companion.open])
  // Drafts are private to the currently visible chat, not carried across characters or handoffs.
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- Clear unsent private input when its owner or visibility changes.
    setDraft('')
  }, [preferences.character, preferences.hidden, preferences.minimized, props.suppressed, props.resultOnly])
  function closeChat() {
    companion.closeChat()
    launcher.current?.focus({ preventScroll: true })
  }
  if (props.suppressed) return null
  if (preferences.hidden) return <div className="companion-restore">
    <button className="text-button" onClick={() => companion.changePreferences({ hidden: false })}>Show desk companion</button>
    {storageError && <p role="status">{storageError}</p>}
  </div>
  const activity = stage === 'packing' ? 'Packing a little bag for the finish line.' :
    stage === 'leaving' ? 'Bag ready. Your finish time is getting closer.' :
      stage === 'complete' ? 'Your chosen finish time is here. Enjoy your next chapter.' : character.activity
  const gemini = config.provider === 'gemini'
  const status = connection === 'ready' ? (gemini ? 'Connected to Gemini' : 'Connected locally') :
    connection === 'checking' ? (gemini ? 'Connecting to Gemini...' : 'Checking local model...') :
      connection === 'error' ? (gemini ? 'Gemini needs attention' : 'Local AI needs attention') : gemini ? 'Connecting to Gemini...' : 'AI not connected'
  const label = gemini ? 'GEMINI' : 'LOCAL AI'
  const style = { '--companion-color': character.color } as CSSProperties
  const speech = companion.bubble && <div className="companion-speech" role="status"
    onMouseEnter={() => companion.holdReaction(true)} onMouseLeave={() => companion.holdReaction(false)}
    onFocus={() => companion.holdReaction(true)} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) companion.holdReaction(false)
    }}>
    <div className="companion-speech-heading"><small>{character.name} / {companion.bubbleKind === 'commentary' ? `${label} · ROOTING FOR THE COMPUTER` : `${label} REACTION`}</small><button aria-label="Dismiss companion reaction" onClick={companion.dismissReaction}>Dismiss</button></div>
    <p>{companion.bubble}</p>
  </div>
  return <section className="desk-companion" aria-label="Desk companion" style={style} onKeyDown={event => {
    if (event.key === 'Escape' && companion.open) { event.stopPropagation(); closeChat() }
  }}>
    {companion.open ? <div className="companion-panel" id={panelId} ref={panel} role="dialog" aria-labelledby={headingId}>
      <header className="companion-panel-header">
        <div><h2 id={headingId}>{character.name}'s desk chat</h2><p>{character.title}</p></div>
        <button type="button" aria-label="Close companion chat" title="Minimize chat (Escape)" onClick={closeChat}>Close</button>
      </header>
      <div className="companion-panel-content">
        <details className="companion-settings">
          <summary>Character &amp; settings</summary>
          <div className="companion-controls">
            <label className="companion-select">Your companion
              <select value={preferences.character} onChange={event => {
                if (isCharacter(event.target.value)) companion.changePreferences({ character: event.target.value })
              }}>{Object.entries(characters).map(([id, value]) => <option value={id} key={id}>{value.name} - {value.title}</option>)}</select>
            </label>
            <p className="companion-activity">{activity} {character.detail}</p>
            <div className="companion-buttons">
              <button onClick={() => companion.changePreferences({ hidden: true })}>Hide companion</button>
              <button aria-pressed={preferences.muted} onClick={() => companion.changePreferences({ muted: !preferences.muted })}>{preferences.muted ? 'Automatic reactions muted' : 'Mute automatic reactions'}</button>
            </div>
          </div>
        </details>
        {storageError && <p className="companion-error" role="status">{storageError}</p>}
        {error && <p className="companion-error" role="alert">{error}</p>}
        <div className="companion-connect">
          <p className={`companion-connection connection-${connection}`} role="status">{pending ? (gemini ? 'Thinking...' : 'Thinking locally...') : companion.reviewing ? 'Considering recent activity...' : status}</p>
          {(gemini ? connection === 'error' : connection !== 'ready') && <button data-chat-focus disabled={connection === 'checking'} onClick={() => void companion.connect()}>{connection === 'error' ? 'Retry connection' : 'Connect locally'}</button>}
          {gemini && <p className="companion-notice">Gemini connects automatically. Your chat messages, recent public activity and countdown context are sent to Google. On the free tier, Google may use this content to improve its products. Do not enter work or private information. Mute automatic reactions or Hide companion stops automatic sending.</p>}
        </div>
        {!props.resultOnly ? <div className="companion-chat">
          <div className="companion-chat-heading"><p>Session-only, just for you.</p><button onClick={() => { companion.clearChat(); setDraft('') }}>Clear chat with {character.name}</button></div>
          <div className="companion-transcript" role="log" aria-label={`Chat with ${character.name}`}>
            {companion.currentHistory.length === 0 && <p className="companion-empty">Say hello or share a thought. Each character keeps a separate chat that disappears on refresh.</p>}
            {companion.currentHistory.map((turn, index) => <p key={index} className={`companion-turn turn-${turn.role}`}><strong>{turn.role === 'user' ? 'You' : `${character.name} / ${providerLabel}`}</strong><span>{turn.content}</span></p>)}
          </div>
          <form onSubmit={async event => { event.preventDefault(); if (await companion.send(draft)) setDraft('') }}>
            <label htmlFor="companion-message">Message {character.name}<textarea id="companion-message" data-chat-focus rows={2} maxLength={config.inputChars} value={draft} disabled={pending} onChange={event => setDraft(event.target.value)} placeholder="A small thought is plenty." /></label>
            <div className="companion-send-row"><small>{draft.length}/{config.inputChars} · Avoid private information.</small>
              {pending ? <button type="button" onClick={companion.cancel}>Cancel response</button> : <button className="companion-primary" disabled={connection !== 'ready' || !draft.trim()} type="submit">Send message</button>}
            </div>
          </form>
        </div> : <p className="companion-private-note">Only the public match result is shared. Chat stays closed until you return to the arcade.</p>}
      </div>
    </div> : <>
      {error && !quietError && <p className="companion-error companion-floating-error" role="alert">{error}</p>}
      {storageError && <p className="companion-error companion-floating-error" role="status">{storageError}</p>}
    </>}
    {speech}
    <button className="companion-launcher" type="button" ref={launcher} aria-label={`Chat with ${character.name}`}
      aria-haspopup="dialog" aria-expanded={companion.open} aria-controls={companion.open ? panelId : undefined}
      onClick={() => { if (companion.open) closeChat(); else companion.toggleChat() }}>
      <CompanionArt character={preferences.character} stage={stage} />
      <span className="companion-launcher-name">{character.name}<span aria-hidden="true">Chat</span></span>
    </button>
  </section>
}
