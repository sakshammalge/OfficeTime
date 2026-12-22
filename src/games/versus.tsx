// What the games against somebody share: the "who you play" choice, the hand-over screen and a sound button.
import type { ReactNode, Ref } from 'react'
import { useKit } from '../themes/kit'
import { useGameBar } from '../shell/gameBar'
import { CompanionSlot } from '../shell/CompanionSlot'
import { Button } from '../ui'
import type { GameId } from './ids'
import { useFromTop } from './versus-options'
import './versus.css'

export function SoundButton({ on, toggle }: { on: boolean; toggle: () => void }) {
  return useGameBar() ? null : <Button size="s" icon={on ? 'sound-on' : 'sound-off'} aria-pressed={on} onClick={toggle}>Sound {on ? 'on' : 'off'}</Button>
}

// A card in the middle of the screen, for the moments between turns. It only ever shows what it is given.
export function Interlude({ game, className, children }: { game: GameId; className?: string; children: ReactNode }) {
  const { Backdrop } = useKit()
  useFromTop()
  return <div className={`screen vs-interlude${className ? ` ${className}` : ''}`}>
    <Backdrop game={game} scene="setup" />
    <div className="vs-card">{children}</div>
    <CompanionSlot size="m" />
  </div>
}

export function HandOver({ game, player, text, onReady, headingRef, className, children }: {
  game: GameId
  player: 0 | 1
  text: string
  onReady: () => void
  headingRef: Ref<HTMLHeadingElement>
  className?: string
  children?: ReactNode
}) {
  const { Token } = useKit()
  return <Interlude game={game} className={className}>
    <div className="vs-pass" aria-hidden="true">
      <span className={player === 0 ? 'is-next' : ''}><Token player={0} /></span>
      <svg viewBox="0 0 120 64" className={`vs-device${player === 0 ? ' is-back' : ''}`}>
        <path className="vs-arc" d="M8 30Q60-8 112 30" /><path className="vs-arrow" d="M99 27l14 4-4-14" />
        <rect className="vs-phone" x="44" y="18" width="32" height="44" rx="6" /><path className="vs-lock" d="M53 40h14v11H53zM56 40v-4a4 4 0 0 1 8 0v4" />
      </svg>
      <span className={player === 1 ? 'is-next' : ''}><Token player={1} /></span>
    </div>
    <h3 ref={headingRef} tabIndex={-1}>Pass to Player {player + 1}</h3>
    <p>{text}</p>
    {children}
    <Button variant="primary" size="l" full onClick={onReady}>I am Player {player + 1} - ready</Button>
  </Interlude>
}
