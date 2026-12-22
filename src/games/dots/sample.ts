import { boxEdges, edgeCount } from '../dots-rules'

// A few moves already made, so the setup shows what a board of this size looks like in play.
export function sampleBoard(n: number) {
  const edges = Array<number | null>(edgeCount(n)).fill(null)
  const boxes = Array<number | null>(n * n).fill(null)
  const claim = (box: number, owner: number) => {
    boxes[box] = owner
    for (const edge of boxEdges(n, box)) edges[edge] ??= owner
  }
  claim(n + 1, 0)
  claim(n === 3 ? 2 : 2 * n + 3, 1)
  edges[0] = 0
  edges[n * (n - 1) + 1] = 1
  edges[edgeCount(n) - 1] = 0
  edges[n * (n + 1) + n + 1 + n] = 1
  return { edges, boxes }
}
