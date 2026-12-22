import { FILTERS } from '../../games/catalog'
import { Button } from '../../ui'
import { CompanionSlot } from '../../shell/CompanionSlot'
import type { ArcadeProps } from '../kit'
import { street } from './art/scenes'
import { waves } from './art/ui'
import { Crescent, PageTitle, Pic } from './Pic'
import { useNarrow } from './useNarrow'
import { Rails } from './Plaque'

const wideStreet = () => street(1440, 340, 2, 240)
const smallStreet = () => street(390, 200)
const wideWaves = () => waves(false)
const smallWaves = () => waves(true)

export function Arcade({ games, featured, total, filter, onFilter, onPlay }: ArcadeProps) {
  const narrow = useNarrow()
  return <div className="an-arcade">
    <header className="an-street">
      {narrow ? <Pic box="0 0 390 200" draw={smallStreet} fit="xMidYMid slice" className="an-street-art" />
        : <Pic box="-240 0 1920 340" draw={wideStreet} fit="xMidYMax slice" className="an-street-art" />}
      <div className="an-street-text">
        <PageTitle>The arcade</PageTitle>
        <p>{total} games. Play alone, against the computer or with friends.</p>
        <div className="an-filters" role="group" aria-label="Show">{FILTERS.map(item =>
          <button type="button" key={item.id} aria-pressed={filter === item.id} onClick={() => onFilter(item.id)}>{filter === item.id && <Crescent colour="#d98a1c" />}{item.label}</button>)}</div>
      </div>
    </header>
    {filter === 'all' && <section className="an-featured" aria-labelledby="featured-title">
      {narrow ? <Pic box="0 0 356 134" draw={smallWaves} fit="xMaxYMid slice" className="an-featured-art" />
        : <Pic box="0 0 1310 266" draw={wideWaves} fit="xMaxYMax slice" className="an-featured-art" />}
      <div className="an-featured-text">
        <h2 id="featured-title">{featured.name}</h2>
        <p className="an-featured-blurb">{featured.blurb}</p>
        <div className="an-featured-row">
          <Button variant="primary" size="l" icon="play" aria-label={`Play ${featured.name}`} onClick={() => onPlay(featured.id)}>Play</Button>
          <p className="an-featured-fact">{featured.fact}</p>
        </div>
      </div>
    </section>}
    <Rails games={games} onPlay={onPlay} />
    <CompanionSlot size="s" />
  </div>
}
