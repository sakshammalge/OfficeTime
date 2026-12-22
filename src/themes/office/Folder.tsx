import type { CSSProperties } from 'react'
import type { GameSummary } from '../../games/catalog'
import type { GameId } from '../../games/ids'
import { Art } from '../Art'
import { paperclipArt } from './art/places'
import { Cover } from './Cover'

// How many cards share the row of each card, so that every row is full.
function rows(count: number, most: number) {
  const n = Math.ceil(count / most)
  return Array.from({ length: n }, (_, row) => Math.floor(count / n) + Number(row < count % n)).flatMap(size => Array<number>(size).fill(size))
}

export function FolderGrid({ games, most, onPlay }: { games: GameSummary[]; most: number; onPlay: (id: GameId) => void }) {
  const wide = rows(games.length, most)
  const mid = rows(games.length, games.length % 4 === 0 || games.length === 7 ? 4 : 3)
  const narrow = rows(games.length, 2)
  return <div className="of-folders">{games.map((game, i) =>
    <button type="button" key={game.id} className={`of-folder${game.tag ? ' is-tagged' : ''}${narrow[i] === 1 ? ' is-row' : ''}`} aria-label={`Play ${game.name}`} onClick={() => onPlay(game.id)}
      style={{ '--wide': wide[i], '--mid': mid[i], '--narrow': narrow[i] } as CSSProperties}>
      <span className={`of-tab of-tab-${i % 3}`}>{game.tag}</span>
      <span className="of-folder-body">
        <span className="of-photo"><Cover game={game.id} /></span>
        <span className="of-folder-text"><strong>{game.name}</strong><span>{game.fact}</span></span>
      </span>
      {game.tag && <Art svg={paperclipArt} className="of-clip" />}
    </button>)}</div>
}
