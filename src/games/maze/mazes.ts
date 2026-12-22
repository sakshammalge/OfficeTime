// Left halves (columns 0 to 8); the right side mirrors them.
// # wall, . crumb, o power item, space open floor, = lift door, L inside the lift.
const halves = [
  [
    '#########',
    '#o.......',
    '#.##.###.',
    '#........',
    '#.##.#.##',
    '#....#...',
    '####.###.',
    '####.....',
    '#####.##=',
    '      #LL',
    '#####.###',
    '####.....',
    '####.#.##',
    '#........',
    '#.##.###.',
    '#o.......',
    '#.##.#.##',
    '#........',
    '#########',
  ],
  [
    '#########',
    '#o...#...',
    '#.##.#.##',
    '#.##.....',
    '#.##.#.##',
    '      ...',
    '####.#.##',
    '####.....',
    '#####.##=',
    '#.....#LL',
    '#.###.###',
    '#.##.....',
    '#.##.#.##',
    '      ...',
    '#.##.#.##',
    '#o##.....',
    '#.##.###.',
    '#........',
    '#########',
  ],
  [
    '#########',
    '#o.......',
    '#.#.####.',
    '  #......',
    '#.#.#.##.',
    '#...#....',
    '#.###.###',
    '#........',
    '###.#.##=',
    '###...#LL',
    '###.#.###',
    '#........',
    '#.###.###',
    '#...#....',
    '#.#.#.##.',
    '  #......',
    '#.#.####.',
    '#o.......',
    '#########',
  ],
]

export const COLS = 17
export const ROWS = 19
export const LAYOUTS: readonly (readonly string[])[] = halves.map(half => half.map(row => row + [...row.slice(0, 8)].reverse().join('')))

export const START = { x: 8, y: 13 }
export const LIFT_EXIT = { x: 8, y: 7 }
export const LIFT_DOOR = { x: 8, y: 8 }
export const LIFT_FLOOR = 9
export const BONUS_SPOT = { x: 8, y: 11 }

export const wrapX = (x: number) => (x + COLS) % COLS
export const tileAt = (layout: number, x: number, y: number) => LAYOUTS[layout][y]?.[wrapX(x)] ?? '#'
export const isOpen = (layout: number, x: number, y: number) => !'#=L'.includes(tileAt(layout, x, y))
