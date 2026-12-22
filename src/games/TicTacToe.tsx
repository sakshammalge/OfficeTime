import { useCallback, useEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { computerMoveAt, ticOutcome, winningLines } from './rules'
import type { Mark, Outcome, TicLevel } from './rules'
import { ticMoment, boardString } from './tictactoe-moments'
import { HowToPlay } from './shared'
import type { GameProps } from './shared'
import { Button } from '../ui'
import { PlayerCard } from './frame/PlayerCard'
import { ResultScreen } from './frame/ResultScreen'
import { SetupScreen } from './frame/SetupScreen'
import { Stage } from './frame/Stage'
import { StatCard } from './frame/StatCard'
import { useFromTop } from './versus-options'
import './versus.css'
import './tictactoe.css'

const levels = [
  { id: 'easy', label: 'Easy', hint: 'Mostly random moves' },
  { id: 'clever', label: 'Clever', hint: 'Wins and blocks, but can be forked' },
  { id: 'unbeatable', label: 'Unbeatable', hint: 'Never makes a mistake' },
] as const
const suffixes: Record<TicLevel, string> = { easy: 'Easy', clever: 'Clever', unbeatable: '' }
const empty = () => Array<Mark>(9).fill(null)
let lastLevel: TicLevel = 'clever'
let starter: 'X' | 'O' = 'X'
const tallies: Record<TicLevel, { X: number; draw: number; O: number }> = {
  easy: { X: 0, draw: 0, O: 0 }, clever: { X: 0, draw: 0, O: 0 }, unbeatable: { X: 0, draw: 0, O: 0 },
}

// Drawn twice: an outline underneath for the themes that ink their marks, then the colour.
function Cross() {
  return <><path pathLength="1" d="M24 25Q52 49 77 76" /><path pathLength="1" d="M76 23Q49 52 24 78" /></>
}
const Ring = () => <path pathLength="1" d="M52 22C70 21 80 36 79 52 78 68 65 79 49 78 33 77 20 66 21 49 22 34 33 23 57 23" />
function Stroke({ mark }: { mark: 'X' | 'O' }) {
  const Shape = mark === 'X' ? Cross : Ring
  return <svg className={`ttt-mark ttt-${mark.toLowerCase()}`} viewBox="0 0 100 100" aria-hidden="true">
    <g className="ttt-edge"><Shape /></g><g className="ttt-ink"><Shape /></g>
  </svg>
}
function WinLine({ line }: { line: readonly number[] }) {
  const x = (cell: number) => cell % 3 * 100 + 50
  const y = (cell: number) => Math.floor(cell / 3) * 100 + 50
  return <svg className="skill-ttt-line" viewBox="0 0 300 300" aria-hidden="true">
    <line x1={x(line[0])} y1={y(line[0])} x2={x(line[2])} y2={y(line[2])} pathLength="1" />
  </svg>
}
function MiniBoard({ board, line, label }: { board: Mark[]; line?: readonly number[]; label: string }) {
  return <div className="ttt-board ttt-mini" role="img" aria-label={label}>
    {board.map((mark, i) => <span key={i} className={`ttt-cell${line?.includes(i) ? ' is-won' : ''}`}>{mark && <Stroke mark={mark} />}</span>)}
    {line && <WinLine line={line} />}
  </div>
}

const howTo = <HowToPlay><p>You are X. Make a line of three across, down or diagonally. Easy plays mostly at random, Clever wins and blocks but can be forked, and Unbeatable never slips. Who starts swaps each time you play again. Keyboard: arrows move between squares and 1 to 9 play a square. If your companion is connected, it is rooting for the computer.</p></HowToPlay>

export function TicTacToe(props: GameProps) {
  return props.mode || !props.onChooseMode ? <Match {...props} /> : <Setup {...props} />
}

const sample: Mark[] = ['X', null, 'O', null, 'X', null, 'O', null, null]

function Setup({ onChooseMode }: GameProps) {
  const [level, setLevel] = useState(lastLevel)
  return <>
    <SetupScreen game="tictactoe" title="Set up Tic-Tac-Tactics" intro="You play crosses against the computer. Three in a row wins."
      sections={[{ id: 'level', kind: 'level', label: 'Level', value: level, onChange: value => setLevel(value as TicLevel),
        options: levels.map(item => ({ value: item.id, label: item.label, note: item.hint })) }]}
      preview={<MiniBoard board={sample} label="An example board" />} previewCaption="Nine squares"
      summary="Who starts swaps each time you play again."
      start={{ label: 'Start game', onClick: () => { lastLevel = level; onChooseMode!('solo') } }} />
    {howTo}
  </>
}

function Match({ bests, onRecord, onActive, onComplete, onActivity, onMoment, onReplay, onExit, onChooseMode }: GameProps) {
  const [level] = useState(lastLevel)
  const [board, setBoard] = useState<Mark[]>(empty)
  const [turn, setTurn] = useState<'X' | 'O'>(starter)
  const [outcome, setOutcome] = useState<Outcome>(null)
  const busy = useRef(false)
  const recorded = useRef(false)
  const started = useRef(false)
  const grid = useRef<HTMLDivElement>(null)
  const playing = board.includes('X') && !outcome
  const complete = useCallback((result: Outcome, final: Mark[]) => {
    if (!result || recorded.current) return
    recorded.current = true
    onMoment?.({ game: 'tictactoe', event: result === 'X' ? 'win' : result === 'O' ? 'loss' : 'draw', board: boardString(final) })
    busy.current = true
    tallies[level][result]++
    setOutcome(result)
    onActive(false)
    onRecord(`${result === 'X' ? 'tttWins' : result === 'O' ? 'tttLosses' : 'tttDraws'}${suffixes[level]}`, 1, 'add')
    onComplete?.(result === 'X' ? 'win' : result === 'O' ? 'loss' : 'draw')
  }, [level, onActive, onRecord, onComplete, onMoment])
  useEffect(() => {
    onActive(false)
    return () => onActive(false)
  }, [onActive])
  // Kept in a ref: the app re-renders several times a second, which must not restart the thinking delay.
  const reply = useRef(() => {})
  useEffect(() => {
    reply.current = () => {
      const index = computerMoveAt(board, level)
      if (index < 0) return
      const next = [...board]
      next[index] = 'O'
      onActivity?.({ kind: 'game', game: 'tictactoe', action: 'move', metrics: { filled: next.filter(Boolean).length } })
      setBoard(next)
      const result = ticOutcome(next)
      if (result) complete(result, next)
      else {
        const event = ticMoment(board, next, 'O')
        if (event) onMoment?.({ game: 'tictactoe', event, board: boardString(next) })
        busy.current = false
        setTurn('X')
      }
    }
  })
  useEffect(() => {
    if (turn !== 'O' || outcome) return
    const timer = setTimeout(() => reply.current(), 350)
    return () => clearTimeout(timer)
  }, [board, turn, outcome])
  function play(index: number) {
    if (busy.current || turn !== 'X' || board[index] || outcome) return
    busy.current = true
    onActive(true)
    // The square is about to be disabled, so keep keyboard focus on the board.
    if (grid.current?.contains(document.activeElement)) grid.current.focus({ preventScroll: true })
    const next = [...board]
    next[index] = 'X'
    onActivity?.({ kind: 'game', game: 'tictactoe', action: 'move', metrics: { filled: next.filter(Boolean).length } })
    setBoard(next)
    const result = ticOutcome(next)
    if (result) complete(result, next)
    else {
      const event = started.current ? ticMoment(board, next, 'X') : 'start'
      started.current = true
      if (event) onMoment?.({ game: 'tictactoe', event, board: boardString(next) })
      setTurn('O')
    }
  }
  function again() {
    starter = starter === 'X' ? 'O' : 'X'
    onReplay?.()
  }
  function keys(event: KeyboardEvent<HTMLDivElement>) {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    if (/^[1-9]$/.test(event.key)) {
      event.preventDefault()
      play(Number(event.key) - 1)
      return
    }
    const step = ({ ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] } as Record<string, number[]>)[event.key]
    if (!step) return
    event.preventDefault()
    const cells = [...event.currentTarget.querySelectorAll('button')]
    const from = cells.indexOf(event.target as HTMLButtonElement)
    if (from < 0) {
      (cells[4].disabled ? cells.find(cell => !cell.disabled) : cells[4])?.focus()
      return
    }
    // Nearest free square that way, staying in the same line when possible.
    const ahead = (i: number) => (Math.floor(i / 3) - Math.floor(from / 3)) * step[0] + (i % 3 - from % 3) * step[1]
    const aside = (i: number) => Math.abs(step[0] ? i % 3 - from % 3 : Math.floor(i / 3) - Math.floor(from / 3))
    const target = cells.map((_, i) => i).filter(i => !cells[i].disabled && ahead(i) > 0)
      .sort((a, b) => aside(a) - aside(b) || ahead(a) - ahead(b))[0]
    if (target !== undefined) cells[target].focus()
  }
  const line = outcome === 'X' || outcome === 'O' ? winningLines.find(cells => cells.every(i => board[i] === outcome)) : undefined
  const name = levels.find(item => item.id === level)!.label
  const message = outcome === 'X' ? `Three in a row! You beat ${name}.`
    : outcome === 'O' ? 'The computer found a line. Another round?'
    : outcome === 'draw' ? level === 'unbeatable' ? 'A perfect standoff. A draw is the best anyone can do here.' : 'A draw. Try setting up two threats at once.'
    : turn === 'O' ? 'The computer is thinking…' : 'Your move. You are X.'
  const wins = bests[`tttWins${suffixes[level]}`] ?? 0
  const draws = bests[`tttDraws${suffixes[level]}`] ?? 0
  const losses = bests[`tttLosses${suffixes[level]}`] ?? 0
  const tally = tallies[level]
  const thinking = turn === 'O' && !outcome
  useFromTop(!!outcome)
  const times = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

  if (outcome) return <>
    <ResultScreen game="tictactoe" outcome={outcome === 'X' ? 'win' : outcome === 'O' ? 'loss' : 'draw'} status={message}
      title={outcome === 'X' ? 'You win!' : outcome === 'O' ? 'Computer wins' : 'Draw'}
      detail={`${name} level. ${starter === 'X' ? 'The computer' : 'You'} will start the next game.`}
      stats={[{ label: 'Your wins', value: wins }, { label: 'Draws', value: draws }, { label: 'Computer wins', value: losses }]}
      board={<MiniBoard board={board} line={line} label={line ? 'The final board with the winning line' : 'The final board'} />}
      primary={{ label: 'Play again', icon: 'restart', onClick: again }}
      actions={[
        ...onChooseMode ? [{ label: 'Change level', icon: 'settings' as const, onClick: () => onChooseMode(null) }] : [],
        ...onExit ? [{ label: 'Back to arcade', icon: 'grid' as const, onClick: onExit }] : [],
      ]} />
    {howTo}
  </>

  return <Stage game="tictactoe" className="game-content ttt-game"
    status={<p className="game-status" role="status">{message}</p>}
    left={<PlayerCard name="You" token={<Stroke mark="X" />} detail="Crosses" wins={wins} active={!thinking} />}
    right={<PlayerCard name="Computer" token={<Stroke mark="O" />} detail={`Noughts, ${name} level`} wins={losses} active={thinking} />}
    board={<div className="game-ttt ttt-board" role="group" aria-label="Tic-tac-toe board" ref={grid} tabIndex={0} onKeyDown={keys}>
      {board.map((mark, i) => <button type="button" key={i} className="game-ttt-cell ttt-cell"
        disabled={!!mark || thinking} onClick={() => play(i)}
        aria-label={`Row ${Math.floor(i / 3) + 1}, column ${i % 3 + 1}: ${mark ?? 'empty'}`}>
        {mark ? <Stroke mark={mark} /> : !thinking && <span className="ttt-ghost"><Stroke mark="X" /></span>}
      </button>)}
    </div>}
    footer={<>
      <StatCard label="This visit" value={`You ${tally.X}, computer ${tally.O}`} detail={times(tally.draw, 'draw', 'draws')} />
      {onChooseMode && <Button icon="settings" disabled={playing} onClick={() => onChooseMode(null)}>Change level</Button>}
      {howTo}
    </>} />
}
