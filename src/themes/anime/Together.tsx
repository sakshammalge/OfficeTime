import { CompanionSlot } from '../../shell/CompanionSlot'
import type { TogetherProps } from '../kit'
import { platform } from './art/scenes'
import { PageTitle, Pic } from './Pic'
import { useNarrow } from './useNarrow'
import { Rails } from './Plaque'
import { JoinForm } from './JoinForm'

const wide = () => platform(1440, 836)
const small = () => platform(390, 844)

export function Together({ onJoin, error, busy, games, onHost }: TogetherProps) {
  const narrow = useNarrow()
  return <div className="an-together">
    <div className="an-station" aria-hidden="true">
      {narrow ? <Pic box="0 0 390 620" draw={small} fit="xMidYMin slice" /> : <Pic box="0 0 1440 660" draw={wide} fit="xMidYMid slice" />}
    </div>
    <header className="an-together-head">
      <PageTitle>Play together</PageTitle>
      <p>Join a friend with their room code, or start a room of your own.</p>
    </header>
    <div className="an-code">
      <section className="an-ticket" aria-labelledby="join-title">
        <h2 id="join-title">Join a room</h2>
        <p>Type the six characters your friend reads out.</p>
        <JoinForm onJoin={onJoin} error={error} busy={busy} primary />
      </section>
      <CompanionSlot size="m" />
    </div>
    <section className="an-host" aria-labelledby="host-title">
      <h2 id="host-title">Start a room</h2>
      <Rails games={games} onPlay={onHost} max={3} />
    </section>
  </div>
}
