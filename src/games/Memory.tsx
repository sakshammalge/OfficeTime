import { useEffect, useRef, useState } from 'react'
import { canFlipCard, memorySizes, memoryStars, shuffled } from './rules'
import type { MemorySize } from './rules'
import { Choice, HowToPlay, Metric, ResultCard } from './shared'
import { replaceRecord } from './controls'
import type { GameProps } from './shared'
import './boards.css'

const symbols = [
  { icon: '✦', name: 'Starlight' }, { icon: '☀', name: 'Sunrise' },
  { icon: '☾', name: 'Moonbeam' }, { icon: '♧', name: 'Lucky clover' },
  { icon: '⚡', name: 'Spark' }, { icon: '❀', name: 'Blossom' },
  { icon: '◆', name: 'Crystal' }, { icon: '♡', name: 'Kind heart' },
  { icon: '♫', name: 'Melody' }, { icon: '▲', name: 'Summit' },
  { icon: '☂', name: 'Umbrella' }, { icon: '⚓', name: 'Anchor' },
]
const sizeOptions = [
  { id: 'quick', label: 'Quick', hint: '6 pairs' },
  { id: 'classic', label: 'Classic', hint: '8 pairs' },
  { id: 'big', label: 'Big', hint: '12 pairs' },
] as const
let lastSize: MemorySize = 'classic'

function deal(size: MemorySize) {
  const set = symbols.slice(0, memorySizes[size].pairs)
  return shuffled([...set, ...set])
}
type Result = { moves: number; time: number; newBest: boolean; best: string }

export function Memory({ bests, onRecord, onActive, onComplete, onActivity, onReplay, onExit }: GameProps) {
  const [size, setSize] = useState(lastSize)
  const [deck, setDeck] = useState(() => deal(size))
  const [selected, setSelected] = useState<number[]>([])
  const [matched, setMatched] = useState<number[]>([])
  const [moves, setMoves] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  const [running, setRunning] = useState(false)
  const [resolving, setResolving] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  const [message, setMessage] = useState('Turn over two cards to find a pair.')
  const started = useRef(0)
  const streak = useRef(0)
  const selectedRef = useRef<number[]>([])
  const matchedRef = useRef<number[]>([])
  const locked = useRef(false)
  const mismatch = useRef<ReturnType<typeof setTimeout> | null>(null)
  const summary = useRef<HTMLDivElement>(null)
  const config = memorySizes[size]

  useEffect(() => {
    onActive(false)
    return () => {
      if (mismatch.current !== null) clearTimeout(mismatch.current)
      onActive(false)
    }
  }, [onActive])
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => setElapsed((Date.now() - started.current) / 1000), 100)
    return () => clearInterval(timer)
  }, [running])
  useEffect(() => { if (result) summary.current?.scrollIntoView?.({ block: 'nearest' }) }, [result])

  function choose(next: MemorySize) {
    if (next === size || (started.current && !result)) return
    lastSize = next
    if (result) { onReplay?.(); return }
    setSize(next)
    setDeck(deal(next))
  }

  function flip(index: number) {
    if (!canFlipCard(index, selectedRef.current, matchedRef.current, locked.current)) return
    onActivity?.({ kind: 'game', game: 'memory', action: 'move', metrics: { moves, pairs: matchedRef.current.length / 2 } })
    if (!started.current) {
      started.current = Date.now()
      setRunning(true)
      onActive(true)
    }
    const picks = [...selectedRef.current, index]
    selectedRef.current = picks
    setSelected(picks)
    if (picks.length !== 2) return
    const nextMoves = moves + 1
    setMoves(nextMoves)
    if (deck[picks[0]].name === deck[picks[1]].name) {
      const nextMatched = [...matchedRef.current, ...picks]
      matchedRef.current = nextMatched
      setMatched(nextMatched)
      selectedRef.current = []
      setSelected([])
      streak.current++
      setMessage(streak.current > 1 ? `A perfect pair! x${streak.current} streak.` : 'A perfect pair! Keep that rhythm.')
      onActivity?.({ kind: 'game', game: 'memory', action: 'match', metrics: { moves: nextMoves, pairs: nextMatched.length / 2 } })
      if (nextMatched.length === deck.length) {
        const time = Math.max(0.1, Math.round((Date.now() - started.current) / 100) / 10)
        setElapsed(time)
        setRunning(false)
        onActive(false)
        onComplete?.('completed')
        setMessage(`All ${config.pairs} pairs found in ${nextMoves} moves and ${time.toFixed(1)} seconds. Beautifully done!`)
        const oldMoves = bests[config.moves]
        const oldTime = bests[config.time]
        const newBest = !oldMoves || nextMoves < oldMoves
          || (nextMoves === oldMoves && (!oldTime || time < oldTime))
        setResult({ moves: nextMoves, time, newBest, best: newBest ? `${nextMoves} moves · ${time}s` : `${oldMoves} moves · ${oldTime ?? '—'}s` })
        if (newBest) {
          onRecord(config.moves, nextMoves, 'min')
          replaceRecord(onRecord, bests, config.time, time)
        }
      }
    } else {
      streak.current = 0
      onActivity?.({ kind: 'game', game: 'memory', action: 'mismatch', metrics: { moves: nextMoves, pairs: matchedRef.current.length / 2 } })
      locked.current = true
      setResolving(true)
      setMessage('Not quite a pair. Take a mental snapshot…')
      mismatch.current = setTimeout(() => {
        selectedRef.current = []
        setSelected([])
        locked.current = false
        setResolving(false)
        mismatch.current = null
        setMessage('Try another pair.')
      }, 850)
    }
  }

  const stars = result ? memoryStars(result.moves, config.pairs) : 0
  return <div className="game-content boards-game">
    <div className="game-metrics boards-metrics">
      <Metric label="Moves" value={moves} /><Metric label="Time" value={`${elapsed.toFixed(1)}s`} />
      <Metric label="Pairs" value={`${matched.length / 2} / ${config.pairs}`} />
      <Metric label="Best" value={bests[config.moves] ? `${bests[config.moves]} moves · ${bests[config.time] ?? '—'}s` : 'Fresh start'} />
    </div>
    <div className={`boards-play boards-memory-${size}`}>
      <div className="boards-top">
        <Choice label="Board" value={size} options={sizeOptions} onChange={choose} disabled={moves + selected.length + matched.length > 0 && !result} />
        <p className="game-status" role="status">{message}</p>
      </div>
      <div className="boards-stage">
        <div className="game-memory" aria-label="Memory cards">
          {deck.map((card, index) => {
            const found = matched.includes(index)
            const visible = found || selected.includes(index)
            const state = `${visible ? 'game-card-open' : ''} ${found ? 'game-card-matched' : ''} ${resolving && selected.includes(index) ? 'boards-card-miss' : ''}`
            return <button type="button" className={`game-memory-card ${state}`}
              key={`${size}-${index}`} onClick={() => flip(index)} disabled={found || selected.includes(index) || resolving}
              aria-label={`Card ${index + 1}: ${visible ? card.name : 'face down'}`}>
              <span className="boards-flip" aria-hidden="true">
                <span className="boards-face boards-back">✧</span>
                <span className={`boards-face boards-front ${visible ? `boards-tint-${symbols.indexOf(card)}` : ''}`}>
                  {visible && <><b>{card.icon}</b><small>{found ? 'PAIRED' : card.name}</small></>}
                </span>
              </span>
            </button>
          })}
        </div>
      </div>
      <div className="boards-bottom">
        {result && <div ref={summary}>
          <ResultCard title="All pairs found" newBest={result.newBest} onReplay={onReplay} onExit={onExit}
            stats={[{ label: 'Moves', value: result.moves }, { label: 'Time', value: `${result.time}s` }, { label: 'Best', value: result.best }]}>
            <p className="boards-stars" role="img" aria-label={`${stars} of 3 stars`}>{'★'.repeat(stars)}{'☆'.repeat(3 - stars)}</p>
          </ResultCard>
        </div>}
        <HowToPlay><p>Find all {config.pairs} matching pairs. Two flips make one move. Fewer moves wins; time breaks a tie. Pick a board size before your first flip.</p></HowToPlay>
      </div>
    </div>
  </div>
}
