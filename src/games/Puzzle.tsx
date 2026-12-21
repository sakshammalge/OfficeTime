import { useEffect, useRef, useState } from 'react'
import { movePuzzle, movePuzzleTiles, puzzleOver, spawnTile } from './rules'
import type { Direction } from './rules'
import { Directions, HowToPlay, Metric, ResultCard } from './shared'
import { directionKey, useSwipe } from './controls'
import type { GameProps } from './shared'
import './boards.css'

const UNDOS = 3
type Tile = { id: number; value: number; index: number; kind: '' | 'new' | 'merge' | 'ghost' }
type Snapshot = { board: number[]; score: number; moves: number }
let tileId = 0

function initialBoard() { return spawnTile(spawnTile(Array<number>(16).fill(0))) }
function tilesFor(board: number[], kind: Tile['kind'] = '') {
  return board.flatMap((value, index): Tile[] => value ? [{ id: ++tileId, value, index, kind }] : [])
}
function slide(tiles: Tile[], board: number[], direction: Direction, next: number[]) {
  const moves = movePuzzleTiles(board, direction)
  const merged = new Set(moves.filter(move => move.merged).map(move => move.to))
  const result = moves.map((move): Tile => {
    const tile = tiles.find(t => t.kind !== 'ghost' && t.index === move.from)!
    if (move.merged) return { ...tile, index: move.to, kind: 'ghost' }
    return { ...tile, index: move.to, value: merged.has(move.to) ? move.value * 2 : move.value, kind: merged.has(move.to) ? 'merge' : '' }
  })
  next.forEach((value, index) => {
    if (value && !moves.some(move => move.to === index)) result.push({ id: ++tileId, value, index, kind: 'new' })
  })
  return result.sort((a, b) => a.id - b.id)
}
const face = (value: number) => value <= 2048 ? `game-tile-${value}` : value === 4096 ? 'boards-4096' : value === 8192 ? 'boards-8192' : 'boards-huge'

export function Puzzle({ bests, onRecord, onActive, onComplete, onActivity, onReplay, onExit }: GameProps) {
  const [board, setBoard] = useState(initialBoard)
  const [tiles, setTiles] = useState(() => tilesFor(board, 'new'))
  const latest = useRef({ board, tiles, score: 0, moves: 0 })
  const history = useRef<Snapshot[]>([])
  const [score, setScore] = useState(0)
  const [moves, setMoves] = useState(0)
  const [undos, setUndos] = useState(UNDOS)
  const [canUndo, setCanUndo] = useState(false)
  const [over, setOver] = useState(false)
  const [wonAt, setWonAt] = useState(0)
  const wonRef = useRef(false)
  const completed = useRef(false)
  const [gain, setGain] = useState({ points: 0, id: 0 })
  const [startBest] = useState(bests.puzzleScore ?? 0)
  const [message, setMessage] = useState('Bring matching numbers together. Your first merge is waiting.')
  const element = useRef<HTMLDivElement>(null)
  const summary = useRef<HTMLDivElement>(null)
  useEffect(() => {
    onActive(false)
    element.current?.focus({ preventScroll: true })
    return () => onActive(false)
  }, [onActive])
  useEffect(() => { if (over) summary.current?.scrollIntoView?.({ block: 'nearest' }) }, [over])

  function move(direction: Direction) {
    const current = latest.current
    if (puzzleOver(current.board)) return
    const result = movePuzzle(current.board, direction)
    if (!result.changed) return
    const next = spawnTile(result.board)
    const total = current.score + result.score
    const nextTiles = slide(current.tiles, current.board, direction, next)
    history.current = [...history.current, { board: current.board, score: current.score, moves: current.moves }].slice(-UNDOS)
    latest.current = { board: next, tiles: nextTiles, score: total, moves: current.moves + 1 }
    const highest = Math.max(...next)
    onActivity?.({ kind: 'game', game: '2048', action: 'move', metrics: { score: total, highestTile: highest } })
    setBoard(next)
    setTiles(nextTiles)
    setScore(total)
    setMoves(current.moves + 1)
    setCanUndo(true)
    if (result.score) setGain(g => ({ points: result.score, id: g.id + 1 }))
    onRecord('puzzleScore', total, 'max')
    onRecord('puzzleTile', highest, 'max')
    const finished = puzzleOver(next)
    setOver(finished)
    onActive(!finished)
    if (finished && !completed.current) { completed.current = true; onComplete?.('completed') }
    const reached = !wonRef.current && highest >= 2048
    if (reached) { wonRef.current = true; setWonAt(current.moves + 1) }
    setMessage(finished ? `No moves left. ${total} points in the bag. Try a new route!`
      : reached ? '2048 unlocked! A little brilliance goes a long way. Keep playing for 4096.'
      : result.score ? `A satisfying merge. +${result.score} points!`
      : 'Room to breathe. Line up your next merge.')
  }
  function undo() {
    const previous = history.current.at(-1)
    if (!previous || !undos) return
    history.current = history.current.slice(0, -1)
    const nextTiles = tilesFor(previous.board)
    latest.current = { ...previous, tiles: nextTiles }
    setBoard(previous.board)
    setTiles(nextTiles)
    setScore(previous.score)
    setMoves(previous.moves)
    setUndos(undos - 1)
    setCanUndo(history.current.length > 0)
    setOver(false)
    setGain(g => ({ points: 0, id: g.id + 1 }))
    onActive(previous.moves > 0)
    setMessage(`Move undone. ${undos - 1} ${undos === 2 ? 'undo' : 'undos'} left.`)
    element.current?.focus({ preventScroll: true })
  }
  const swipe = useSwipe(move)
  const highest = Math.max(...board)
  return <div className="game-content boards-game">
    <div className="game-metrics boards-metrics"><Metric label="Score" value={score} />
      <Metric label="Best" value={bests.puzzleScore ?? 0} />
      <Metric label="Best tile" value={bests.puzzleTile ?? '—'} />
      <Metric label="Mission" value={wonAt ? '2048 ✓ → 4096' : 'Reach 2048'} /></div>
    <div className="boards-play boards-puzzle">
      <div className="boards-top">
        <p className="game-status" role="status">{message}</p>
      </div>
      <div className="boards-stage">
        <div className="boards-grid">
          <div ref={element} className={`game-puzzle game-swipe ${over ? 'game-puzzle-over' : ''}`} tabIndex={0} role="group"
            aria-label={`Number puzzle board. Score ${score}. Use arrow keys or W A S D to move.`} {...swipe}
            onKeyDown={event => {
              if (event.ctrlKey || event.metaKey || event.altKey) return
              const direction = directionKey(event)
              if (direction) move(direction)
            }}>
            {board.map((value, i) => <div key={i} className={`game-tile game-tile-${Math.min(value, 2048)}`}
              aria-label={`Row ${Math.floor(i / 4) + 1}, column ${i % 4 + 1}: ${value || 'empty'}`}>{value || ''}</div>)}
          </div>
          <div className={`boards-tiles ${over ? 'game-puzzle-over' : ''}`} aria-hidden="true">
            {tiles.map(tile => <span key={tile.id} className={`boards-tile boards-tile-${tile.kind || 'still'}`}
              style={{ '--col': tile.index % 4, '--row': Math.floor(tile.index / 4) } as React.CSSProperties}>
              <span key={tile.value} className={`boards-number boards-digits-${String(tile.value).length} ${face(tile.value)}`}>{tile.value}</span>
            </span>)}
          </div>
          {gain.points > 0 && <i className="boards-float boards-float-score" key={gain.id} aria-hidden="true">+{gain.points}</i>}
          {!!wonAt && moves >= wonAt && moves < wonAt + 4 && <div className="boards-banner" aria-hidden="true">2048! Keep going</div>}
        </div>
      </div>
      <div className="boards-bottom">
        {over && <div ref={summary}>
          <ResultCard title="No moves left" newBest={score > startBest} onReplay={onReplay} onExit={onExit}
            stats={[{ label: 'Score', value: score }, { label: 'Highest tile', value: highest }, { label: 'Moves', value: moves }]} />
        </div>}
        <div className="game-control-row boards-controls">
          <button type="button" className="game-button game-button-quiet" onClick={undo} disabled={!canUndo || !undos}>↶ Undo ({undos} left)</button>
          <Directions onMove={move} disabled={over} />
        </div>
        <HowToPlay>
          <p>Slide all tiles; equal numbers merge once per move. A new tile appears only when the board changes.</p>
          <p>Use arrow keys or WASD with the board focused, swipe, or the arrows. You get 3 undos per game.</p>
        </HowToPlay>
      </div>
    </div>
  </div>
}
