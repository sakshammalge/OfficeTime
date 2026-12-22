import type { CSSProperties } from 'react'
import { FILTERS } from '../../games/catalog'
import { CompanionSlot } from '../../shell/CompanionSlot'
import { Art } from '../Art'
import type { ArcadeProps } from '../kit'
import { skyline, skylineWide } from './art/covers'
import { awning } from './art/scenes'
import { Cover } from './Cover'
import { CoverCard } from './CoverCard'
import { issue, spans } from './rows'

const awningUrl = `url("data:image/svg+xml,${encodeURIComponent(awning())}")`
// Columns that divide a short list well, so a filtered shelf never leaves a hole.
const wide: Record<number, number> = { 4: 4, 5: 5, 6: 3, 7: 4 }
const middle: Record<number, number> = { 4: 4, 5: 3, 6: 3, 7: 4 }

export function Arcade({ games, featured, total, filter, onFilter, onPlay }: ArcadeProps) {
  const all = filter === 'all'
  const count = games.length
  const cols = { l: all ? 5 : wide[count] ?? 5, m: all ? 3 : middle[count] ?? 3, s: 2 }
  const rows = { l: spans(count, cols.l, all ? 4 : 0), m: spans(count, cols.m, all ? 4 : 0), s: spans(count, cols.s) }
  return <div className="h-arcade">
    <div className="h-awning" style={{ backgroundImage: awningUrl }} aria-hidden="true" />
    <header className="h-arcade-head">
      <h1 className="h-plate">The arcade</h1>
      <p>{total} games. Play alone, take on the computer or bring friends.</p>
      <div className="h-filters" role="group" aria-label="Show">{FILTERS.map(item =>
        <button type="button" key={item.id} aria-pressed={filter === item.id} onClick={() => onFilter(item.id)}>{item.label}</button>)}</div>
    </header>
    <div className="h-shelves">
      <div className={`h-grid ${all ? 'is-all' : 'is-filtered'}`} style={{ '--l': cols.l, '--m': cols.m } as CSSProperties}>
        {all && <button type="button" className="h-feature" aria-label={`Play ${featured.name}`} onClick={() => onPlay(featured.id)}>
          <span className="h-feature-head"><strong>{featured.name}</strong><span className="h-issue">No. {issue(featured.id)}</span></span>
          <span className="h-feature-art">{featured.id === 'aliens'
            ? <><Art className="h-tall" svg={skyline()} /><Art className="h-short" svg={skylineWide()} /></>
            : <Cover game={featured.id} />}</span>
          <span className="h-feature-cap">
            <span className="h-feature-text"><strong>This week's cover story</strong><span>{featured.blurb}</span><span className="h-feature-fact">{featured.fact}</span></span>
            <span className="h-pill">Play now</span>
          </span>
        </button>}
        {games.map((game, i) => <CoverCard key={game.id} game={game} onPlay={onPlay}
          style={{ '--sl': rows.l[i], '--sm': rows.m[i], '--ss': rows.s[i] } as CSSProperties} />)}
      </div>
    </div>
    <CompanionSlot size="s" />
  </div>
}
