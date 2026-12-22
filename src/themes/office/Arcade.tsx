import { FILTERS } from '../../games/catalog'
import type { GameCategory } from '../../games/catalog'
import { CompanionSlot } from '../../shell/CompanionSlot'
import { Icon } from '../../ui'
import { Art } from '../Art'
import type { ArcadeProps } from '../kit'
import { breakroom, paperclipArt } from './art/places'
import { featuredArt } from './art/covers'
import { FolderGrid } from './Folder'

const shelves: [GameCategory, string][] = [['quick', 'Quick solo'], ['puzzle', 'Puzzles'], ['versus', 'Versus']]

export function Arcade({ games, featured, total, filter, onFilter, onPlay }: ArcadeProps) {
  return <div className="of-arcade">
    <header className="of-masthead">
      <div className="of-masthead-text"><h1>The arcade</h1><p>Attendance is optional. Snacks are not.</p></div>
      <Art svg={breakroom} className="of-masthead-art" />
    </header>
    <div className="of-page">
      <div className="of-toolbar">
        <div className="of-filters" role="group" aria-label="Show">{FILTERS.map(item =>
          <button type="button" key={item.id} aria-pressed={filter === item.id} onClick={() => onFilter(item.id)}>{item.label}</button>)}</div>
        <p>{filter === 'all' ? `${total} games` : `${games.length} of ${total} games`}</p>
      </div>
      {filter === 'all' && <button type="button" className="of-featured" aria-label={`Play ${featured.name}`} onClick={() => onPlay(featured.id)}>
        <span className="of-featured-tab">Featured game</span>
        <span className="of-featured-body">
          <span className="of-photo"><Art svg={featuredArt} className="of-cover" /></span>
          <span className="of-featured-info">
            <strong>{featured.name}</strong>
            <span className="of-featured-blurb">The quarterly invasion has reached the cubicles. {featured.blurb}</span>
            <span className="of-featured-foot">
              <span className="of-featured-fact">{featured.tag ?? featured.fact}</span>
              <span className="of-key is-primary"><Icon name="play" size={18} /><span>Play<span className="of-key-more"> {featured.name}</span></span></span>
            </span>
          </span>
        </span>
        <Art svg={paperclipArt} className="of-clip" />
      </button>}
      {filter === 'all' ? shelves.map(([id, label]) => <section className="of-shelf" key={id} aria-labelledby={`of-shelf-${id}`}>
        <h2 id={`of-shelf-${id}`}>{label}</h2>
        <FolderGrid games={games.filter(game => game.category === id)} most={6} onPlay={onPlay} />
      </section>) : <FolderGrid games={games} most={games.length === 6 ? 3 : games.length === 7 ? 4 : games.length} onPlay={onPlay} />}
      <CompanionSlot size="s" />
    </div>
  </div>
}
