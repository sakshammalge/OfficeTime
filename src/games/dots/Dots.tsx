import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { DOTS_SIZES, DOTS_SIZE_LABELS, dotsOver, dotsScores, drawLine, newDots, type DotsSize } from '../dots-rules'
import { closedBox } from './lines'
import { useRetroSound } from '../retro/sound'
import { Choice, HowToPlay, ResultCard, type GameProps } from '../shared'
import { chooseEdge, type DotsLevel } from './ai'
import { DotsBoard, PlayersPanel, Ranking } from './Board'

const THINK_MS = 650
const sizes = (Object.keys(DOTS_SIZES) as DotsSize[]).map(id => ({ id, label: DOTS_SIZE_LABELS[id] }))
const levels = [
  { id: 'easy', label: 'Easy', hint: 'Draws at random and misses some boxes' },
  { id: 'clever', label: 'Clever', hint: 'Takes boxes and avoids handing them over' },
  { id: 'expert', label: 'Expert', hint: 'Counts chains' },
] as const
const levelName: Record<DotsLevel, string> = { easy: 'Easy', clever: 'Clever', expert: 'Expert' }
const counts = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => ({ id: String(from + i), label: String(from + i) }))
const defaultNames = () => Array.from({ length: 6 }, (_, i) => `Player ${i + 1}`)

type Config = { size: DotsSize; names: string[]; level: DotsLevel | null }
// Remembered for this visit only.
let soloSetup = { opponents: 1, level: 'clever' as DotsLevel, size: 'medium' as DotsSize }
let duoSetup = { count: 2, names: defaultNames(), size: 'medium' as DotsSize }
type Replay = { config: Config; first: number; wins: number[] }
let again: Replay | null = null
const keepForReplay = (next: Replay) => { again = next }

const computers = (count: number) => count === 1 ? ['Computer'] : Array.from({ length: count }, (_, i) => `Computer ${i + 1}`)

export function Dots(props: GameProps) {
  const solo = props.mode === 'solo'
  const [start, setStart] = useState(() => again && (again.config.level !== null) === solo ? again : null)
  useEffect(() => { again = null }, [])
  const begin = (config: Config) => setStart({ config, first: 0, wins: config.names.map(() => 0) })
  if (start) return <Match {...props} {...start} />
  return solo ? <SoloSetup onStart={begin} /> : <DuoSetup onStart={begin} />
}

const howTo = <HowToPlay><p>Take turns drawing one line between two neighbouring dots. Draw the fourth side of a box and it is yours, and you go again. When every box is taken, the most boxes wins.</p>
  <p>Keyboard: arrow keys move between lines, Enter or Space draws. On the large board a finger taps a line once to preview it and again to draw it.</p></HowToPlay>

function Setup({ children, onSubmit }: { children: ReactNode; onSubmit: () => void }) {
  return <div className="game-content dots-game">
    {howTo}
    <h3>Set up Dots &amp; Boxes</h3>
    <form className="game-duo-form dots-setup" onSubmit={event => { event.preventDefault(); onSubmit() }}>
      {children}
      <button type="submit" className="game-button">Start game</button>
    </form>
  </div>
}

function SoloSetup({ onStart }: { onStart: (config: Config) => void }) {
  const [setup, setSetup] = useState(soloSetup)
  return <Setup onSubmit={() => {
    soloSetup = setup
    onStart({ size: setup.size, level: setup.level, names: ['You', ...computers(setup.opponents)] })
  }}>
    <Choice label="Computers" value={String(setup.opponents)} options={counts(1, 3)} onChange={id => setSetup({ ...setup, opponents: Number(id) })} />
    <Choice label="Level" value={setup.level} options={levels} onChange={level => setSetup({ ...setup, level })} />
    <Choice label="Board size" value={setup.size} options={sizes} onChange={size => setSetup({ ...setup, size })} />
  </Setup>
}

function DuoSetup({ onStart }: { onStart: (config: Config) => void }) {
  const [setup, setSetup] = useState(duoSetup)
  return <Setup onSubmit={() => {
    duoSetup = setup
    const names = setup.names.slice(0, setup.count).map((name, i) => name.trim() || `Player ${i + 1}`)
    onStart({ size: setup.size, level: null, names })
  }}>
    <Choice label="Players" value={String(setup.count)} options={counts(2, 6)} onChange={id => setSetup({ ...setup, count: Number(id) })} />
    <div className="dots-names">{setup.names.slice(0, setup.count).map((name, i) =>
      <label key={i}>Player {i + 1} name
        <input value={name} maxLength={16} autoComplete="off" onFocus={event => event.target.select()}
          onChange={event => setSetup({ ...setup, names: setup.names.map((old, j) => i === j ? event.target.value : old) })} />
      </label>)}</div>
    <Choice label="Board size" value={setup.size} options={sizes} onChange={size => setSetup({ ...setup, size })} />
  </Setup>
}

function Match({ bests, config, first, wins, onActive, onComplete, onRecord, onReplay, onExit }: GameProps & { config: Config; first: number; wins: number[] }) {
  const { names, level, size } = config
  const n = DOTS_SIZES[size]
  const [game, setGame] = useState(() => ({ board: newDots(n, names.length, first), last: null as number | null }))
  const { board, last } = game
  const sound = useRetroSound()
  const { play } = sound
  const end = useRef<HTMLDivElement>(null)
  const reported = useRef(false)
  const over = dotsOver(board)
  const scores = dotsScores(board)
  const computer = level !== null && board.turn !== 0 && !over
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
    end.current?.focus({ preventScroll: true })
    end.current?.scrollIntoView?.({ block: 'nearest' })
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

  return <div className="game-content dots-game">
    <div className="dots-play">
      <div className="dots-top">
        {over && <div ref={end} tabIndex={-1} className="dots-end">
          <ResultCard title={title} onExit={onExit} onReplay={onReplay && (() => {
            keepForReplay({ config, first: (first + 1) % names.length, wins: tally })
            onReplay()
          })}>
            <Ranking players={players} />
            {tally.some(Boolean) && <p className="dots-tally">Games won this session: {names.flatMap((item, i) => tally[i] ? [`${item} ${'\u00d7'} ${tally[i]}`] : []).join(', ')}</p>}
          </ResultCard>
        </div>}
        <p className={over ? 'dots-sr' : 'game-status'} role="status">{status}</p>
        {!over && <PlayersPanel players={players} turn={board.turn} />}
      </div>
      <div className="dots-stage">
        <DotsBoard n={n} edges={board.edges} boxes={board.boxes} last={last} names={names} turn={board.turn}
          disabled={over || computer} onDraw={draw} autoFocus />
      </div>
      <div className="dots-bottom">
        <button type="button" className="game-button game-button-quiet dots-sound" aria-pressed={sound.on} onClick={sound.toggle}>Sound: {sound.on ? 'on' : 'off'}</button>
        {level && <p className="game-hint">{levelName[level]} level. You draw as the circle. Record: {(['Wins', 'Draws', 'Losses'] as const).map(kind => `${bests[`dots${kind}${levelName[level]}`] ?? 0} ${kind.toLowerCase()}`).join(', ')}.</p>}
        {howTo}
      </div>
    </div>
  </div>
}
