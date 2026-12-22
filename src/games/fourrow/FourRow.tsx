import { useEffect, useRef, useState } from 'react'
import { dropDisc, fourOutcome, newFourCells, FOUR_COLUMNS } from '../four-rules'
import type { FourCells, FourPlayer } from '../four-rules'
import { Choice, HowToPlay, Metric, ResultCard } from '../shared'
import type { GameProps } from '../shared'
import { useRetroSound } from '../retro/sound'
import { chooseColumn } from './ai'
import type { FourLevel } from './ai'
import { Board, Disc, SoundToggle } from './Board'
import './fourrow.css'

const levels = [
  { id: 'easy', label: 'Easy', hint: 'Plays casually and sometimes misses a block' },
  { id: 'clever', label: 'Clever', hint: 'Looks a few moves ahead' },
  { id: 'expert', label: 'Expert', hint: 'Looks far ahead. No undo' },
] as const
const suffixes: Record<FourLevel, string> = { easy: 'Easy', clever: 'Clever', expert: 'Expert' }
const UNDOS = 3
let lastLevel: FourLevel = 'clever'
let soloStarter: FourPlayer = 0
let duoStarter: FourPlayer = 0
let duoNames: [string, string] = ['', '']
let duoTally = { wins: [0, 0], draws: 0 }

function replayMoves(starter: FourPlayer, moves: readonly number[]) {
  let cells: FourCells = newFourCells()
  let last: number | null = null
  moves.forEach((column, i) => {
    const move = dropDisc(cells, column, (i % 2 ? 1 - starter : starter) as FourPlayer)!
    cells = move.cells
    last = move.cell
  })
  const turn = (moves.length % 2 ? 1 - starter : starter) as FourPlayer
  return { cells, last, turn, outcome: fourOutcome(cells) }
}
const columnOf = (cell: number) => cell % FOUR_COLUMNS + 1

export function FourRow(props: GameProps) {
  return props.mode === 'duo' ? <FourRowDuo {...props} /> : <FourRowSolo {...props} />
}

// Moves, sound and the focus hand-off at the end are the same for both.
function useMatch(first: FourPlayer) {
  const [starter, setStarter] = useState(first)
  const [moves, setMoves] = useState<number[]>([])
  const match = replayMoves(starter, moves)
  const sound = useRetroSound()
  const after = useRef<HTMLDivElement>(null)
  const over = !!match.outcome
  useEffect(() => {
    if (over) after.current?.querySelector('button')?.focus({ preventScroll: true })
  }, [over])
  return { ...match, starter, setStarter, moves, setMoves, sound, after, line: match.outcome && match.outcome !== 'draw' ? match.outcome.line : [] }
}

function FourRowSolo({ bests, onRecord, onActive, onComplete, onReplay, onExit }: GameProps) {
  const [level, setLevel] = useState(lastLevel)
  const [undos, setUndos] = useState(UNDOS)
  const { cells, last, turn, outcome, line, moves, setMoves, starter, setStarter, sound, after } = useMatch(soloStarter)
  const recorded = useRef(false)
  // The computer's opening move alone is nothing to lose.
  const started = moves.length > (starter === 1 ? 1 : 0)
  const playing = started && !outcome
  const myTurn = !outcome && turn === 0

  useEffect(() => { onActive(playing) }, [playing, onActive])
  useEffect(() => () => onActive(false), [onActive])
  // Kept in a ref: the app re-renders several times a second, which must not restart the thinking delay.
  const reply = useRef(() => {})
  useEffect(() => {
    reply.current = () => {
      const column = chooseColumn(cells, 1, level)
      if (column < 0) return
      sound.play('eat')
      setMoves([...moves, column])
    }
  })
  useEffect(() => {
    if (turn !== 1 || outcome) return
    const timer = setTimeout(() => reply.current(), 450)
    return () => clearTimeout(timer)
  }, [moves, turn, outcome])
  const winner = outcome && outcome !== 'draw' ? outcome.winner : null
  const result = !outcome ? null : winner === 0 ? 'win' : winner === 1 ? 'loss' : 'draw'
  const play = sound.play
  useEffect(() => {
    if (!result || recorded.current) return
    recorded.current = true
    play(result === 'loss' ? 'over' : 'win')
    onRecord(`${result === 'win' ? 'fourWins' : result === 'loss' ? 'fourLosses' : 'fourDraws'}${suffixes[level]}`, 1, 'add')
    onComplete?.(result)
  }, [result, level, play, onRecord, onComplete])

  function drop(column: number) {
    if (!myTurn) return
    sound.play('hit')
    setMoves([...moves, column])
  }
  // Back to before your last disc, which also removes the reply.
  const mine = moves.map((_, i) => i).filter(i => (i + starter) % 2 === 0)
  const canUndo = myTurn && level !== 'expert' && undos > 0 && mine.length > 0
  function undo() {
    if (!canUndo) return
    setMoves(moves.slice(0, mine[mine.length - 1]))
    setUndos(undos - 1)
  }
  function choose(next: FourLevel) {
    lastLevel = next
    setLevel(next)
    setMoves([])
    setStarter(soloStarter)
    setUndos(UNDOS)
  }
  function again() {
    soloStarter = (1 - starter) as FourPlayer
    onReplay?.()
  }

  const name = levels.find(item => item.id === level)!.label
  const theirs = last === null ? '' : `Computer dropped in column ${columnOf(last)}. `
  const message = result === 'win' ? `Four in a row! You beat ${name}.`
    : result === 'loss' ? `${theirs}That makes four for the computer.`
    : result === 'draw' ? 'The board is full. A draw.'
    : turn === 1 ? last === null ? 'The computer starts this one.' : `You dropped in column ${columnOf(last)}. The computer is thinking.`
    : last === null ? 'Your move. Pick a column.' : `${theirs}Your move.`

  return <div className="game-content fr-game">
    <div className="game-metrics">
      <Metric label="Your wins" value={bests[`fourWins${suffixes[level]}`] ?? 0} />
      <Metric label="Draws" value={bests[`fourDraws${suffixes[level]}`] ?? 0} />
      <Metric label="Computer wins" value={bests[`fourLosses${suffixes[level]}`] ?? 0} />
    </div>
    <div className="fr-layout">
      <div className="fr-top">
        <Choice label="Level" value={level} options={levels} onChange={choose} disabled={playing} />
        <div className="fr-players">
          <span className={myTurn ? 'is-turn' : ''}><Disc player={0} />You</span>
          <span className={!outcome && turn === 1 ? 'is-turn' : ''}><Disc player={1} />Computer</span>
        </div>
        <p className="game-status" role="status">{message}</p>
      </div>
      <Board cells={cells} last={last} line={line} turn={myTurn ? 0 : null} names={['You', 'Computer']} onDrop={drop} />
      <div className="fr-bottom" ref={after}>
        {outcome && <ResultCard title={result === 'win' ? 'You win!' : result === 'loss' ? 'Computer wins' : 'Draw'}
          detail={`${name} level. ${starter === 0 ? 'The computer' : 'You'} will start the next game.`}
          onReplay={onReplay && again} onExit={onExit} />}
        <div className="fr-actions">
          {!outcome && <button type="button" className="game-button game-button-quiet fr-small" disabled={!canUndo} onClick={undo}>
            {level === 'expert' ? 'No undo on Expert' : `Undo (${undos} left)`}</button>}
          <SoundToggle on={sound.on} toggle={sound.toggle} />
        </div>
        <HowToPlay><p>Take turns dropping discs. The first to line up four across, down or diagonally wins. Who starts swaps each time you play again.</p>
          <p>Click or tap a column. Keyboard: left and right choose a column, Enter, Space or down drops, and 1 to 7 drop straight in. Undo takes back your move and the reply.</p></HowToPlay>
      </div>
    </div>
  </div>
}

function FourRowDuo({ onActive, onComplete, onReplay, onExit }: GameProps) {
  const [typed, setTyped] = useState(duoNames)
  const [tally, setTally] = useState(duoTally)
  const { cells, last, turn, outcome, line, moves, setMoves, starter, sound, after } = useMatch(duoStarter)
  const recorded = useRef(false)
  const playing = moves.length > 0 && !outcome
  const names: [string, string] = [typed[0].trim() || 'Player 1', typed[1].trim() || 'Player 2']

  useEffect(() => { onActive(playing) }, [playing, onActive])
  useEffect(() => () => onActive(false), [onActive])
  const winner = outcome && outcome !== 'draw' ? outcome.winner : null
  const result = !outcome ? null : winner === 0 ? 'player-1-win' : winner === 1 ? 'player-2-win' : 'draw'
  const play = sound.play
  useEffect(() => {
    if (!result || recorded.current) return
    recorded.current = true
    play('win')
    duoStarter = (winner === null ? 1 - starter : 1 - winner) as FourPlayer
    duoTally = winner === null ? { ...duoTally, draws: duoTally.draws + 1 }
      : { ...duoTally, wins: duoTally.wins.map((wins, i) => wins + Number(i === winner)) }
    setTally(duoTally)
    onComplete?.(result)
  }, [result, winner, starter, play, onComplete])

  function drop(column: number) {
    if (outcome) return
    sound.play('hit')
    setMoves([...moves, column])
  }
  function rename(player: FourPlayer, value: string) {
    const next: [string, string] = [...typed]
    next[player] = value.slice(0, 16)
    duoNames = next
    setTyped(next)
  }
  const before = last === null ? '' : `${names[1 - turn]} dropped in column ${columnOf(last)}. `
  const message = winner !== null ? `${names[winner]} lines up four.`
    : outcome ? 'The board is full. A draw.'
    : `${before}${names[turn]} to move.`

  return <div className="game-content game-duo fr-game">
    <div className="fr-layout">
      <div className="fr-top">
        <div className="fr-players">
          {([0, 1] as const).map(player => <label key={player} className={!outcome && turn === player ? 'is-turn' : ''}>
            <Disc player={player} />
            <input value={typed[player]} maxLength={16} placeholder={`Player ${player + 1}`} aria-label={`Player ${player + 1} name`}
              onChange={event => rename(player, event.target.value)} />
            <b title="Games won">{tally.wins[player]}</b>
          </label>)}
        </div>
        <p className="fr-draws">Games won this visit. Draws: {tally.draws}</p>
        <p className="game-status" role="status">{message}</p>
      </div>
      <Board cells={cells} last={last} line={line} turn={outcome ? null : turn} names={names} onDrop={drop} />
      <div className="fr-bottom" ref={after}>
        {outcome && <ResultCard title={winner === null ? 'Draw' : `${names[winner]} wins!`}
          detail={`${names[duoStarter]} starts the next game.`} onReplay={onReplay} onExit={onExit} />}
        <div className="fr-actions"><SoundToggle on={sound.on} toggle={sound.toggle} /></div>
        <HowToPlay><p>Take turns dropping discs. The first to line up four across, down or diagonally wins. The loser starts the next game.</p>
          <p>Click or tap a column. Keyboard: left and right choose a column, Enter, Space or down drops, and 1 to 7 drop straight in.</p></HowToPlay>
      </div>
    </div>
  </div>
}
