import type { GameId } from '../../games/ids'
import { Art } from '../Art'
import { cover } from './art/covers'

// Drawn once each: the app re-renders several times a second and the markup must stay the same.
const drawn = new Map<GameId, string>()
export function Cover({ game, className }: { game: GameId; className?: string }) {
  let svg = drawn.get(game)
  if (!svg) drawn.set(game, svg = cover(game))
  return <Art svg={svg} className={`of-cover cover-${game}${className ? ` ${className}` : ''}`} />
}
