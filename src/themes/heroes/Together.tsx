import type { CSSProperties } from 'react'
import { CompanionSlot } from '../../shell/CompanionSlot'
import { Art } from '../Art'
import type { TogetherProps } from '../kit'
import { panelRays, together } from './art/scenes'
import { CoverCard } from './CoverCard'
import { JoinForm } from './JoinForm'
import { spans } from './rows'

export function Together({ onJoin, error, busy, games, onHost }: TogetherProps) {
  const two = spans(games.length, 2), three = spans(games.length, 3)
  return <div className="h-meet">
    <header className="h-meet-head">
      <h1 className="h-plate">Play together</h1>
      <p>Join a friend with their room code, or start a room of your own.</p>
    </header>
    <div className="h-meet-top">
      <section className="h-meet-join" aria-labelledby="h-join-title">
        <Art className="h-panel-art" svg={panelRays('#2f6bff', '#3f77ff', 'corner')} />
        <div className="h-meet-code">
          <h2 id="h-join-title">Got a room code?</h2>
          <p>Six letters and numbers from the friend who is hosting.</p>
          <JoinForm onJoin={onJoin} error={error} busy={busy} primary />
        </div>
        <Art className="h-friends" svg={together()} />
      </section>
      <aside className="h-meet-mate" aria-labelledby="h-how-title">
        <h2 id="h-how-title">How it works</h2>
        <ol>
          <li>Pick a game and start a room.</li>
          <li>Send friends the code or the link.</li>
          <li>Start when everyone is in.</li>
        </ol>
        <CompanionSlot size="m" />
      </aside>
    </div>
    <section aria-labelledby="h-host-title" className="h-host-section">
      <h2 className="h-plate" id="h-host-title">Start a room</h2>
      <div className="h-host-grid">{games.map((game, i) => <CoverCard key={game.id} game={game} onPlay={onHost}
        style={{ '--s2': two[i], '--s3': three[i] } as CSSProperties} />)}</div>
    </section>
  </div>
}
