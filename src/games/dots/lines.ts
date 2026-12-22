import { edgeBoxes } from '../dots-rules'

/** Whether the last line closed a box, so its owner goes again. */
export const closedBox = (n: number, boxes: (number | null)[], last: number | null) =>
  last !== null && edgeBoxes(n, last).some(box => boxes[box] !== null)

// Endpoints on the dot grid.
export function ends(n: number, edge: number) {
  const across = n * (n + 1)
  if (edge < across) return { flat: true, row: Math.floor(edge / n), column: edge % n }
  return { flat: false, row: Math.floor((edge - across) / (n + 1)), column: (edge - across) % (n + 1) }
}

export function edgeName(n: number, edge: number) {
  const { flat, row, column } = ends(n, edge)
  if (flat) return `Line ${row < n ? `above row ${row + 1}` : `below row ${n}`}, column ${column + 1}`
  return `Line ${column < n ? 'left' : 'right'} of row ${row + 1}, column ${Math.min(column, n - 1) + 1}`
}

/** Arrow keys: left and right run along a row, up and down step between rows of flat and upright lines. */
export function neighbour(n: number, edge: number, key: string): number {
  let { flat, row, column } = ends(n, edge)
  if (key === 'ArrowLeft') column--
  else if (key === 'ArrowRight') column++
  else if (key === 'ArrowUp') { if (flat) { row--; flat = false } else { flat = true; column = Math.min(column, n - 1) } }
  else if (key === 'ArrowDown') { if (flat) flat = false; else { flat = true; row++; column = Math.min(column, n - 1) } }
  if (row < 0 || column < 0 || row > (flat ? n : n - 1) || column > (flat ? n - 1 : n)) return edge
  return flat ? row * n + column : n * (n + 1) + row * (n + 1) + column
}

// A steady wobble per line, so it looks drawn by hand and never jumps between renders.
export const wobble = (seed: number) => ((seed * 137) % 11 - 5) * .9
