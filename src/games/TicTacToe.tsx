import { useCallback, useEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { computerMoveAt, ticOutcome, winningLines } from './rules'
import type { Mark, Outcome, TicLevel } from './rules'
import { ticMoment, boardString } from './tictactoe-moments'
import { Choice, HowToPlay, Metric, ResultCard } from './shared'
import type { GameProps } from './shared'
import './skill.css'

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

export function TicTacToe({ bests, onRecord, onActive, onComplete, onActivity, onMoment, onReplay, onExit }: GameProps) {
  const [level, setLevel] = useState(lastLevel)
  const [board, setBoard] = useState<Mark[]>(empty)
  const [turn, setTurn] = useState<'X' | 'O'>(starter)
  const [outcome, setOutcome] = useState<Outcome>(null)
  const busy = useRef(false)
  const recorded = useRef(false)
  const started = useRef(false)
  const grid = useRef<HTMLDivElement>(null)
  const after = useRef<HTMLDivElement>(null)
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
  useEffect(() => {
    if (outcome) after.current?.querySelector('button')?.focus({ preventScroll: true })
  }, [outcome])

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
  function choose(next: TicLevel) {
    if (next === level) return
    lastLevel = next
    setLevel(next)
    setBoard(empty())
    setTurn(starter)
    setOutcome(null)
    busy.current = recorded.current = started.current = false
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
  return <div className="game-content">
    <div className="game-metrics skill-metrics">
      <Metric label="Your wins" value={wins} />
      <Metric label="Draws" value={draws} />
      <Metric label="Computer wins" value={losses} />
    </div>
    <HowToPlay><p>You are X. Make a line of three across, down or diagonally. Easy plays mostly at random, Clever wins and blocks but can be forked, and Unbeatable never slips. Who starts swaps each time you play again. Keyboard: arrows move between squares and 1 to 9 play a square.</p></HowToPlay>
    <div className="skill-ttt-layout">
      <div className="skill-ttt-controls">
        <Choice label="Level" value={level} options={levels} onChange={choose} disabled={playing} />
        <div className="game-ttt-players">
          <span className={turn === 'X' && !outcome ? 'game-player-current' : ''}>✕ YOU <b>{tally.X}</b></span>
          <span>DRAWS <b>{tally.draw}</b></span>
          <span className={turn === 'O' && !outcome ? 'game-player-current' : ''}>◯ COMPUTER <b>{tally.O}</b></span>
        </div>
      </div>
      <div className="game-ttt skill-ttt" role="group" aria-label="Tic-tac-toe board" ref={grid} tabIndex={0} onKeyDown={keys}>
        {board.map((mark, i) => <button type="button" key={i}
          className={`game-ttt-cell ${mark === 'X' ? 'game-ttt-x' : mark === 'O' ? 'game-ttt-o' : ''} ${line?.includes(i) ? 'skill-ttt-won' : ''}`}
          disabled={!!mark || turn === 'O' || !!outcome} onClick={() => play(i)}
          aria-label={`Row ${Math.floor(i / 3) + 1}, column ${i % 3 + 1}: ${mark ?? 'empty'}`}>
          {mark && <>
            <span className="skill-sr" aria-hidden="true">{mark === 'X' ? '✕' : '◯'}</span>
            <svg viewBox="0 0 100 100" aria-hidden="true">{mark === 'X'
              ? <><path d="M26 26 74 74" pathLength="1" /><path d="M74 26 26 74" pathLength="1" /></>
              : <circle cx="50" cy="50" r="27" pathLength="1" />}</svg>
          </>}
        </button>)}
        {line && <svg className="skill-ttt-line" viewBox="0 0 300 300" aria-hidden="true">
          <line x1={line[0] % 3 * 100 + 50} y1={Math.floor(line[0] / 3) * 100 + 50}
            x2={line[2] % 3 * 100 + 50} y2={Math.floor(line[2] / 3) * 100 + 50} pathLength="1" />
        </svg>}
      </div>
      <div className="skill-ttt-after" ref={after}>
        <p className="game-status" role="status">{message}</p>
        {outcome && <ResultCard title={outcome === 'X' ? 'You win!' : outcome === 'O' ? 'Computer wins' : 'Draw'}
          detail={`${name} level. ${starter === 'X' ? 'The computer' : 'You'} will start the next game.`}
          onReplay={onReplay && again} onExit={onExit} />}
        <p className="game-hint">A connected companion roots for the computer.</p>
      </div>
    </div>
  </div>
}
