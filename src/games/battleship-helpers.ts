import { battleshipFleet, type ShipId, type ShipPlacement } from './rules'

export const coordinate = (cell: number) => `${String.fromCharCode(65 + Math.floor(cell / 10))}${cell % 10 + 1}`
export const shipName = (id: ShipId) => battleshipFleet.find(ship => ship.id === id)!.name
export const sunkIn = (fleet: readonly ShipPlacement[], shots: readonly number[]) => fleet.filter(ship => ship.cells.every(cell => shots.includes(cell)))
export const logText = (who: string, cell: number, result: { hit: boolean; sunk: ShipId | null }) =>
  `${who} ${coordinate(cell)} ${result.sunk ? `sunk ${shipName(result.sunk)}` : result.hit ? 'hit' : 'miss'}`
export function shotText(cell: number, result: { hit: boolean; sunk: ShipId | null }) {
  return `${coordinate(cell)}: ${result.hit ? result.sunk ? `Hit! ${shipName(result.sunk)} sunk!` : 'Hit!' : 'Miss.'}`
}
export function accuracy(shots: readonly number[], fleet: readonly ShipPlacement[]) {
  const hits = shots.filter(cell => fleet.some(ship => ship.cells.includes(cell))).length
  return `${shots.length ? Math.round(hits / shots.length * 100) : 0}%`
}
