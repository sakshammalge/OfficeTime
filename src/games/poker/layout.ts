// Pure geometry for the oval table. Every box is in pixels inside the felt area (top-left origin).
export type Box = { x: number; y: number; w: number; h: number }
export type Density = 'lg' | 'md' | 'sm' | 'xs'
export type Metrics = { density: Density; podW: number; podH: number; avatar: number; boardW: number; boardH: number; handW: number; handH: number; betW: number; betH: number; potW: number; potH: number; statusW: number; statusH: number; gap: number }
export type Slot = { index: number; pod: Box; bet: Box }
export type TableLayout = { width: number; height: number; metrics: Metrics; slots: Slot[]; board: Box; pot: Box; status: Box; hand: Box }

const make = (density: Density, podW: number, podH: number, avatar: number, boardW: number, handW: number, betW: number, betH: number, statusW: number, statusH: number, gap: number): Metrics =>
  ({ density, podW, podH, avatar, boardW, boardH: Math.round(boardW * 1.4), handW, handH: Math.round(handW * 1.4), betW, betH, potW: Math.max(110, betW + 40), potH: betH + 14, statusW, statusH, gap })
export const METRICS: Record<Density, Metrics> = {
  lg: make('lg', 196, 74, 46, 62, 56, 74, 28, 330, 50, 6),
  md: make('md', 164, 70, 40, 50, 48, 64, 26, 270, 46, 5),
  sm: make('sm', 86, 62, 26, 44, 40, 58, 24, 180, 40, 3),
  xs: make('xs', 104, 44, 24, 28, 24, 52, 20, 170, 28, 3),
}

export const SEAT_COUNT = 8
const overlap = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
const inside = (box: Box, w: number, h: number) => box.x >= 0 && box.y >= 0 && box.x + box.w <= w + 0.5 && box.y + box.h <= h + 0.5
const centered = (cx: number, cy: number, w: number, h: number): Box => ({ x: Math.round(cx - w / 2), y: Math.round(cy - h / 2), w, h })

// Slot 0 is you at the bottom; slots then run clockwise (bottom, left, top, right), the true order of the seats at the table.
export function slotAngle(index: number) { return index * (2 * Math.PI) / SEAT_COUNT }

export function layoutFor(width: number, height: number, metrics: Metrics): TableLayout {
  const { podW, podH, boardW, boardH, handW, handH, betW, betH, potW, potH, statusW, statusH, gap } = metrics
  const cx = width / 2
  const cy = height / 2
  const pad = 3
  const rx = Math.max(0, width / 2 - podW / 2 - pad)
  const ry = Math.max(0, height / 2 - podH / 2 - pad)
  const pods = Array.from({ length: SEAT_COUNT }, (_, index) => {
    const angle = slotAngle(index)
    return centered(cx - rx * Math.sin(angle), cy + ry * Math.cos(angle), podW, podH)
  })
  const rowW = 5 * boardW + 4 * gap
  const centreTop = cy - (potH + gap + boardH + gap + statusH) / 2 - Math.min(14, height * 0.03)
  const pot = centered(cx, centreTop + potH / 2, potW, potH)
  const board: Box = { x: Math.round(cx - rowW / 2), y: Math.round(centreTop + potH + gap), w: rowW, h: boardH }
  const status = centered(cx, board.y + boardH + gap + statusH / 2, statusW, statusH)
  const handBoxH = handH + 16
  const hand = centered(cx, pods[0].y - gap - handBoxH / 2, Math.max(112, 2 * handW + gap), handBoxH)
  const reserved = [pot, board, status, hand]
  const placed: Box[] = []
  const slots = pods.map((pod, index): Slot => {
    const pcx = pod.x + podW / 2
    const pcy = pod.y + podH / 2
    const options: Box[] = []
    if (index === 0) {
      options.push(centered(cx, hand.y - gap - betH / 2, betW, betH), centered(hand.x - gap - betW / 2, hand.y + hand.h / 2, betW, betH), centered(hand.x + hand.w + gap + betW / 2, hand.y + hand.h / 2, betW, betH),
        centered(pod.x - gap - betW / 2, pcy, betW, betH), centered(pod.x + podW + gap + betW / 2, pcy, betW, betH))
    } else {
      const dx = cx - pcx
      const dy = cy - pcy
      const length = Math.hypot(dx, dy) || 1
      const ux = dx / length
      const uy = dy / length
      const exit = (w: number, h: number) => Math.min(ux === 0 ? Infinity : w / 2 / Math.abs(ux), uy === 0 ? Infinity : h / 2 / Math.abs(uy))
      const t = exit(podW, podH) + exit(betW, betH) + gap
      options.push(centered(pcx + ux * t, pcy + uy * t, betW, betH))
      options.push(centered(pcx, pod.y + (dy > 0 ? podH + gap + betH / 2 : -gap - betH / 2), betW, betH))
      options.push(centered(pcx, pod.y + (dy > 0 ? -gap - betH / 2 : podH + gap + betH / 2), betW, betH))
      options.push(centered(pcx + (dx > 0 ? podW / 2 + gap + betW / 2 : -podW / 2 - gap - betW / 2), pcy, betW, betH))
    }
    const free = (box: Box) => inside(box, width, height) && ![...reserved, ...pods, ...placed].some(other => overlap(box, other))
    const bet = options.find(free) ?? options[0]
    placed.push(bet)
    return { index, pod, bet }
  })
  return { width, height, metrics, slots, board, pot, status, hand }
}

export type Overlap = [string, string]
export function findOverlaps(layout: TableLayout): Overlap[] {
  const named: [string, Box][] = [['board', layout.board], ['pot', layout.pot], ['status', layout.status], ['hand', layout.hand]]
  layout.slots.forEach(slot => { named.push([`pod${slot.index}`, slot.pod], [`bet${slot.index}`, slot.bet]) })
  const found: Overlap[] = []
  named.forEach(([name, box]) => { if (!inside(box, layout.width, layout.height)) found.push([name, 'outside']) })
  for (let i = 0; i < named.length; i++) for (let j = i + 1; j < named.length; j++) if (overlap(named[i][1], named[j][1])) found.push([named[i][0], named[j][0]])
  return found
}

// The largest density whose layout has no collisions; the smallest one when nothing fits.
// Phone portrait: the board shrinks a little at a time until it fits between the two side pods.
const CANDIDATES: Metrics[] = [METRICS.lg, METRICS.md, ...[44, 40, 37, 34].map(boardW => ({ ...METRICS.sm, boardW, boardH: Math.round(boardW * 1.4) })),
  { ...METRICS.sm, podW: 80, boardW: 34, boardH: 48 }, METRICS.xs]
// The largest metrics whose layout has no collisions; the smallest ones when nothing fits.
export function chooseLayout(width: number, height: number): TableLayout {
  let last = layoutFor(width, height, METRICS.xs)
  for (const metrics of CANDIDATES) {
    last = layoutFor(width, height, metrics)
    if (findOverlaps(last).length === 0) return last
  }
  return last
}
