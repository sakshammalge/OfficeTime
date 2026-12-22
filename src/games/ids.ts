// Arcade order. No imports, so state, routing and the catalog can all use it.
export const GAME_IDS = ['memory', 'snake', '2048', 'reaction', 'typing', 'tictactoe', 'stopwatch', 'bollywood', 'hangman', 'battleship', 'bricks', 'aliens', 'maze', 'fourrow', 'dots', 'poker'] as const
export type GameId = typeof GAME_IDS[number]
export const isGameId = (value: unknown): value is GameId => (GAME_IDS as readonly unknown[]).includes(value)
