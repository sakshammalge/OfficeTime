import type { GameId } from '../../games/ids'
import type { Scene } from '../kit'
import { platform, river, rooftop } from './art/scenes'
import { Pic } from './Pic'
import { useNarrow } from './useNarrow'

// Another place for each moment: the rooftop to play, the station to wait, the river to finish.
const places = {
  play: { wide: () => rooftop(1440, 836), narrow: () => rooftop(390, 788) },
  setup: { wide: () => rooftop(1440, 836), narrow: () => rooftop(390, 244) },
  room: { wide: () => platform(1440, 836), narrow: () => platform(390, 844) },
  result: { wide: () => river(1440, 836), narrow: () => river(390, 788) },
}

export function Backdrop({ game, scene }: { game: GameId; scene: Scene }) {
  const narrow = useNarrow()
  const box = !narrow ? '0 0 1440 836' : scene === 'setup' ? '0 0 390 244' : scene === 'room' ? '0 0 390 844' : '0 0 390 788'
  return <div className={`backdrop an-backdrop backdrop-${scene} backdrop-${game}`} aria-hidden="true">
    <Pic key={box + scene} box={box} draw={places[scene][narrow ? 'narrow' : 'wide']} fit="xMidYMax slice" />
  </div>
}
