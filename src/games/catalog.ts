import { GAME_IDS } from './ids'
import type { GameId } from './ids'

export type GameCategory = 'quick' | 'puzzle' | 'versus'
export type ArcadeFilter = 'all' | GameCategory | 'online'
export type GameInfo = { id: GameId; name: string; blurb: string; category: GameCategory; online: boolean }
export type GameSummary = GameInfo & { fact: string; tag?: string }

export const FILTERS: { id: ArcadeFilter; label: string }[] = [
  { id: 'all', label: 'All' }, { id: 'quick', label: 'Quick solo' }, { id: 'puzzle', label: 'Puzzles' },
  { id: 'versus', label: 'Versus' }, { id: 'online', label: 'Online' },
]
export const FEATURED: GameId = 'aliens'
export const STARTERS: GameId[] = ['2048', 'bollywood', 'dots']

type Entry = [name: string, blurb: string, category: GameCategory, online?: boolean]
const entries: Record<GameId, Entry> = {
  memory: ['Memory Match', 'Find your pairs. Trust your instincts.', 'puzzle'],
  snake: ['Pixel Snake', 'Small snake, big snack ambitions.', 'quick'],
  '2048': ['2048', 'Slide, combine and chase the big one.', 'puzzle'],
  reaction: ['Lightning Reflex', 'Wait for it, then be quick.', 'quick'],
  typing: ['Typing Sprint', 'Find your rhythm in a short typing dash.', 'quick'],
  tictactoe: ['Tic-Tac-Tactics', 'You, a clever computer and nine squares.', 'versus'],
  stopwatch: ['Inner Clock', 'Count in your head. Stop on the dot.', 'quick'],
  bollywood: ['Whodunit', 'Forty candidates. Ask, rule out, guess.', 'puzzle', true],
  hangman: ['Hangman', 'Set a secret word, then swap and guess.', 'puzzle', true],
  battleship: ['Battleship', 'Place your fleet. Make every shot count.', 'versus', true],
  bricks: ['Brick Breaker', 'Angle the paddle and bring down the wall.', 'quick'],
  aliens: ['Alien Waves', 'Slide, fire and see off every wave.', 'quick'],
  maze: ['Maze Chase', 'Gather the crumbs. Dodge the chasers.', 'quick'],
  fourrow: ['Four in a Row', 'Line up four before your rival does.', 'versus', true],
  dots: ['Dots & Boxes', 'Draw a line. Claim the most boxes.', 'versus', true],
  poker: ['Poker', 'Texas hold\u2019em with friends, play chips only.', 'versus', true],
}
export const CATALOG = Object.fromEntries(GAME_IDS.map(id => {
  const [name, blurb, category, online = false] = entries[id]
  return [id, { id, name, blurb, category, online }]
})) as Record<GameId, GameInfo>

const number = (value: number) => Math.round(value).toLocaleString('en-US')
const plural = (n: number, one: string, many: string) => `${number(n)} ${n === 1 ? one : many}`
const bestFacts: Partial<Record<GameId, [key: string, say: (value: number) => string]>> = {
  memory: ['memoryMoves', v => `Best ${plural(v, 'move', 'moves')}`],
  snake: ['snakeScore', v => `Best ${number(v)}`],
  '2048': ['puzzleScore', v => `Best ${number(v)}`],
  reaction: ['reactionMs', v => `Best ${number(v)} ms`],
  typing: ['typingWpm', v => `Best ${number(v)} words a minute`],
  stopwatch: ['stopwatchErrorMs', v => `Best ${number(v)} ms off`],
  bricks: ['bricksScore', v => `Best ${number(v)}`],
  aliens: ['aliensScore', v => `Best ${number(v)}`],
  maze: ['mazeScore', v => `Best ${number(v)}`],
}
const players: Partial<Record<GameId, string>> = {
  bollywood: '1 or 2 players', hangman: '2 to 8 players', battleship: '1 or 2 players', dots: '1 to 6 players', poker: '2 to 8 players',
}
// Summed across the unlabelled record and each difficulty.
const total = (bests: Record<string, number>, key: string) => ['', 'Easy', 'Clever', 'Expert'].reduce((sum, level) => sum + (bests[key + level] ?? 0), 0)

export function fact(id: GameId, bests: Record<string, number>): string {
  const best = bestFacts[id]
  if (best) return bests[best[0]] === undefined ? 'Not played yet' : best[1](bests[best[0]])
  if (id === 'tictactoe') {
    const wins = total(bests, 'tttWins')
    return wins || total(bests, 'tttDraws') || total(bests, 'tttLosses') ? plural(wins, 'win', 'wins') : 'Not played yet'
  }
  if (id === 'fourrow') {
    const wins = total(bests, 'fourWins'), losses = total(bests, 'fourLosses')
    return wins || losses ? `${plural(wins, 'win', 'wins')}, ${plural(losses, 'loss', 'losses')}` : '1 or 2 players'
  }
  return players[id]!
}
export const summary = (id: GameId, bests: Record<string, number>, tag?: string): GameSummary => ({ ...CATALOG[id], fact: fact(id, bests), ...tag && { tag } })
export const matches = (game: GameInfo, filter: ArcadeFilter) => filter === 'all' || (filter === 'online' ? game.online : game.category === filter)
