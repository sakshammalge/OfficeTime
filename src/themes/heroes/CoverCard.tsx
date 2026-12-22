import type { CSSProperties } from 'react'
import type { GameId } from '../../games/ids'
import type { GameSummary } from '../../games/catalog'
import { Cover } from './Cover'
import { issue } from './rows'

const yellow = ['#ffd23f', '#0b1020'], paper = ['#fff6e0', '#0b1020'], cobalt = ['#2f6bff', '#fff'], red = ['#c8232c', '#fff'], navy = ['#142445', '#fff6e0']
const mastheads: Record<GameId, string[]> = {
  memory: yellow, snake: paper, '2048': cobalt, reaction: red, typing: paper, tictactoe: yellow, stopwatch: paper, bollywood: red,
  hangman: navy, battleship: paper, bricks: yellow, aliens: navy, maze: red, fourrow: cobalt, dots: paper, poker: yellow,
}
export function CoverCard({ game, onPlay, style }: { game: GameSummary; onPlay: (id: GameId) => void; style?: CSSProperties }) {
  const [background, color] = mastheads[game.id]
  return <button type="button" className={`h-card card-${game.id}`} style={{ ...style, '--len': Math.max(game.name.length, 7) } as CSSProperties} aria-label={`Play ${game.name}`} onClick={() => onPlay(game.id)}>
    <span className="h-mast" style={{ background, color }}><strong>{game.name}</strong><span className="h-issue">No. {issue(game.id)}</span></span>
    <span className="h-card-art"><Cover game={game.id} />{game.tag && <span className="h-tag">{game.tag}</span>}</span>
    <span className="h-fact">{game.fact}</span>
  </button>
}
