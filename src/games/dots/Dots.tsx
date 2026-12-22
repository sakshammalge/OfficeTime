import { useEffect, useRef, useState } from 'react'
import { DOTS_SIZES, DOTS_SIZE_LABELS, dotsOver, dotsScores, drawLine, newDots, type DotsSize } from '../dots-rules'
import type { SetupSection } from '../../themes/kit'
import { Button } from '../../ui'
import { ResultScreen } from '../frame/ResultScreen'
import { SetupScreen } from '../frame/SetupScreen'
import { Stage } from '../frame/Stage'
import { StatCard } from '../frame/StatCard'
import { useRetroSound } from '../retro/sound'
import { HowToPlay, type GameProps } from '../shared'
import { SoundButton } from '../versus'
import { opponentSection, type Opponent, useFromTop } from '../versus-options'
import { chooseEdge, type DotsLevel } from './ai'
import { DotsArt, DotsBoard, PlayersPanel, Ranking } from './Board'
import { sampleBoard } from './sample'
import { closedBox } from './lines'
import './dots.css'

const THINK_MS = 650
const sizes = (Object.keys(DOTS_SIZES) as DotsSize[]).map(id => ({ value: id, label: DOTS_SIZE_LABELS[id] }))
const levels = [
  { value: 'easy', label: 'Easy', note: 'Draws at random and misses some boxes' },
  { value: 'clever', label: 'Clever', note: 'Takes boxes and avoids handing them over' },
  { value: 'expert', label: 'Expert', note: 'Counts chains' },
]
const levelName: Record<DotsLevel, string> = { easy: 'Easy', clever: 'Clever', expert: 'Expert' }
const counts = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => ({ value: String(from + i), label: String(from + i) }))
const defaultNames = () => Array.from({ length: 6 }, (_, i) => `Player ${i + 1}`)

type Config = { size: DotsSize; names: string[]; level: DotsLevel | null }
// Remembered for this visit only.
let lastOpponent: Opponent = 'solo'
let soloSetup = { opponents: 1, level: 'clever' as DotsLevel, size: 'medium' as DotsSize }
let duoSetup = { count: 2, names: defaultNames(), size: 'medium' as DotsSize }
type Replay = { config: Config; first: number; wins: number[] }
let again: Replay | null = null
const keepForReplay = (next: Replay) => { again = next }

const computers = (count: number) => count === 1 ? ['Computer'] : Array.from({ length: count }, (_, i) => `Computer ${i + 1}`)

function configFor(solo: boolean): Replay {
  const config: Config = solo ? { size: soloSetup.size, level: soloSetup.level, names: ['You', ...computers(soloSetup.opponents)] }
    : { size: duoSetup.size, level: null, names: duoSetup.names.slice(0, duoSetup.count).map((name, i) => name.trim() || `Player ${i + 1}`) }
  return { config, first: 0, wins: config.names.map(() => 0) }
}

export function Dots(props: GameProps) {
  return props.mode || !props.onChooseMode ? <DotsMatch {...props} /> : <DotsSetup {...props} />
}

function DotsMatch(props: GameProps) {
  const solo = props.mode !== 'duo'
  const [start] = useState(() => again && (again.config.level !== null) === solo ? again : configFor(solo))
  useEffect(() => { again = null }, [])
  return <Match {...props} {...start} />
}

const howTo = <HowToPlay><p>Take turns drawing one line between two neighbouring dots. Draw the fourth side of a box and it is yours, and you go again. When every box is taken, the most boxes wins.</p>
  <p>Keyboard: arrow keys move between lines, Enter or Space draws. On the large board a finger taps a line once to preview it and again to draw it.</p></HowToPlay>

function DotsSetup({ onChooseMode }: GameProps) {
  const [opponent, setOpponent] = useState(lastOpponent)
  const [solo, setSolo] = useState(soloSetup)
  const [duo, setDuo] = useState(duoSetup)
  const size = opponent === 'duo' ? duo.size : solo.size
  const n = DOTS_SIZES[size]
  const setSize = (value: string) => {
    setSolo({ ...solo, size: value as DotsSize })
    setDuo({ ...duo, size: value as DotsSize })
  }
  const board: SetupSection = { id: 'board', kind: 'board', label: 'Board size', value: size, options: sizes, onChange: setSize }
  const sections: SetupSection[] = [opponentSection(opponent, setOpponent, '2 to 6 players'),
    ...opponent === 'solo' ? [
      { id: 'computers', kind: 'count' as const, label: 'Computers', value: String(solo.opponents), options: counts(1, 3), onChange: (value: string) => setSolo({ ...solo, opponents: Number(value) }) },
      { id: 'level', kind: 'level' as const, label: 'Level', value: solo.level, options: levels, onChange: (value: string) => setSolo({ ...solo, level: value as DotsLevel }) },
      board,
    ] : opponent === 'duo' ? [
      { id: 'players', kind: 'count' as const, label: 'Players', value: String(duo.count), options: counts(2, 6), onChange: (value: string) => setDuo({ ...duo, count: Number(value) }) },
      { id: 'names', kind: 'names' as const, label: 'Names', value: '', options: [], onChange: () => {},
        custom: <div className="dots-names">{duo.names.slice(0, duo.count).map((name, i) =>
          <label key={i}>Player {i + 1} name
            <input value={name} maxLength={16} autoComplete="off" onFocus={event => event.target.select()}
              onChange={event => setDuo({ ...duo, names: duo.names.map((old, j) => i === j ? event.target.value : old) })} />
          </label>)}</div> },
      board,
    ] : [],
  ]
  const summary = opponent === 'online' ? 'Choose the board in the room, then share the code.'
    : opponent === 'duo' ? `${duo.count} players, ${n * n} boxes.`
    : `You and ${solo.opponents} ${levelName[solo.level]} computer${solo.opponents > 1 ? 's' : ''}. ${n * n} boxes, you move first.`
  return <>
    <SetupScreen game="dots" title="Set up Dots & Boxes" intro="Draw the fourth side of a box to claim it and move again."
      sections={sections} summary={summary}
      preview={<DotsArt n={n} {...sampleBoard(n)} label={`A ${n} by ${n} board`} />} previewCaption={`${n} by ${n} board`}
      start={{ label: 'Start game', onClick: () => {
        lastOpponent = opponent
        soloSetup = solo
        duoSetup = duo
        again = null
        onChooseMode!(opponent)
      } }} />
    {howTo}
  </>
}

function Match({ bests, config, first, wins, onActive, onComplete, onRecord, onReplay, onExit, onChooseMode }: GameProps & Replay) {
  const { names, level, size } = config
  const n = DOTS_SIZES[size]
  const [game, setGame] = useState(() => ({ board: newDots(n, names.length, first), last: null as number | null }))
  const { board, last } = game
  const sound = useRetroSound()
  const { play } = sound
  const reported = useRef(false)
  const over = dotsOver(board)
  const scores = dotsScores(board)
  const computer = level !== null && board.turn !== 0 && !over
  useFromTop(over)
  const best = Math.max(...scores)
  const leaders = scores.flatMap((score, slot) => score === best ? [slot] : [])
  const tally = wins.map((count, slot) => count + (over && leaders.length === 1 && leaders[0] === slot ? 1 : 0))
  const players = names.map((name, slot) => ({ name, boxes: scores[slot], wins: tally[slot] }))

  function draw(edge: number) {
    setGame(current => {
      const next = drawLine(current.board, edge)
      return next ? { board: next, last: edge } : current
    })
  }

  useEffect(() => { onActive(!over && last !== null) }, [over, last, onActive])
  useEffect(() => () => onActive(false), [onActive])
  useEffect(() => {
    if (last !== null) play(closedBox(n, board.boxes, last) ? 'eat' : 'hit')
  }, [n, board, last, play])
  useEffect(() => {
    if (!computer || !level) return
    const timer = window.setTimeout(() => draw(chooseEdge(board, level)), THINK_MS)
    return () => window.clearTimeout(timer)
  }, [board, computer, level])
  useEffect(() => {
    if (!over || reported.current) return
    reported.current = true
    const final = dotsScores(board)
    if (level) {
      const rival = Math.max(...final.slice(1))
      const outcome = final[0] > rival ? 'win' : final[0] === rival ? 'draw' : 'loss'
      onRecord(`${outcome === 'win' ? 'dotsWins' : outcome === 'draw' ? 'dotsDraws' : 'dotsLosses'}${levelName[level]}`, 1, 'add')
      play(outcome === 'loss' ? 'over' : 'win')
      onComplete?.(outcome)
    } else {
      play('win')
      onComplete?.(final.length > 2 ? 'completed' : final[0] === final[1] ? 'draw' : final[0] > final[1] ? 'player-1-win' : 'player-2-win')
    }
  }, [over, board, level, onRecord, onComplete, play])

  const name = names[board.turn]
  const goesAgain = closedBox(n, board.boxes, last) // closing a box keeps the turn
  const title = leaders.length > 1 ? level && !leaders.includes(0) ? `${leaders.map(slot => names[slot]).join(' and ')} tie` : 'It\u2019s a tie!'
    : level && leaders[0] === 0 ? 'You win!' : `${names[leaders[0]]} wins!`
  const status = over ? `${title} All ${n * n} boxes are taken.`
    : computer ? `${name} is ${goesAgain ? 'drawing again' : 'thinking'}.`
    : level ? goesAgain ? 'You closed a box. Draw again.' : 'Your turn. Draw a line.'
    : goesAgain ? `${name} closed a box and draws again.` : `${name}\u2019s turn. Draw a line.`

  const taken = board.boxes.filter(box => box !== null).length
  const record = (['Wins', 'Draws', 'Losses'] as const).map(kind => bests[`dots${kind}${level ? levelName[level] : ''}`] ?? 0)

  if (over) {
    const rival = Math.max(...scores.slice(1))
    const outcome = !level ? leaders.length > 1 ? 'draw' : 'done' : scores[0] > rival ? 'win' : scores[0] === rival ? 'draw' : 'loss'
    return <>
      <ResultScreen game="dots" outcome={outcome} status={status} title={title}
        detail={level ? `${levelName[level]} level, ${n} by ${n} board.` : `${names[(first + 1) % names.length]} starts the next game.`}
        stats={level ? [{ label: 'Your boxes', value: scores[0] }, { label: names.length > 2 ? 'Best computer' : 'Computer', value: rival }, { label: 'Wins at this level', value: record[0] }]
          : [{ label: 'Boxes', value: n * n }, { label: 'Most claimed', value: best }]}
        board={<DotsArt n={n} edges={board.edges} boxes={board.boxes} label="The final board" />} boardCaption="The final board"
        primary={{ label: 'Play again', icon: 'restart', onClick: () => {
          keepForReplay({ config, first: (first + 1) % names.length, wins: tally })
          onReplay?.()
        } }}
        actions={[
          ...onChooseMode ? [{ label: 'Change setup', icon: 'settings' as const, onClick: () => onChooseMode(null) }] : [],
          ...onExit ? [{ label: 'Back to arcade', icon: 'grid' as const, onClick: onExit }] : [],
        ]}>
        <Ranking players={players} />
        {tally.some(Boolean) && <p className="dots-tally">Games won this visit: {names.flatMap((item, i) => tally[i] ? [`${item} ${tally[i]}`] : []).join(', ')}</p>}
      </ResultScreen>
      {howTo}
    </>
  }

  return <Stage game="dots" className={`game-content dots-game dots-stage-${names.length}`}
    status={<p className="game-status" role="status">{status}</p>}
    left={<PlayersPanel players={players} turn={board.turn} />}
    right={<>
      <StatCard label="Boxes left" value={n * n - taken} detail={`of ${n * n}`} />
      {level && <StatCard label={`Your record, ${levelName[level]}`} value={`${record[0]} ${record[0] === 1 ? 'win' : 'wins'}`} detail={`${record[1]} ${record[1] === 1 ? 'draw' : 'draws'}, ${record[2]} ${record[2] === 1 ? 'loss' : 'losses'}`} />}
    </>}
    board={<DotsBoard n={n} edges={board.edges} boxes={board.boxes} last={last} names={names} turn={board.turn}
      disabled={computer} onDraw={draw} autoFocus />}
    footer={<>
      {onChooseMode && last === null && <Button size="s" icon="settings" onClick={() => onChooseMode(null)}>Change setup</Button>}
      <SoundButton on={sound.on} toggle={sound.toggle} />
      {howTo}
    </>} />
}
