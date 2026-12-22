import type { GameId } from '../../games/ids'
import { Art } from '../Art'
import type { Scene } from '../kit'
import { night, studio, versus } from './art/scenes'
import { portraitCss } from './portraits'

// The result draws its own splash, which depends on how the game ended.
export function Backdrop({ game, scene }: { game: GameId; scene: Scene }) {
  const art = scene === 'result' ? '' : scene === 'setup' ? studio() : scene === 'play' && game === 'fourrow' ? versus() : night()
  return <div className={`backdrop h-backdrop backdrop-${scene} backdrop-${game}`} aria-hidden="true">{art && <Art svg={art} />}{scene === 'play' && game === 'fourrow' && <style>{portraitCss}</style>}</div>
}
