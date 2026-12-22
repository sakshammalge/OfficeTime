import { circ, path, svg } from './base'

const people: [skin: string, hair: string, shirt: string][] = [
  ['#f1c9a5', '#22303c', '#c0392b'], ['#c98e66', '#22303c', '#245a8c'], ['#e8b48e', '#6b4128', '#4f7f5c'], ['#f1c9a5', '#d96f2b', '#7a4f9a'],
  ['#8d5a3b', '#22303c', '#c8651b'], ['#f1c9a5', '#8f6540', '#33414d'], ['#c98e66', '#6b4128', '#c0392b'], ['#e8b48e', '#55636f', '#245a8c'],
]
const drawn = people.map(([skin, hair, shirt]) => svg('0 0 44 44', circ(22, 22, 22, '#fff') + path('M6 38 q2 -13 16 -13 q14 0 16 13 q-7 6 -16 6 t-16 -6z', shirt) + circ(22, 18, 9.5, skin) + path('M12 18 q-2 -13 10 -13 q13 0 10 13 q-3 -8 -10 -7 q-7 0 -10 7z', hair)))
export const avatar = (seat: number) => drawn[seat % drawn.length]
