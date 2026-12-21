import { useEffect, useRef, useState } from 'react'
import { movePuzzle, puzzleOver, spawnTile } from './rules'
import type { Direction } from './rules'
import { Directions, Metric } from './shared'
import { directionKey } from './controls'
import type { GameProps } from './shared'

function initialBoard() { return spawnTile(spawnTile(Array<number>(16).fill(0))) }

export function Puzzle({ bests, onRecord, onActive, onComplete, onActivity }: GameProps) {
  const [board, setBoard] = useState(initialBoard)
  const latest = useRef(board)
  const [score, setScore] = useState(0)
  const total = useRef(0)
  const [over, setOver] = useState(false)
  const [won, setWon] = useState(false)
  const wonRef = useRef(false)
  const [message, setMessage] = useState('Bring matching numbers together. Your first merge is waiting.')
  useEffect(() => {
    onActive(false)
    return () => onActive(false)
  }, [onActive])

  function move(direction: Direction) {
    if (puzzleOver(latest.current)) return
    const result = movePuzzle(latest.current, direction)
    if (!result.changed) return
    const next = spawnTile(result.board)
    latest.current = next
    total.current += result.score
    onActivity?.({ kind: 'game', game: '2048', action: 'move', metrics: { score: total.current, highestTile: Math.max(...next) } })
    setBoard(next)
    setScore(total.current)
    onRecord('puzzleScore', total.current, 'max')
    const finished = puzzleOver(next)
    setOver(finished)
    onActive(!finished)
    if (finished) onComplete?.('completed')
    const reached = !wonRef.current && next.some(value => value >= 2048)
    if (reached) { wonRef.current = true; setWon(true) }
    setMessage(finished ? `No moves left. ${total.current} points in the bag. Try a new route!`
      : reached ? '2048 unlocked! A little brilliance goes a long way. Keep playing for 4096.'
      : result.score ? `A satisfying merge. +${result.score} points!`
      : 'Room to breathe. Line up your next merge.')
  }
  return <div className="game-content">
    <div className="game-metrics"><Metric label="Score" value={score} />
      <Metric label="Personal best" value={bests.puzzleScore ?? 0} />
      <Metric label="Mission" value={won ? '2048 ✓ → 4096' : 'Reach 2048'} /></div>
    <p className="game-rules">Slide all tiles; equal numbers merge once per move. A new tile appears only when the board changes. Focus the board for arrows / WASD, or use the buttons.</p>
    <div className={`game-puzzle ${over ? 'game-puzzle-over' : ''}`} tabIndex={0} role="group"
      aria-label={`Number puzzle board. Score ${score}. Use arrow keys or W A S D to move.`}
      onKeyDown={event => { const direction = directionKey(event); if (direction) move(direction) }}>
      {board.map((value, i) => <div key={i} className={`game-tile game-tile-${Math.min(value, 2048)}`}
        aria-label={`Row ${Math.floor(i / 4) + 1}, column ${i % 4 + 1}: ${value || 'empty'}`}>{value || ''}</div>)}
    </div>
    <Directions onMove={move} disabled={over} />
    <p className="game-status" role="status">{message}</p>
  </div>
}
