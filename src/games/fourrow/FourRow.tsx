import { useEffect, useRef, useState } from 'react'
import { dropDisc, fourOutcome, newFourCells, FOUR_COLUMNS } from '../four-rules'
import type { FourCells, FourPlayer } from '../four-rules'
import { HowToPlay } from '../shared'
import { Button } from '../../ui'
import { PlayerCard } from '../frame/PlayerCard'
import { ResultScreen } from '../frame/ResultScreen'
import { SetupScreen } from '../frame/SetupScreen'
import { Stage } from '../frame/Stage'
import type { GameProps } from '../shared'
import { useRetroSound } from '../retro/sound'
import { chooseColumn } from './ai'
import type { FourLevel } from './ai'
import { Board, Disc, MiniBoard, SoundToggle } from './Board'
import './fourrow.css'

const levels = [
  { id: 'easy', label: 'Easy', hint: 'Plays casually and sometimes misses a block' },
  { id: 'clever', label: 'Clever', hint: 'Looks a few moves ahead' },
  { id: 'expert', label: 'Expert', hint: 'Looks far ahead. No undo' },
] as const
const suffixes: Record<FourLevel, string> = { easy: 'Easy', clever: 'Clever', expert: 'Expert' }
const UNDOS = 3
let lastLevel: FourLevel = 'clever'
let lastOpponent: 'solo' | 'duo' | 'online' = 'solo'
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
  if (props.mode === 'duo') return <FourRowDuo {...props} />
  return props.mode === 'solo' || !props.onChooseMode ? <FourRowSolo {...props} /> : <FourRowSetup {...props} />
}

// A few discs on an empty rack, to show what the two players look like.
const preview = replayMoves(0, [3, 3, 2, 4, 4, 2]).cells
type Opponent = 'solo' | 'duo' | 'online'

function FourRowSetup({ onChooseMode }: GameProps) {
  const [opponent, setOpponent] = useState<Opponent>(lastOpponent)
  const [level, setLevel] = useState(lastLevel)
  return <>
    <SetupScreen game="fourrow" title="Set up Four in a Row" intro="Line up four discs before your rival does."
      sections={[
        { id: 'opponent', kind: 'opponent', label: 'Who you play', value: opponent, onChange: value => setOpponent(value as Opponent), options: [
          { value: 'solo', label: 'Against the computer', note: 'On your own. Your companion may cheer along.' },
          { value: 'duo', label: 'Pass and play', note: 'Two players share this screen and take turns.' },
          { value: 'online', label: 'Online with friends', note: 'Each on your own device, with a room code.' },
        ] },
        ...opponent === 'solo' ? [{ id: 'level', kind: 'level' as const, label: 'Level', value: level, onChange: (value: string) => setLevel(value as FourLevel),
          options: levels.map(item => ({ value: item.id, label: item.label, note: item.hint })) }] : [],
      ]}
      preview={<div className="fr-preview"><MiniBoard cells={preview} line={[]} label="An example board" /></div>}
      previewCaption="7 columns, 6 rows"
      start={{ label: 'Start game', onClick: () => { lastOpponent = opponent; lastLevel = level; onChooseMode?.(opponent) } }} />
    <HowToPlay>{soloRules}</HowToPlay>
  </>
}

const soloRules = <><p>Take turns dropping discs. The first to line up four across, down or diagonally wins. Who starts swaps each time you play again.</p>
  <p>Click or tap a column. Keyboard: left and right choose a column, Enter, Space or down drops, and 1 to 7 drop straight in. Undo takes back your move and the reply.</p></>

// Moves, sound and the focus hand-off at the end are the same for both.
function useMatch(first: FourPlayer) {
  const [starter] = useState(first)
  const [moves, setMoves] = useState<number[]>([])
  const match = replayMoves(starter, moves)
  const sound = useRetroSound()
  return { ...match, starter, moves, setMoves, sound, line: match.outcome && match.outcome !== 'draw' ? match.outcome.line : [] }
}

function FourRowSolo({ bests, onRecord, onActive, onComplete, onReplay, onExit, onChooseMode }: GameProps) {
  const [level] = useState(lastLevel)
  const [undos, setUndos] = useState(UNDOS)
  const { cells, last, turn, outcome, line, moves, setMoves, starter, sound } = useMatch(soloStarter)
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

  const wins = bests[`fourWins${suffixes[level]}`] ?? 0
  const losses = bests[`fourLosses${suffixes[level]}`] ?? 0
  const draws = bests[`fourDraws${suffixes[level]}`] ?? 0

  if (result) return <>
    <ResultScreen game="fourrow" outcome={result} status={message}
      title={result === 'win' ? 'You beat the computer' : result === 'loss' ? 'The computer wins' : 'A draw'}
      detail={`${name} level. ${starter === 0 ? 'The computer' : 'You'} will start the next game.`}
      stats={[{ label: 'Wins, you to computer', value: `${wins} to ${losses}` }, { label: 'Moves', value: moves.length }]}
      board={<MiniBoard cells={cells} line={line} label={result === 'draw' ? 'The final board' : 'The final board, winning four ringed'} />}
      primary={{ label: 'Play again', icon: 'restart', onClick: again }}
      actions={[
        ...onChooseMode ? [{ label: 'Change level', icon: 'settings' as const, onClick: () => onChooseMode(null) }] : [],
        ...onExit ? [{ label: 'Back to arcade', icon: 'grid' as const, onClick: onExit }] : [],
      ]} />
    <HowToPlay>{soloRules}</HowToPlay>
  </>

  return <Stage game="fourrow" className="game-content fr-game" ratio={7 / 6}
    status={<p className="game-status" role="status">{message}</p>}
    left={<PlayerCard name="You" token={<Disc player={0} />} detail="Star discs" wins={wins} active={myTurn} />}
    right={<PlayerCard name="Computer" token={<Disc player={1} />} detail={`${name} level`} wins={losses} active={turn === 1} />}
    board={<Board cells={cells} last={last} line={line} turn={myTurn ? 0 : null} names={['You', 'Computer']} onDrop={drop} />}
    footer={<>
      <Button icon="undo" disabled={!canUndo} onClick={undo}>{level === 'expert' ? 'No undo on Expert' : `Undo (${undos} left)`}</Button>
      {draws > 0 && <p className="fr-draws">Draws: {draws}</p>}
      <SoundToggle on={sound.on} toggle={sound.toggle} />
      <HowToPlay>{soloRules}</HowToPlay>
    </>} />
}

function FourRowDuo({ onActive, onComplete, onReplay, onExit, onChooseMode }: GameProps) {
  const [typed, setTyped] = useState(duoNames)
  const [tally, setTally] = useState(duoTally)
  const { cells, last, turn, outcome, line, moves, setMoves, starter, sound } = useMatch(duoStarter)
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

  const rules = <HowToPlay><p>Take turns dropping discs. The first to line up four across, down or diagonally wins. The loser starts the next game.</p>
    <p>Click or tap a column. Keyboard: left and right choose a column, Enter, Space or down drops, and 1 to 7 drop straight in.</p></HowToPlay>

  if (result) return <>
    <ResultScreen game="fourrow" outcome={winner === null ? 'draw' : 'done'} status={message}
      title={winner === null ? 'Draw' : `${names[winner]} wins!`} detail={`${names[duoStarter]} starts the next game.`}
      stats={[...([0, 1] as const).map(player => ({ label: `${names[player]} has won`, value: tally.wins[player] })), { label: 'Draws', value: tally.draws }]}
      board={<MiniBoard cells={cells} line={line} label={winner === null ? 'The final board' : 'The final board, winning four ringed'} />}
      primary={{ label: 'Play again', icon: 'restart', onClick: () => onReplay?.() }}
      actions={[
        ...onChooseMode ? [{ label: 'Change setup', icon: 'settings' as const, onClick: () => onChooseMode(null) }] : [],
        ...onExit ? [{ label: 'Back to arcade', icon: 'grid' as const, onClick: onExit }] : [],
      ]} />
    {rules}
  </>

  const card = (player: FourPlayer) => <PlayerCard token={<Disc player={player} />} wins={tally.wins[player]} active={turn === player}
    name={<input value={typed[player]} maxLength={16} placeholder={`Player ${player + 1}`} aria-label={`Player ${player + 1} name`} onChange={event => rename(player, event.target.value)} />} />
  return <Stage game="fourrow" className="game-content game-duo fr-game" ratio={7 / 6}
    status={<p className="game-status" role="status">{message}</p>} left={card(0)} right={card(1)}
    board={<Board cells={cells} last={last} line={line} turn={turn} names={names} onDrop={drop} />}
    footer={<>
      <p className="fr-draws">Games won this visit. Draws: {tally.draws}</p>
      <SoundToggle on={sound.on} toggle={sound.toggle} />
      {rules}
    </>} />
}
