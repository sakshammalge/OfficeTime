import { winningLines } from './rules'
import type { Mark } from './rules'

export type TicMomentKind = 'player-block' | 'player-threat' | 'player-fork' | 'computer-block' | 'computer-threat'

export function boardString(board: Mark[]) {
  return board.map(mark => mark ?? '-').join('')
}

function openTwos(board: Mark[], mark: 'X' | 'O') {
  return winningLines.filter(line => {
    const marks = line.map(i => board[i])
    return marks.filter(m => m === mark).length === 2 && marks.filter(m => m === null).length === 1
  }).length
}

export function ticMoment(before: Mark[], after: Mark[], mover: 'X' | 'O'): TicMomentKind | null {
  const who = mover === 'X' ? 'player' : 'computer'
  const other = mover === 'X' ? 'O' : 'X'
  const moved = after.findIndex((mark, i) => mark === mover && before[i] === null)
  if (moved < 0) return null
  const threats = openTwos(after, mover)
  if (threats >= 2) return mover === 'X' ? 'player-fork' : 'computer-threat'
  const blocked = winningLines.some(line => line.includes(moved) &&
    line.filter(i => i !== moved).every(i => before[i] === other))
  if (blocked) return `${who}-block` as TicMomentKind
  if (threats === 1) return `${who}-threat` as TicMomentKind
  return null
}
