import { useCallback, useContext, useId, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Button, Icon, IconButton } from '../ui'
import type { FinishClock } from '../games/shared'
import { Countdown } from './Countdown'
import { GameBarContext, SiteBarsContext } from './gameBar'
import type { BarSound } from './gameBar'

export function GameBar({ name, onBack, onRestart, finish, children }: {
  name: string
  onBack: () => void
  onRestart?: () => void
  finish?: FinishClock // left out in Inner Clock, which shows no countdown anywhere
  children: ReactNode
}) {
  const [helpHost, setHelpHost] = useState<HTMLElement | null>(null)
  const [helps, setHelps] = useState(0)
  const [sound, setSound] = useState<BarSound | null>(null)
  const [lobbies, setLobbies] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useId()
  const siteBars = useContext(SiteBarsContext)
  const addHelp = useCallback(() => { setHelps(n => n + 1); return () => setHelps(n => n - 1) }, [])
  const addSound = useCallback((next: BarSound) => { setSound(next); return () => setSound(current => current === next ? null : current) }, [])
  const addLobby = useCallback(() => { setLobbies(n => n + 1); return () => setLobbies(n => n - 1) }, [])
  const api = useMemo(() => ({ helpHost, addHelp, addSound, addLobby }), [helpHost, addHelp, addSound, addLobby])
  // Older browsers and jsdom have no showModal; the open attribute still shows the text.
  const open = () => { const node = dialog.current; if (node?.showModal) node.showModal(); else node?.setAttribute('open', '') }
  const close = () => { const node = dialog.current; if (node?.close) node.close(); else node?.removeAttribute('open') }
  return <GameBarContext value={api}>
    {lobbies > 0 && siteBars ? siteBars : <header className="gamebar">
      <Button className="gamebar-back" icon="arrow-left" onClick={onBack}><span className="sr-only">Back to arcade</span><span aria-hidden="true">Arcade</span></Button>
      <h1 className="gamebar-name">{name}</h1>
      <div className="gamebar-end">
        {finish?.hasTimer && <Countdown parts={finish.parts} completed={finish.completed} />}
        {onRestart && <Button className="gamebar-restart" icon="restart" title="Restart" onClick={onRestart}><span>Restart</span></Button>}
        {sound && <IconButton className="gamebar-sound" icon={sound.on ? 'sound-on' : 'sound-off'} label={sound.on ? 'Sound on' : 'Sound off'} aria-pressed={sound.on} onClick={sound.toggle} />}
        {helps > 0 && <IconButton className="gamebar-help" icon="help" label="How to play" aria-haspopup="dialog" onClick={open} />}
      </div>
    </header>}
    {children}
    <dialog className="help-dialog" ref={dialog} aria-labelledby={heading} onClick={event => { if (event.target === event.currentTarget) close() }}>
      <div className="help-sheet">
        <header><h2 id={heading}>How to play {name}</h2><button type="button" className="help-close" aria-label="Close help" onClick={close}><Icon name="close" /></button></header>
        <div className="help-body game-rules" ref={setHelpHost} />
      </div>
    </dialog>
  </GameBarContext>
}
