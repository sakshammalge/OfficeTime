import { useCallback, useEffect, useRef, useState } from 'react'
import { computerMove, ticOutcome } from './rules'
import type { Mark, Outcome } from './rules'
import { ticMoment, boardString } from './tictactoe-moments'
import { Metric } from './shared'
import type { GameProps } from './shared'

export function TicTacToe({ bests, onRecord, onActive, onComplete, onActivity, onMoment }: GameProps) {
  const [board, setBoard] = useState<Mark[]>(Array<Mark>(9).fill(null))
  const [turn, setTurn] = useState<'X' | 'O'>('X')
  const [outcome, setOutcome] = useState<Outcome>(null)
  const busy = useRef(false)
  const recorded = useRef(false)
  const started = useRef(false)
  const complete = useCallback((result: Outcome, final: Mark[]) => {
    if (!result || recorded.current) return
    recorded.current = true
    onMoment?.({ game: 'tictactoe', event: result === 'X' ? 'win' : result === 'O' ? 'loss' : 'draw', board: boardString(final) })
    busy.current = true
    setOutcome(result)
    onActive(false)
    onRecord(result === 'X' ? 'tttWins' : result === 'O' ? 'tttLosses' : 'tttDraws', 1, 'add')
    onComplete?.(result === 'X' ? 'win' : result === 'O' ? 'loss' : 'draw')
  }, [onActive, onRecord, onComplete, onMoment])
  useEffect(() => {
    onActive(false)
    return () => onActive(false)
  }, [onActive])
  useEffect(() => {
    if (turn !== 'O' || outcome) return
    const timer = setTimeout(() => {
      const index = computerMove(board)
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
    }, 350)
    return () => clearTimeout(timer)
  }, [board, turn, outcome, complete, onActivity, onMoment])

  function play(index: number) {
    if (busy.current || turn !== 'X' || board[index] || outcome) return
    busy.current = true
    onActive(true)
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
  const message = outcome === 'X' ? 'Three in a row! A well-earned victory.'
    : outcome === 'O' ? 'The computer found a line. Another round, another possibility.'
    : outcome === 'draw' ? 'A perfect standoff. Against an optimal opponent, a draw is a win for your strategy.'
    : turn === 'O' ? 'The computer is thinking…' : 'Your move. You are X.'
  return <div className="game-content">
    <div className="game-metrics">
      <Metric label="Your wins" value={bests.tttWins ?? 0} />
      <Metric label="Draws" value={bests.tttDraws ?? 0} />
      <Metric label="Computer wins" value={bests.tttLosses ?? 0} />
    </div>
    <p className="game-rules">You are X and move first. Make a line of three horizontally, vertically, or diagonally. The local computer plays optimally — can you hold it to a draw?</p>
    <div className="game-ttt-players"><span className={turn === 'X' && !outcome ? 'game-player-current' : ''}>✕ YOU</span>
      <span className={turn === 'O' && !outcome ? 'game-player-current' : ''}>◯ COMPUTER</span></div>
    <div className="game-ttt" aria-label="Tic-tac-toe board">
      {board.map((mark, i) => <button type="button" key={i}
        className={`game-ttt-cell ${mark === 'X' ? 'game-ttt-x' : mark === 'O' ? 'game-ttt-o' : ''}`}
        disabled={!!mark || turn === 'O' || !!outcome} onClick={() => play(i)}
        aria-label={`Row ${Math.floor(i / 3) + 1}, column ${i % 3 + 1}: ${mark ?? 'empty'}`}>
        <span aria-hidden="true">{mark === 'X' ? '✕' : mark === 'O' ? '◯' : ''}</span>
      </button>)}
    </div>
    <p className="game-status" role="status">{message}</p>
    <p className="game-hint">Your desk companion roots for the computer when connected to the AI. The game itself runs entirely in your browser, with no waiting room. Just you, a clever opponent, and nine possibilities.</p>
  </div>
}
