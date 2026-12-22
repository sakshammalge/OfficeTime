import { CompanionSlot } from '../../shell/CompanionSlot'
import { Art } from '../Art'
import { JoinForm } from './JoinForm'
import type { TogetherProps } from '../kit'
import { clockArt, plantArt } from './art/places'
import { FolderGrid } from './Folder'

export function Together({ onJoin, error, busy, games, onHost }: TogetherProps) {
  return <div className="of-together">
    <header className="of-meeting">
      <Art svg={clockArt} className="of-meeting-clock" />
      <Art svg={plantArt} className="of-meeting-plant" />
      <div className="of-meeting-board">
        <h1>Play together</h1>
        <p>Join a friend with their room code, or start a room of your own.</p>
        <section aria-labelledby="of-join">
          <h2 id="of-join">Join a room</h2>
          <JoinForm onJoin={onJoin} error={error} busy={busy} primary />
        </section>
      </div>
      <div className="of-sticky of-meeting-note" aria-hidden="true">Meetings about games are still meetings. Snacks welcome.</div>
    </header>
    <div className="of-page">
      <section className="of-shelf" aria-labelledby="of-host">
        <h2 id="of-host">Start a room</h2>
        <FolderGrid games={games} most={6} onPlay={onHost} />
      </section>
      <CompanionSlot size="s" />
    </div>
  </div>
}
