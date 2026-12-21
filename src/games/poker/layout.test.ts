import { describe, expect, it } from 'vitest'
import { chooseLayout, findOverlaps, layoutFor, METRICS, slotAngle } from './layout'

// Felt areas: the stage below the top bar and above the docked action bar.
const felts: [string, number, number][] = [['1280x800', 1280, 640], ['1280x720', 1280, 560], ['390x844', 390, 560], ['360x740', 360, 470], ['740x360', 520, 290]]
describe('table layout', () => {
  for (const [name, width, height] of felts) {
    it(`keeps all eight pods, bets, board, pot, status and your cards apart on ${name}`, () => {
      const layout = chooseLayout(width, height)
      expect(findOverlaps(layout)).toEqual([])
      expect(layout.slots).toHaveLength(8)
    })
  }
  it('seats you at the bottom centre and runs the others clockwise in seat order', () => {
    const layout = layoutFor(1280, 640, METRICS.lg)
    const centres = layout.slots.map(slot => ({ x: slot.pod.x + slot.pod.w / 2, y: slot.pod.y + slot.pod.h / 2 }))
    expect(centres[0].x).toBeCloseTo(640, 0)
    expect(centres[0].y).toBeGreaterThan(centres[4].y)
    expect(centres[2].x).toBeLessThan(centres[0].x)
    expect(centres[6].x).toBeGreaterThan(centres[0].x)
    expect(centres[1].x).toBeLessThan(640)
    expect(centres[3].y).toBeLessThan(centres[2].y)
    expect(centres[5].y).toBeLessThan(centres[6].y)
    expect(slotAngle(4)).toBeCloseTo(Math.PI, 5)
  })
  it('keeps every pod inside the felt', () => {
    for (const [, width, height] of felts) for (const slot of chooseLayout(width, height).slots) {
      expect(slot.pod.x).toBeGreaterThanOrEqual(0)
      expect(slot.pod.x + slot.pod.w).toBeLessThanOrEqual(width)
      expect(slot.pod.y + slot.pod.h).toBeLessThanOrEqual(height)
    }
  })
  it('reports collisions on a felt that is far too small', () => {
    expect(findOverlaps(layoutFor(200, 150, METRICS.lg)).length).toBeGreaterThan(0)
  })
})
