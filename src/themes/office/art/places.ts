// The other places in the office: home desk, breakroom, conference room, award wall.
import { circ, g, grect, line, path, poly, rect, shadow, svg, times } from './base'
import { banner, blinds, cabinet, clip, corkboard, deskPhone, keyboard, monitor, mug, paperNote, photo, plant, stapler, wallClock } from './props'

// Soft slats of morning light falling to the lower right. Abstract, so it may stretch.
export const slats = svg('0 0 1000 600', times(7, i => poly(`200,${i * 62 - 40} 1000,${i * 62 + 150} 1000,${i * 62 + 172} 200,${i * 62 - 18}`, '#fff6da', 'opacity=".55"')), 'none')

export const birthday = svg('374 4 646 76', banner(392, 996, 18, 24, 'HAPPY BIRTHDAY PAT'))
export const leaving = svg('374 4 646 76', banner(392, 996, 18, 24, 'SEE YOU TOMORROW'))

const chart = times(6, i => rect(-72, -158 + i * 15, [64, 48, 72, 40, 58, 66][i], 6, '#bfe3d8', 3, 'opacity=".85"')) + [18, 34, 26, 48].map((h, i) => rect(14 + i * 16, -68 - h, 11, h, i === 3 ? '#f6d860' : '#8fc7ea', 1)).join('')
// Window, computer and everything on the left of the desk. The desk surface is at y 470.
export const homeLeft = svg('0 36 420 488', g(blinds(264, 318), 44, 44) + g(monitor(chart), 166, 488, 1.1) + g(keyboard(), 170, 506) + g(plant(), 52, 500, .9) + g(mug(), 308, 500, .95) + g(stapler(), 366, 512, .7), 'xMinYMax meet')
export const homeRight = svg('1010 56 430 474', g(corkboard(204, 164, paperNote(24, 26, 62, 72, '#fff', -3, 4) + photo(104, 24, 72, 66, 3) + paperNote(98, 100, 76, 42, '#f6d860', -2, 2) + paperNote(24, 108, 58, 38, '#f7c9c0', 3, 2)), 1028, 70) +
  g(wallClock(48), 1350, 112) + g(cabinet(), 1334, 526) + g(deskPhone(), 1334, 265, .82), 'xMaxYMax meet')

const vending = shadow(0, 0, 78, 9) + rect(-70, -214, 140, 212, '#c0392b', 8) + rect(36, -214, 34, 212, '#000', 6, 'opacity=".14"') + rect(-70, -214, 140, 8, '#e06a5d', 4) + rect(-58, -198, 86, 142, '#dcecf3', 3) +
  times(4, r => rect(-58, -168 + r * 34, 86, 4, '#8d9aa3') + times(4, c => {
    const colour = ['#f6d860', '#245a8c', '#4f7f5c', '#e8796c', '#fff'][(r * 3 + c) % 5]
    return r % 2 ? rect(-52 + c * 21, -194 + r * 34, 12, 26, colour, 4) + rect(-49 + c * 21, -198 + r * 34, 6, 5, '#8d9aa3') : rect(-53 + c * 21, -190 + r * 34, 15, 22, colour, 2) + rect(-53 + c * 21, -182 + r * 34, 15, 6, '#fff', 0, 'opacity=".55"')
  })) +
  poly('-58,-198 -30,-198 -58,-110', '#fff', 'opacity=".35"') + rect(36, -190, 24, 30, '#22303c', 3) + rect(40, -186, 16, 9, '#8fe0b0', 1) + times(3, r => times(2, c => circ(43 + c * 10, -148 + r * 11, 3.5, '#f6f4ee'))) + rect(44, -112, 8, 14, '#d9dee2', 2) + rect(-54, -46, 80, 28, '#8e261b', 4) + rect(-48, -40, 68, 8, '#22303c', 2) + rect(-62, -2, 16, 6, '#33414d') + rect(46, -2, 16, 6, '#33414d')

export const breakroom = svg('570 0 850 206',
  g(corkboard(330, 150, paperNote(24, 26, 86, 100, '#fff', -3, 6) + paperNote(128, 30, 74, 58, '#f6d860', 3, 3) + photo(218, 26, 86, 72, -4) + paperNote(132, 96, 70, 40, '#bfe0f2', -2, 2) + paperNote(226, 108, 68, 32, '#f7c9c0', 3, 2)), 588, 22) +
  g(plant(), 976, 196, .95) + g(vending, 1120, 202, .9) +
  rect(1210, 128, 190, 74, '#fbfaf6', 3) + rect(1204, 120, 202, 12, '#8f6540', 3) + rect(1224, 140, 76, 52, '#e9e5da', 2) + rect(1310, 140, 76, 52, '#e9e5da', 2) + circ(1292, 164, 3, '#8d9aa3') + circ(1318, 164, 3, '#8d9aa3') +
  shadow(1250, 120, 32, 4) + rect(1224, 62, 52, 58, '#33414d', 5) + rect(1224, 62, 52, 9, '#5f6c75', 3) + rect(1234, 88, 32, 32, '#22303c', 2) + rect(1240, 100, 20, 19, '#bfe0f2', 3, 'opacity=".8"') + rect(1240, 109, 20, 10, '#6b4128', 2) + circ(1262, 79, 3, '#c0392b') +
  g(mug(), 1316, 120, .8) + g(mug('#4f7f5c', false), 1372, 120, .75) + g(wallClock(30), 1362, 40), 'xMaxYMax meet')

const chair = shadow(0, 0, 70, 8, .18) + rect(-66, -170, 132, 170, '#2f4358', 26) + rect(-54, -158, 108, 112, '#3d566f', 18) + rect(30, -170, 36, 170, '#000', 20, 'opacity=".12"') + path('M-40 -148 q40 -10 76 0', 'none', 'stroke="#6b86a0" stroke-width="4" stroke-linecap="round"')
// Chairs behind the meeting table, with what people left on it.
export const meetingTable = svg('0 596 1180 232',
  g(chair, 200, 812) + g(chair, 560, 812) + g(chair, 920, 812) +
  path('M-20 778 q600 -40 1220 0 v60 h-1220z', '#a87950') + path('M-20 778 q600 -40 1220 0 v10 q-620 -38 -1220 0z', '#d4ab7d') +
  [[260, 778, -5], [640, 764, 3], [920, 776, 7]].map(([x, y, r]) => g(rect(3, 4, 104, 40, '#2b2014', 2, 'opacity=".2"') + rect(0, 0, 104, 40, '#fff', 2) + line(12, 12, 80, 12, '#8d9aa3', 2) + line(12, 22, 92, 22, '#8d9aa3', 2), x, y, 1, r)).join('') +
  g(mug(), 430, 800) + g(mug('#c0392b'), 772, 794) + g(mug('#4f7f5c', false), 1088, 806), 'xMidYMax meet')

export const clockArt = svg('-60 -60 126 126', wallClock(52))
export const plantArt = svg('-72 -132 148 142', plant())
export const mugArt = svg('-30 -90 72 98', mug())
export const stapleArt = svg('-56 -46 122 54', stapler())
export const corkArt = svg('-2 -2 216 130', corkboard(200, 112, paperNote(20, 24, 48, 64, '#fff', -3, 3) + paperNote(80, 30, 48, 46, '#f6d860', 3, 2) + photo(136, 22, 48, 54, -4)))
export const keyboardArt = svg('-116 -34 232 44', keyboard())

// Desk seen from above, for the request form.
const mugTop = (colour: string) => circ(10, 14, 52, '#2b2014', 'opacity=".2"') + path('M38 -16 q40 -4 40 20 t-38 22', 'none', `stroke="${colour}" stroke-width="14" stroke-linecap="round"`) + circ(0, 0, 48, colour) + circ(0, 0, 41, '#f4efe6') + circ(0, 0, 36, '#6b4128') + circ(-4, -4, 29, '#7d4f31') + path('M-22 -12 q8 -14 24 -14', 'none', 'stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".35"') + path('M-44 -12 a46 46 0 0 1 30 -32', 'none', 'stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".45"')
export const mugTopBlue = svg('-56 -56 144 136', mugTop('#245a8c'))
export const mugTopGreen = svg('-56 -56 144 136', mugTop('#4f7f5c'))
export const penArt = svg('-30 -110 60 230', g(rect(-8, -96, 22, 210, '#2b2014', 10, 'opacity=".18"') + grect(-11, -100, 22, 170, [[0, '#5c93c2'], [.4, '#245a8c'], [1, '#173f66']], 8) + rect(-11, 44, 22, 12, '#d9dee2', 2) + poly('-11,70 11,70 3,104 -3,104', '#d9dee2') + poly('-3,104 3,104 0,112', '#22303c') + rect(7, -92, 5, 70, '#d9dee2', 2), 0, 0))
export const looseClips = svg('-20 -26 80 100', [[0, 0, 62], [26, 14, -20], [-6, 40, 8]].map(([x, y, r]) => clip(x, y, r)).join(''))
export const paperclipArt = svg('-10 -24 34 56', clip(0, 0))

export const trophyArt = svg('-64 -126 128 134', shadow(0, 0, 48, 7) + rect(-34, -22, 68, 22, '#8f6540', 3) + rect(-22, -16, 44, 9, '#f6d860', 1) + rect(-9, -48, 18, 28, '#d9a52c') + path('M-36 -112 h72 q0 62 -36 68 q-36 -6 -36 -68z', '#f0c23f') + path('M-36 -102 q-24 -2 -18 18 q5 16 26 18 M36 -102 q24 -2 18 18 q-5 16 -26 18', 'none', 'stroke="#d9a52c" stroke-width="7"') + path('M10 -112 h26 q0 50 -26 64z', '#000', 'opacity=".12"') + path('M-24 -102 q0 28 12 42', 'none', 'stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".55"') + rect(-40, -118, 80, 9, '#f6d860', 3))

const seal = (rim: string, face: string, centre: string, deep: string, ribbon: string, ribbon2: string) => svg('0 0 120 150',
  path('M36 70 L18 142 L38 130 L52 148 L66 84z', ribbon) + path('M84 70 L102 142 L82 130 L68 148 L54 84z', ribbon2) +
  times(24, i => circ(60 + Math.cos(i * Math.PI / 12) * 44, 60 + Math.sin(i * Math.PI / 12) * 44, 8, rim)) + circ(60, 60, 46, face) + circ(60, 60, 36, centre) + circ(60, 60, 36, 'none', `stroke="${deep}" stroke-width="2"`) + g(poly('0,-22 6,-7 22,-6 10,4 14,20 0,11 -14,20 -10,4 -22,-6 -6,-7', deep), 60, 61) + path('M28 44 q10 -18 32 -20', 'none', 'stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".6"'))
export const goldSeal = seal('#d9a52c', '#e8b93c', '#f6d860', '#9a6f08', '#c0392b', '#a93326')
export const blueSeal = seal('#245a8c', '#2f6da3', '#dfe9f2', '#1b466e', '#245a8c', '#1b466e')

export const signature = svg('0 0 140 34', path('M6 26 C 18 -6 34 0 26 22 C 40 30 52 2 58 12 C 62 20 54 28 68 22 S 84 8 90 20 S 112 26 128 10 M 20 30 q 60 -8 120 -6', 'none', 'stroke="#22303c" stroke-width="1.8" stroke-linecap="round"'))
export const inkScrawl = svg('0 0 240 40', path('M10 30 C 30 -4 44 2 38 24 C 34 40 56 8 66 14 C 74 19 66 34 80 28 S 100 8 108 22 S 130 32 146 18 q 12 -8 10 6 q 8 6 34 -8', 'none', 'stroke="#245a8c" stroke-width="2.2" stroke-linecap="round"'), 'xMinYMid meet')
export const redUnderline = svg('0 0 620 16', path('M4 11 C 155 4 372 5 614 7', 'none', 'stroke="#c0392b" stroke-width="5" stroke-linecap="round"') + path('M62 13 C 248 9 434 10 558 12', 'none', 'stroke="#c0392b" stroke-width="2" stroke-linecap="round" opacity=".6"'), 'none')

// Confetti in two side bands, so it never crosses the certificate's words. Placed in percentages, so a piece keeps its size.
export const confetti = `<svg>${times(56, i => {
  const x = (i * 37 + i * i * 7) % 18 + (i % 2 ? 81 : 1), y = (i * 83 + i * i * 29) % 97 + 1, colour = ['#c0392b', '#f6d860', '#245a8c', '#4f7f5c'][i % 4]
  return `<svg x="${x}%" y="${y}%" overflow="visible">${i % 5 === 0 ? circ(0, 0, 4, colour) : g(rect(-6, -3, 12, 6, colour, 1), 0, 0, 1, (i * 47) % 180)}</svg>`
})}</svg>`
