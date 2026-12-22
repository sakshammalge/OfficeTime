// Dots and Boxes on an n by n grid of boxes. Edges are numbered horizontals first (row by row), then verticals (row by row).
export const DOTS_SIZES = { small: 3, medium: 5, large: 7 } as const
export type DotsSize = keyof typeof DOTS_SIZES
export const DOTS_SIZE_LABELS: Record<DotsSize, string> = { small: 'Small 3 \u00d7 3', medium: 'Medium 5 \u00d7 5', large: 'Large 7 \u00d7 7' }
export type DotsState = {
  n: number
  players: number               // count of slots
  edges: (number | null)[]      // the slot that drew each line
  boxes: (number | null)[]      // the slot that closed each box, row by row
  turn: number                  // a slot
  active: boolean[]             // false once a slot has left; it keeps its boxes but takes no more turns
}

export const edgeCount = (n: number) => 2 * n * (n + 1)

export function newDots(n: number, players: number, first = 0): DotsState {
  return { n, players, edges: Array(edgeCount(n)).fill(null), boxes: Array(n * n).fill(null), turn: first, active: Array(players).fill(true) }
}

/** [top, bottom, left, right] */
export function boxEdges(n: number, box: number): [number, number, number, number] {
  const row = Math.floor(box / n)
  const column = box % n
  const left = n * (n + 1) + row * (n + 1) + column
  return [row * n + column, (row + 1) * n + column, left, left + 1]
}

/** The one or two boxes an edge borders. */
export function edgeBoxes(n: number, edge: number): number[] {
  const across = n * (n + 1)
  if (edge < across) {
    const row = Math.floor(edge / n)
    const column = edge % n
    return [...(row > 0 ? [(row - 1) * n + column] : []), ...(row < n ? [row * n + column] : [])]
  }
  const row = Math.floor((edge - across) / (n + 1))
  const column = (edge - across) % (n + 1)
  return [...(column > 0 ? [row * n + column - 1] : []), ...(column < n ? [row * n + column] : [])]
}

function nextActive(state: DotsState, from: number) {
  for (let step = 1; step <= state.players; step++) {
    const slot = (from + step) % state.players
    if (state.active[slot]) return slot
  }
  return from
}

/** Draws for the slot whose turn it is. Null for a taken or unknown edge. Closing a box keeps the turn. */
export function drawLine(state: DotsState, edge: number): DotsState | null {
  if (!Number.isInteger(edge) || edge < 0 || edge >= state.edges.length || state.edges[edge] !== null) return null
  const edges = [...state.edges]
  edges[edge] = state.turn
  const boxes = [...state.boxes]
  let closed = false
  for (const box of edgeBoxes(state.n, edge)) {
    if (boxEdges(state.n, box).some(side => edges[side] === null)) continue
    boxes[box] = state.turn
    closed = true
  }
  return { ...state, edges, boxes, turn: closed ? state.turn : nextActive(state, state.turn) }
}

/** Takes a slot out of the rotation, passing the turn on if it was theirs. */
export function dropSlot(state: DotsState, slot: number): DotsState {
  const next = { ...state, active: state.active.map((on, i) => on && i !== slot) }
  return next.turn === slot ? { ...next, turn: nextActive(next, slot) } : next
}

export function dotsScores(state: DotsState): number[] {
  return Array.from({ length: state.players }, (_, slot) => state.boxes.filter(owner => owner === slot).length)
}

export const dotsOver = (state: DotsState) => state.boxes.every(owner => owner !== null)
