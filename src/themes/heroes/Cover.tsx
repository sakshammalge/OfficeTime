import type { GameId } from '../../games/ids'
import { Art } from '../Art'
import { cover } from './art/covers'

export function Cover({ game, className }: { game: GameId; className?: string }) {
  return <Art className={`h-cover h-cover-${game}${className ? ` ${className}` : ''}`} svg={cover(game)} />
}
