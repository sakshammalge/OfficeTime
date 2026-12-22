// Office gremlins, two frames each. '#' body, 'o' light, 'x' dark, 'e' eye.
export type Sprite = readonly string[]

// Floppy-disk imp: horns, a shutter and a label, on two little feet.
const floppy: [Sprite, Sprite] = [
  [
    '#..........#',
    '##.######.##',
    '.##oooxo###.',
    '.##oooxo###.',
    '.##########.',
    '.#ee####ee#.',
    '.##########.',
    '.##xoxoxo##.',
    '.##########.',
    '..xx....xx..',
  ],
  [
    '............',
    '#..######..#',
    '###oooxo####',
    '.##oooxo###.',
    '.##########.',
    '.#ee####ee#.',
    '.##########.',
    '.##oxoxox##.',
    '.##########.',
    '.xx......xx.',
  ],
]

// Paperclip bug: a bent wire loop with stalk eyes.
const clip: [Sprite, Sprite] = [
  [
    '..ee....ee..',
    '...#....#...',
    '..########..',
    '.##......##.',
    '.#..####..#.',
    '.#..#..#..#.',
    '.#..#..#..#.',
    '.#..#..####.',
    '.##.#.......',
    'x.######...x',
  ],
  [
    '.ee......ee.',
    '...#....#...',
    '..########..',
    '.##......##.',
    '.#..####..#.',
    '.#..#..#..#.',
    '.#..#..#..#.',
    'x#..#..####x',
    '.##.#.......',
    '..######....',
  ],
]

// Coffee blob: steam, a mug rim and a handle.
const coffee: [Sprite, Sprite] = [
  [
    '...o....o...',
    '....o....o..',
    '...o....o...',
    '.oooooooo...',
    '.########.##',
    '.#ee##ee#..#',
    '.########..#',
    '.###xx###.##',
    '.########...',
    '..######....',
  ],
  [
    '....o....o..',
    '...o....o...',
    '....o....o..',
    '.oooooooo...',
    '.########.##',
    '.#ee##ee#..#',
    '.########..#',
    '.##xxxx##.##',
    '.########...',
    '..######....',
  ],
]

export const creatures = [floppy, clip, coffee] as const

// The Shredder: the boss, a hulking machine with a slot for a mouth.
export const boss: Sprite = [
  '.......oooooooooo.......',
  '....x..oxooxooxoo..x....',
  '...##..oooooooooo..##...',
  '.######################.',
  '########################',
  '##xeeeex########xeeeex##',
  '##xxeexx########xxeexx##',
  '########################',
  '###xxxxxxxxxxxxxxxxxx###',
  '###xoxoxoxoxoxoxoxoxx###',
  '########################',
  '.##o.o.o.o.o.o.o.o.o##..',
]

// Your craft: a stubby paper-dart skiff.
export const ship: Sprite = [
  '.....oo.....',
  '.....##.....',
  '....#ee#....',
  '...##ee##...',
  '#..######..#',
  '##########x#',
  '############',
  '##.xx..xx.##',
]

// Courier: a delivery drone carrying a parcel.
export const courier: Sprite = [
  'ooooo....ooooo',
  '..x........x..',
  '.############.',
  '##ee######ee##',
  '.############.',
  '....oxooxo....',
  '....ooxxoo....',
]
