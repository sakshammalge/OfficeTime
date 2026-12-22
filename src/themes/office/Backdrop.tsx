import { Art } from '../Art'
import type { GameId } from '../../games/ids'
import type { Scene } from '../kit'
import { clockArt, corkArt, keyboardArt, looseClips, meetingTable, mugArt, mugTopBlue, mugTopGreen, penArt, plantArt, slats, stapleArt } from './art/places'

const props: Record<Scene, [name: string, svg: string][]> = {
  play: [['slats', slats], ['clock', clockArt], ['cork', corkArt], ['plant', plantArt], ['mug', mugArt], ['stapler', stapleArt], ['keyboard', keyboardArt]],
  setup: [['slats', slats], ['mug-a', mugTopGreen], ['mug-b', mugTopBlue], ['pen', penArt], ['clips', looseClips], ['stapler', stapleArt]],
  room: [['slats', slats], ['table', meetingTable], ['clock', clockArt], ['plant', plantArt]],
  result: [['slats', slats], ['mug', mugArt], ['plant', plantArt]],
}

export function Backdrop({ game, scene }: { game: GameId; scene: Scene }) {
  return <div className={`backdrop of-backdrop of-backdrop-${scene} backdrop-${game}`} aria-hidden="true">
    <div className="of-ground" />
    {props[scene].map(([name, svg]) => <Art key={name} svg={svg} className={`of-prop-${name}`} />)}
  </div>
}
