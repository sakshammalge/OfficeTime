import { useEffect, useRef, useState } from 'react'
import { canFlipCard, shuffled } from './rules'
import { Metric } from './shared'
import { replaceRecord } from './controls'
import type { GameProps } from './shared'

const symbols = [
  { icon: '✦', name: 'Starlight' }, { icon: '☀', name: 'Sunrise' },
  { icon: '☾', name: 'Moonbeam' }, { icon: '♧', name: 'Lucky clover' },
  { icon: '⚡', name: 'Spark' }, { icon: '❀', name: 'Blossom' },
  { icon: '◆', name: 'Crystal' }, { icon: '♡', name: 'Kind heart' },
]

export function Memory({ bests, onRecord, onActive, onComplete, onActivity }: GameProps) {
  const [deck] = useState(() => shuffled([...symbols, ...symbols]))
  const [selected, setSelected] = useState<number[]>([])
  const [matched, setMatched] = useState<number[]>([])
  const [moves, setMoves] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  const [running, setRunning] = useState(false)
  const [resolving, setResolving] = useState(false)
  const [message, setMessage] = useState('Turn over two cards to find a pair.')
  const started = useRef(0)
  const selectedRef = useRef<number[]>([])
  const matchedRef = useRef<number[]>([])
  const locked = useRef(false)
  const mismatch = useRef<ReturnType<typeof setTimeout> | null>(null)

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
      setMessage('A perfect pair! Keep that rhythm.')
      onActivity?.({ kind: 'game', game: 'memory', action: 'match', metrics: { moves: nextMoves, pairs: nextMatched.length / 2 } })
      if (nextMatched.length === 16) {
        const time = Math.max(0.1, Math.round((Date.now() - started.current) / 100) / 10)
        setElapsed(time)
        setRunning(false)
        onActive(false)
        onComplete?.('completed')
        setMessage(`All eight pairs found in ${nextMoves} moves and ${time.toFixed(1)} seconds. Beautifully done!`)
        if (!bests.memoryMoves || nextMoves < bests.memoryMoves
          || (nextMoves === bests.memoryMoves && (!bests.memoryTime || time < bests.memoryTime))) {
          onRecord('memoryMoves', nextMoves, 'min')
          replaceRecord(onRecord, bests, 'memoryTime', time)
        }
      }
    } else {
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

  return <div className="game-content">
    <div className="game-metrics">
      <Metric label="Moves" value={moves} /><Metric label="Time" value={`${elapsed.toFixed(1)}s`} />
      <Metric label="Pairs" value={`${matched.length / 2} / 8`} />
      <Metric label="Personal best" value={bests.memoryMoves ? `${bests.memoryMoves} moves · ${bests.memoryTime ?? '—'}s` : 'Fresh start'} />
    </div>
    <p className="game-rules">Find all 8 matching pairs. Two flips make one move. Fewer moves wins; time breaks a tie.</p>
    <div className="game-memory" aria-label="Memory cards">
      {deck.map((card, index) => {
        const found = matched.includes(index)
        const visible = found || selected.includes(index)
        return <button type="button" className={`game-memory-card ${visible ? 'game-card-open' : ''} ${found ? 'game-card-matched' : ''}`}
          key={index} onClick={() => flip(index)} disabled={found || selected.includes(index) || resolving}
          aria-label={`Card ${index + 1}: ${visible ? card.name : 'face down'}`}>
          <span aria-hidden="true">{visible ? card.icon : '✧'}</span>
          <small>{found ? 'PAIRED' : visible ? card.name : String(index + 1).padStart(2, '0')}</small>
        </button>
      })}
    </div>
    <p className="game-status" role="status">{message}</p>
  </div>
}
