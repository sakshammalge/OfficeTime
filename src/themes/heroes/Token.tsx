import { Art } from '../Art'
import { disc } from './art/discs'

export function Token({ player, symbol }: { player: number; symbol?: string }) {
  return <Art className={`token token-${player}`} svg={disc(player, symbol)} />
}
