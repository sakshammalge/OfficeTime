// Twelve columns. Letters are brick colours, T takes two hits, S is steel, dots are empty.
export const COLUMNS = 12
export const HUES = 'pagtbv' // pink, amber, green, teal, blue, violet

export const levels: readonly { name: string; rows: readonly string[] }[] = [
  { name: 'Coffee mug', rows: [
    '...a..a.....',
    '....a..a....',
    '...a..a.....',
    '............',
    '.TTTTTTTT...',
    '.bbbbbbbbbb.',
    '.bbbbbbbb.b.',
    '.pppppppp.p.',
    '.bbbbbbbbbb.',
    '..bbbbbb....',
    'SS........SS',
  ] },
  { name: 'Envelope', rows: [
    'TTTTTTTTTTTT',
    'TTaaaaaaaaTT',
    'TaTaaaaaaTaT',
    'TaaTaaaaTaaT',
    'TaaaTppTaaaT',
    'TaaaappaaaaT',
    'TaaaaaaaaaaT',
    'TTTTTTTTTTTT',
    '............',
    '.SS......SS.',
  ] },
  { name: 'Bar chart', rows: [
    '..........TT',
    '..........gg',
    '.......aa.gg',
    '.......aa.gg',
    '....pp.aa.gg',
    '....pp.aa.gg',
    '.tt.pp.aa.gg',
    '.tt.pp.aa.gg',
    '.tt.pp.aa.gg',
    'vvvvvvvvvvvv',
    '..S...S...S.',
  ] },
  { name: 'Clock at six', rows: [
    '....TTTT....',
    '..TTbaabTT..',
    '.Tbb.aa.bbT.',
    '.Tb..aa..bT.',
    'Tbb..aa..bbT',
    'Tb...SS...bT',
    'Tbb..pp..bbT',
    '.Tb..pp..bT.',
    '.Tbb.pp.bbT.',
    '..TTbppbTT..',
    '....TTTT....',
  ] },
  { name: 'Paper plane', rows: [
    '..........TT',
    '........TTtT',
    '......TTttT.',
    '....TTttvtT.',
    '..TTtttvttT.',
    'TTttttvtttT.',
    '...TTvttttT.',
    '.....vvtttT.',
    '.....vvTTtT.',
    '.....vT..TT.',
    'S..........S',
  ] },
  { name: 'Stapler', rows: [
    '............',
    '.TTTTTT.....',
    'ppppppppTTT.',
    'pppppppppppp',
    'TT.....ppppp',
    '.a.a.......p',
    '..........TT',
    'gggggggggggg',
    'vvvvvvvvvvvv',
    '.SS......SS.',
  ] },
  { name: 'Desk plant', rows: [
    '.....gg.....',
    '..gg.gg.gg..',
    '.gggggggggg.',
    '..gggTTggg..',
    '...ggTTgg...',
    '.....tt.....',
    '..TTTTTTTT..',
    '...aaaaaa...',
    '...aaaaaa...',
    'S...aaaa...S',
  ] },
]

export const levelAt = (level: number) => levels[(level - 1) % levels.length]

// The same walls, named for the world they are built in. The office keeps the names above.
const themed: Record<string, readonly string[]> = {
  anime: ['Tea cup', 'Sealed letter', 'Shrine steps', 'Moon dial', 'Paper glider', 'Lacquer box', 'Bonsai'],
  heroes: ['Hero mug', 'Secret dispatch', 'City skyline', 'Clock tower', 'Sky glider', 'Signal launcher', 'Rooftop garden'],
}
export const levelName = (level: number, theme: string) => themed[theme]?.[(level - 1) % levels.length] ?? levelAt(level).name
