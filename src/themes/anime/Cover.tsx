import type { GameId } from '../../games/ids'
import { art } from './art/covers'
import { Pic } from './Pic'

export function Cover({ game, className }: { game: GameId; className?: string }) {
  return <span className={`cover cover-${game} an-cover${className ? ` ${className}` : ''}`} aria-hidden="true"><Pic box="0 0 220 140" draw={art[game]} /></span>
}
