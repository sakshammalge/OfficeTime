import { Component as ReactComponent, Suspense, useCallback, useImperativeHandle, useRef, useState } from 'react'
import type { ReactNode, Ref } from 'react'
import { GameBar } from '../shell/GameBar'
import { CATALOG } from './catalog'
// Shared styles come first so each game's own stylesheet can override them.
import './games.css'
import './online/online.css'
import { ARCADE_ID } from './online/session'
import { ROOM_GAMES } from './online/protocol'
import { Memory } from './Memory'
import { Snake } from './Snake'
import { Puzzle } from './Puzzle'
import { Reaction } from './Reaction'
import { Typing } from './Typing'
import { TicTacToe } from './TicTacToe'
import { Stopwatch } from './Stopwatch'
import { Hangman } from './Hangman'
import { Battleship } from './Battleship'
import type { FinishClock, RecordScore } from './shared'
import type { GameOutcome, GameResult, PlayMoment } from '../companion/dialogue'
import { isSoloGame } from '../companion/activity'
import type { GameActivity } from '../companion/activity'

import type { GameId } from './ids'
export type { GameId }
export type Mode = 'solo' | 'duo' | 'online'
export type LeaveGuard = { mayLeave: () => boolean }
type Props = {
  game: GameId
  bests: Record<string, number>
  onRecord: RecordScore
  onBack: () => void
  onResult?: (result: GameResult) => void
  onRestart?: () => void
  onActivity?: (event: GameActivity) => void
  onMode?: (mode: Mode | null) => void
  initialMode?: Mode // a shared link or saved seat skips the opponent choice
  onMoment?: (moment: PlayMoment) => void
  finish?: FinishClock
  onTurn?: (yourTurn: boolean) => void
  guard?: Ref<LeaveGuard> // lets browser Back ask the same question as the button
}
import { Aliens, Bollywood, Bricks, Dots, FourRow, Maze, OnlineGame, Poker } from './lazy-games'
class LoadGuard extends ReactComponent<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    return this.state.failed ? <div className="game-content"><p className="game-error" role="alert">This game could not be loaded. Check your connection, then <button type="button" className="game-button" onClick={() => window.location.reload()}>Reload the page</button></p></div> : this.props.children
  }
}
const twoPlayerGames: readonly GameId[] = ['bollywood', 'hangman', 'battleship', 'fourrow', 'dots']
// These have one setup screen of their own, so the bar has no Restart on it.
const ownSetup: readonly GameId[] = [...twoPlayerGames, 'tictactoe']

const games = {
  memory: Memory, snake: Snake, '2048': Puzzle, reaction: Reaction, typing: Typing, tictactoe: TicTacToe, stopwatch: Stopwatch,
  bollywood: Bollywood, hangman: Hangman, battleship: Battleship, bricks: Bricks, aliens: Aliens, maze: Maze, fourrow: FourRow, dots: Dots, poker: Poker,
}

export function GamePanel({ game, bests, onRecord, onBack, onResult, onRestart, onActivity, onMode, onMoment, finish, onTurn, initialMode, guard }: Props) {
  const [run, setRun] = useState(0)
  const [mode, setMode] = useState<Mode | null>(() => twoPlayerGames.includes(game) ? initialMode ?? null : null)
  const active = useRef(false)
  const [session] = useState(() => crypto.randomUUID())
  const resultNumber = useRef(0)
  const onActive = useCallback((value: boolean) => { active.current = value }, [])
  const onComplete = useCallback((outcome: GameOutcome) => {
    if (game === 'stopwatch' || game === 'poker') return
    onResult?.({ id: `${session}:${++resultNumber.current}`, game, outcome })
  }, [game, onResult, session])
  const { name } = CATALOG[game]
  const Component = games[game]
  function mayDiscard(action: string) {
    return !active.current || window.confirm(`${action} this active run? Your current progress will be discarded.`)
  }
  useImperativeHandle(guard, () => ({ mayLeave: () => mayDiscard('Leave') }))
  const report = (next: Mode | null) => { if (twoPlayerGames.includes(game)) onMode?.(next) }
  function choose(next: Mode) { setMode(next); report(next) }
  function restart() { active.current = false; setMode(null); report(null); onRestart?.(); setRun(v => v + 1) }
  const onBackToChoice = useCallback(() => { setMode(null); onMode?.(null) }, [onMode])
  const online = mode === 'online' ? ROOM_GAMES.find(name => ARCADE_ID[name] === game) : undefined
  // Unlike Restart, replay keeps the opponent. onRestart resets the app's solo flag, so the mode is reported after it.
  function replay() {
    active.current = false
    onRestart?.()
    if (mode) report(mode)
    setRun(v => v + 1)
  }
  const canRestart = game !== 'poker' && !online && !(ownSetup.includes(game) && !mode)
  return <section className={`game-panel panel-${game}`} aria-label={name}>
    <GameBar name={name} finish={game === 'stopwatch' ? undefined : finish}
      onBack={() => { if (mayDiscard('Leave')) onBack() }}
      onRestart={canRestart ? () => { if (mayDiscard('Restart')) restart() } : undefined}>
      <div className="game-body">
        <LoadGuard key={`${game}-${run}`}><Suspense fallback={<div className="game-content" role="status"><p className="game-hint">Loading&hellip;</p></div>}>
            {/* Online rooms keep their own score and tell nobody: no results, records or activity. */}
            {online ? <OnlineGame game={online} bests={bests} onRecord={onRecord} onActive={onActive} onTurn={onTurn} onBackToChoice={onBackToChoice} /> :
              <Component bests={bests} onRecord={onRecord} onActive={onActive} onComplete={onComplete} onActivity={isSoloGame(game) ? onActivity : undefined}
                mode={mode && mode !== 'online' ? mode : undefined} onMoment={onMoment}
                onChooseMode={ownSetup.includes(game) ? next => next ? choose(next) : restart() : undefined}
                finish={finish} onExit={onBack} onTurn={onTurn} onReplay={replay} />}
          </Suspense></LoadGuard>
      </div>
    </GameBar>
  </section>
}
