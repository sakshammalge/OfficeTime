import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import type { GameSummary } from '../../games/catalog'
import type { GameId } from '../../games/ids'
import { Art } from '../Art'
import { Icon } from '../../ui'
import { cord } from './art/ui'
import { Cover } from './Cover'

// A wooden wish plaque on a cord.
export function Plaque({ game, onPlay, action }: { game: GameSummary; onPlay: (id: GameId) => void; action?: string }) {
  return <button type="button" className={`an-plaque card-${game.id}`} aria-label={`Play ${game.name}`} onClick={() => onPlay(game.id)}>
    <span className="an-plaque-roof" aria-hidden="true" />
    <Art svg={cord} className="an-cord" />
    <Cover game={game.id} />
    <span className="an-plaque-text">
      <strong>{game.name}</strong>
      <span className="an-plaque-fact">{game.fact}</span>
      {action && <span className="an-plaque-action">{action}<Icon name="chevron-down" size={16} /></span>}
    </span>
    {game.tag && <span className="an-plaque-tag">{game.tag}</span>}
  </button>
}

const columnsFor = (width: number) => width < 540 ? 2 : width < 800 ? 3 : width < 1080 ? 4 : 5

// Plaques hung from rails, a rail to each row. Rows are shared out evenly so none is left ragged;
// on a phone an odd last one lies across both columns.
export function Rails({ games, onPlay, max = 5 }: { games: GameSummary[]; onPlay: (id: GameId) => void; max?: number }) {
  const root = useRef<HTMLDivElement>(null)
  const [columns, setColumns] = useState(max)
  useLayoutEffect(() => {
    const node = root.current!
    const measure = () => { if (node.clientWidth) setColumns(Math.min(max, columnsFor(node.clientWidth))) }
    measure()
    if (!window.ResizeObserver) return
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [max])
  const wide = columns === 2 && games.length % 2 === 1 ? games[games.length - 1] : null
  const hung = wide ? games.slice(0, -1) : games
  const count = Math.ceil(hung.length / columns)
  const rows = Array.from({ length: count }, (_, row) => {
    const start = row * Math.floor(hung.length / count) + Math.min(row, hung.length % count)
    return hung.slice(start, start + Math.floor(hung.length / count) + Number(row < hung.length % count))
  })
  return <div className="an-rails" ref={root} style={{ '--columns': columns } as CSSProperties}>
    {rows.map((row, i) => <div className="an-rail" key={i}>{row.map(game => <Plaque key={game.id} game={game} onPlay={onPlay} />)}</div>)}
    {wide && <div className="an-rail an-rail-wide"><Plaque game={wide} onPlay={onPlay} /></div>}
  </div>
}
