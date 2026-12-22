import type { ReactNode } from 'react'
import { CompanionSlot } from '../../shell/CompanionSlot'
import { useKit } from '../../themes/kit'
import type { GameId } from '../ids'
import './online.css'

// The one frame around everything that comes before a room: the game's picture and a card of choices.
export function LobbyScreen({ game: id, title, intro, children }: { game: GameId; title: string; intro: string; children: ReactNode }) {
  const { Backdrop, Cover } = useKit()
  return <div className="game-content screen or-screen">
    <Backdrop game={id} scene="setup" />
    <div className="or-lobby">
      <header className="or-hero">
        <Cover game={id} className="or-cover" />
        <h2>{title}</h2>
        <p>{intro}</p>
        <CompanionSlot size="s" />
      </header>
      <div className="or-card">{children}</div>
    </div>
  </div>
}
