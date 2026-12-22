import { boxEdges, edgeBoxes, type DotsState } from '../dots-rules.ts'

export type DotsLevel = 'easy' | 'clever' | 'expert'

/** The line a computer draws for the slot whose turn it is. Call only while a line is left. */
export function chooseEdge(state: DotsState, level: DotsLevel, random: () => number = Math.random): number {
  const { n, edges } = state
  const pick = (list: number[]) => list[Math.floor(random() * list.length)]
  const open = edges.flatMap((owner, edge) => owner === null ? [edge] : [])
  const drawn = edges.map(owner => owner !== null)
  const sides = Array.from({ length: n * n }, (_, box) => boxEdges(n, box).filter(edge => drawn[edge]).length)
  const takes = open.filter(edge => edgeBoxes(n, edge).some(box => sides[box] === 3))
  const safe = open.filter(edge => edgeBoxes(n, edge).every(box => sides[box] < 2))
  // Closing two boxes at once is never worse than closing one.
  const double = takes.find(edge => edgeBoxes(n, edge).filter(box => sides[box] === 3).length === 2)

  if (level === 'easy') return takes.length && random() < .5 ? pick(takes) : pick(open)
  if (level === 'clever') return takes.length ? double ?? pick(takes) : pick(safe.length ? safe : open)

  if (takes.length) {
    const duel = state.active.filter(Boolean).length === 2
    return safe.length || !duel ? double ?? takes[0] : controlTake(n, drawn, sides, takes)
  }
  if (safe.length) return pick(safe)

  // Every line now gives something away: give the least. In a pair, the shared line stops it being handed back.
  let fewest = Infinity
  let best: number[] = []
  for (const edge of open) {
    const cost = cascade(n, drawn, sides, edge) * 2
      - (edgeBoxes(n, edge).filter(box => sides[box] === 2).length === 2 ? 1 : 0)
    if (cost < fewest) { fewest = cost; best = [] }
    if (cost === fewest) best.push(edge)
  }
  return pick(best)
}

/** How many boxes the next player could run off with after this line. */
function cascade(n: number, drawn: boolean[], sides: number[], first: number) {
  const lines = [...drawn]
  const count = [...sides]
  const queue: number[] = []
  const draw = (edge: number) => {
    lines[edge] = true
    for (const box of edgeBoxes(n, edge)) if (++count[box] === 3) queue.push(box)
  }
  let taken = 0
  draw(first)
  while (queue.length) {
    const box = queue.pop()!
    if (count[box] !== 3) continue
    taken++
    draw(boxEdges(n, box).find(edge => !lines[edge])!)
  }
  return taken
}

type Run = { boxes: number[]; lines: number[]; closed: boolean }

/** The boxes that can be eaten from one three-sided box; closed when the far end can be eaten too. */
function run(n: number, drawn: boolean[], sides: number[], start: number): Run {
  const boxes = [start]
  const lines: number[] = []
  let box = start
  let line = boxEdges(n, start).find(edge => !drawn[edge])!
  for (;;) {
    const next = edgeBoxes(n, line).find(other => other !== box)
    if (next === undefined || sides[next] < 2) return { boxes, lines: [...lines, line], closed: false }
    lines.push(line)
    boxes.push(next)
    if (sides[next] === 3) return { boxes, lines, closed: true }
    box = next
    line = boxEdges(n, next).find(edge => !drawn[edge] && edge !== line)!
  }
}

/** Whether there is a chain of 3 or more (or a loop) left elsewhere, which someone will have to open. */
function longChain(n: number, drawn: boolean[], sides: number[], skip: number[]) {
  const seen = new Set(skip)
  for (let start = 0; start < n * n; start++) {
    if (sides[start] !== 2 || seen.has(start)) continue
    seen.add(start)
    const found = [start]
    for (let i = 0; i < found.length; i++) {
      for (const edge of boxEdges(n, found[i])) {
        if (drawn[edge]) continue
        for (const next of edgeBoxes(n, edge)) if (sides[next] === 2 && !seen.has(next)) { seen.add(next); found.push(next) }
      }
    }
    if (found.length >= 3) return true
  }
  return false
}

// With no safe line left, whoever moves after the boxes runs out must open the next chain.
// So eat everything else first, then leave the last two (or four in a loop) behind if a long chain is waiting.
function controlTake(n: number, drawn: boolean[], sides: number[], takes: number[]) {
  const starts = sides.flatMap((count, box) => count === 3 ? [box] : [])
  const covered = new Set<number>()
  const runs: Run[] = []
  for (const start of starts) {
    if (covered.has(start)) continue
    const found = run(n, drawn, sides, start)
    for (const box of found.boxes) covered.add(box)
    runs.push(found)
  }
  const handout = (item: Run) => item.closed ? 4 : 2
  const spare = runs.find(item => item.boxes.length !== handout(item))
  // Keep the cheapest one (a pair rather than a loop) for last.
  const ordered = [...runs].sort((a, b) => handout(a) - handout(b))
  const eat = (item: Run) => takes.find(edge => edgeBoxes(n, edge).includes(item.boxes[0]))!
  if (spare) return eat(spare)
  if (ordered.length > 1) return eat(ordered[ordered.length - 1])
  const last = ordered[0]
  if (!longChain(n, drawn, sides, last.boxes)) return eat(last)
  return last.lines[1]
}
