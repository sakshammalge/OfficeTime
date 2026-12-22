import { Component as ReactComponent, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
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

export type GameId = 'memory' | 'snake' | '2048' | 'reaction' | 'typing' | 'tictactoe' | 'stopwatch' | 'bollywood' | 'hangman' | 'battleship' | 'bricks' | 'aliens' | 'maze' | 'fourrow' | 'dots' | 'poker'
export type Mode = 'solo' | 'duo' | 'online'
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

const games = {
  memory: { title: 'Matcha memory', subtitle: 'Find every pair. One sharp mind.', Component: Memory },
  snake: { title: 'Snack break', subtitle: 'A little ambition. A very long snake.', Component: Snake },
  '2048': { title: 'Merge mission', subtitle: 'Small moves. Exponential possibilities.', Component: Puzzle },
  reaction: { title: 'Reflex relay', subtitle: 'Patience first. Lightning second.', Component: Reaction },
  typing: { title: 'Keyboard sprint', subtitle: 'Short sprints in the flow zone.', Component: Typing },
  tictactoe: { title: 'Three of a kind', subtitle: 'Your next move matters.', Component: TicTacToe },
  stopwatch: { title: 'Inner clock', subtitle: 'No clock. Just your sense of time.', Component: Stopwatch },
  bollywood: { title: 'Whodunit', subtitle: 'Five categories. Forty candidates. One big reveal.', Component: Bollywood },
  hangman: { title: 'Hangman', subtitle: 'Your secret words. Their best guesses.', Component: Hangman },
  battleship: { title: 'Battleship', subtitle: 'Hide your fleet. Find theirs.', Component: Battleship },
  bricks: { title: 'Demolition desk', subtitle: 'One ball. A wall that had it coming.', Component: Bricks },
  aliens: { title: 'Overtime invasion', subtitle: 'Wave after wave. Not one of them booked.', Component: Aliens },
  maze: { title: 'Crumb run', subtitle: 'Snacks in every corridor. Company in some.', Component: Maze },
  fourrow: { title: 'Four-sight', subtitle: 'Drop a disc. Think one move further.', Component: FourRow },
  dots: { title: 'Box office', subtitle: 'One line at a time. Claim every square.', Component: Dots },
  poker: { title: 'Poker night', subtitle: 'Play chips only. Real friends, one table.', Component: Poker },
}

function OpponentChoice({ game, onChoose }: { game: GameId; onChoose: (mode: Mode) => void }) {
  const dots = game === 'dots'
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => { title.current?.focus() }, [])
  return <div className="game-content">
    <h3 ref={title} tabIndex={-1}>Who are you playing against?</h3>
    <div className="game-category-grid game-opponent-grid" role="group" aria-label="Opponent">
      <button type="button" className="game-category" aria-label="Play with a friend · pass & play" onClick={() => onChoose('duo')}>
        <i className="game-category-icon" aria-hidden="true">👥</i>
        <strong>Play with a friend · pass &amp; play</strong><span>{dots ? '2 to 6' : 'Two'} players share this screen and take turns. Your companion stays out of it.</span>
      </button>
      <button type="button" className="game-category" aria-label="Play vs computer" onClick={() => onChoose('solo')}>
        <i className="game-category-icon" aria-hidden="true">🤖</i>
        <strong>Play vs computer</strong><span>Play on your own against {dots ? 'up to three computers' : 'the computer'}. Your companion may cheer along.</span>
      </button>
      <button type="button" className="game-category" aria-label="Play online with friends" onClick={() => onChoose('online')}>
        <i className="game-category-icon" aria-hidden="true">🌐</i>
        <strong>Play online with friends</strong><span>Everyone uses their own device. Share a code or a link. Your companion stays out of it.</span>
      </button>
    </div>
  </div>
}

export function GamePanel({ game, bests, onRecord, onBack, onResult, onRestart, onActivity, onMode, onMoment, finish, onTurn, initialMode }: Props) {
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
  const { title, subtitle, Component } = games[game]
  function mayDiscard(action: string) {
    return !active.current || window.confirm(`${action} this active run? Your current progress will be discarded.`)
  }
  function choose(next: Mode) { setMode(next); onMode?.(next) }
  const onBackToChoice = useCallback(() => { setMode(null); onMode?.(null) }, [onMode])
  const online = mode === 'online' ? ROOM_GAMES.find(name => ARCADE_ID[name] === game) : undefined
  // Unlike Restart, replay keeps the opponent. onRestart resets the app's solo flag, so the mode is reported after it.
  function replay() {
    active.current = false
    onRestart?.()
    if (mode) onMode?.(mode)
    setRun(v => v + 1)
  }
  return <section className="game-panel" aria-label={title}>
    <header className="game-header">
      <div className="game-heading"><h2>{title}</h2><p>{subtitle}</p></div>
      <div className="game-header-actions">
        <button type="button" className="game-button game-button-quiet"
          onClick={() => { if (mayDiscard('Leave')) onBack() }}>← Back to arcade</button>
        {game !== 'poker' && !online && <button type="button" className="game-button game-button-quiet game-button-restart"
          onClick={() => { if (mayDiscard('Restart')) { active.current = false; setMode(null); onMode?.(null); onRestart?.(); setRun(v => v + 1) } }}>↻ Restart</button>}
      </div>
    </header>
    {twoPlayerGames.includes(game) && !mode ? <OpponentChoice key={`choice-${run}`} game={game} onChoose={choose} /> :
      <LoadGuard key={`${game}-${run}`}><Suspense fallback={<div className="game-content" role="status"><p className="game-hint">Loading&hellip;</p></div>}>
        {/* Online rooms keep their own score and tell nobody: no results, records or activity. */}
        {online ? <OnlineGame game={online} bests={bests} onRecord={onRecord} onActive={onActive} onTurn={onTurn} onBackToChoice={onBackToChoice} /> :
          <Component bests={bests} onRecord={onRecord} onActive={onActive} onComplete={onComplete} onActivity={isSoloGame(game) ? onActivity : undefined}
            mode={twoPlayerGames.includes(game) && mode !== 'online' ? mode ?? undefined : undefined} onMoment={onMoment}
            finish={finish} onExit={onBack} onTurn={onTurn} onReplay={replay} />}
      </Suspense></LoadGuard>}
  </section>
}
