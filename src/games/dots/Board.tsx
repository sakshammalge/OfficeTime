import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, RefObject } from 'react'
import { edgeCount } from '../dots-rules'
import { useKit } from '../../themes/kit'
import { edgeName, ends, neighbour, wobble } from './lines'
import './dots.css'

export type DotsSeat = { name: string; boxes: number; left?: boolean; away?: boolean; wins?: number }

const ink = (slot: number) => `var(--ink-${slot})`
const tint = (slot: number) => `var(--token-${slot})`

function linePath(n: number, edge: number) {
  const { flat, row, column } = ends(n, edge)
  const x = column * 100
  const y = row * 100
  const bend = wobble(edge + 3)
  return flat ? `M${x + 4} ${y}Q${x + 50} ${y + bend} ${x + 96} ${y}` : `M${x} ${y + 4}Q${x + bend} ${y + 50} ${x} ${y + 96}`
}

// A claimed box: its owner's colour washed over it, and their mark from the theme.
function BoxArt({ owner }: { owner: number }) {
  const { Token } = useKit()
  return <>
    <path className="dots-tint" d="M-43-42Q0-46 43-43Q46 0 42 43Q0 45-43 42Q-45 0-43-42Z" />
    <svg className="dots-mark" x="-27" y="-27" width="54" height="54"><Token player={owner} /></svg>
  </>
}
const boxAt = (n: number, box: number) => `translate(${(box % n) * 100 + 50} ${Math.floor(box / n) * 100 + 50})`
const boxStyle = (owner: number) => ({ '--c': ink(owner), '--fill': tint(owner) }) as CSSProperties
const Grid = ({ n }: { n: number }) => <g className="dots-dots" aria-hidden="true">{Array.from({ length: (n + 1) ** 2 }, (_, i) =>
  <circle key={i} cx={(i % (n + 1)) * 100} cy={Math.floor(i / (n + 1)) * 100} r={9.5 + wobble(i) / 4} />)}</g>

/** A still picture of a board, for the setup preview and the final result. */
export function DotsArt({ n, edges, boxes, label, className }: { n: number; edges: (number | null)[]; boxes: (number | null)[]; label: string; className?: string }) {
  const size = n * 100 + 60
  return <div className={`dots-paper dots-art${className ? ` ${className}` : ''}`}>
    <svg className="dots-board" viewBox={`-30 -30 ${size} ${size}`} role="img" aria-label={label}>
      {boxes.map((owner, box) => owner === null ? null : <g key={box} transform={boxAt(n, box)} style={boxStyle(owner)}><BoxArt owner={owner} /></g>)}
      {edges.map((owner, edge) => <path key={edge} className={`dots-stroke${owner === null ? ' is-blank' : ''}`} d={linePath(n, edge)}
        style={owner === null ? undefined : { stroke: ink(owner) }} />)}
      <Grid n={n} />
    </svg>
  </div>
}

export function DotsBoard({ n, edges, boxes, last, names, turn, disabled, onDraw, autoFocus = false, rootRef }: {
  n: number
  edges: (number | null)[]
  boxes: (number | null)[]
  last: number | null
  names: string[] // by slot
  turn: number | null // whose colour a preview takes
  disabled: boolean
  onDraw: (edge: number) => void
  autoFocus?: boolean
  rootRef?: RefObject<HTMLDivElement | null>
}) {
  const svg = useRef<SVGSVGElement>(null)
  const pointer = useRef('')
  const [cursor, setCursor] = useState(0)
  // Tied to the lines it was picked on, so any move clears it.
  const [picked, setPicked] = useState<{ edge: number; edges: (number | null)[] } | null>(null)
  const pending = !disabled && picked?.edges === edges ? picked.edge : null
  const confirm = n >= 7 // small targets: a finger previews first
  const current = Math.min(cursor, edgeCount(n) - 1)
  const focusEdge = (edge: number) => svg.current?.querySelector<SVGGElement>(`[data-edge="${edge}"]`)?.focus({ preventScroll: true })
  useEffect(() => { if (autoFocus) focusEdge(0) }, [autoFocus])

  function press(edge: number) {
    if (disabled || edges[edge] !== null) return
    if (confirm && pointer.current === 'touch' && pending !== edge) { setPicked({ edge, edges }); return }
    setPicked(null)
    onDraw(edge)
  }
  function key(event: KeyboardEvent, edge: number) {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    pointer.current = ''
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      if (!event.repeat) press(edge)
    } else if (event.key.startsWith('Arrow')) {
      event.preventDefault()
      const next = neighbour(n, edge, event.key)
      setCursor(next)
      focusEdge(next)
    }
  }

  const size = n * 100 + 60
  return <div className="dots-paper" ref={rootRef} style={{ '--turn': ink(turn ?? 0) } as CSSProperties}>
    <svg ref={svg} className={`dots-board${disabled ? ' is-off' : ''}`} viewBox={`-30 -30 ${size} ${size}`} role="group"
      aria-label={`Board of ${n} by ${n} boxes. Arrow keys move between lines, Enter draws.`}
      onPointerDown={event => { pointer.current = event.pointerType }}>
      {boxes.map((owner, box) => owner === null ? null : <g key={box} className="dots-box" role="img"
        aria-label={`Box row ${Math.floor(box / n) + 1}, column ${box % n + 1}: ${names[owner]}`}
        transform={boxAt(n, box)} style={boxStyle(owner)}><BoxArt owner={owner} /></g>)}
      {edges.map((owner, edge) => {
        const { flat, row, column } = ends(n, edge)
        const x = column * 100
        const y = row * 100
        const d = linePath(n, edge)
        // The diamond around a line is exactly the area nearer to it than to any other, so the board has no dead spots.
        const hit = flat ? `${x},${y} ${x + 50},${y - 50} ${x + 100},${y} ${x + 50},${y + 50}` : `${x},${y} ${x + 50},${y + 50} ${x},${y + 100} ${x - 50},${y + 50}`
        const state = owner === null ? pending === edge ? 'picked, tap again to draw' : 'open' : `drawn by ${names[owner]}${edge === last ? ', last line' : ''}`
        return <g key={edge} data-edge={edge} role="button" tabIndex={edge === current ? 0 : -1}
          className={`dots-line${owner === null ? ' is-open' : ' is-drawn'}${edge === last ? ' is-last' : ''}${pending === edge ? ' is-picked' : ''}`}
          style={owner === null ? undefined : { '--c': ink(owner) } as CSSProperties}
          aria-label={`${edgeName(n, edge)}, ${state}`} aria-disabled={disabled || owner !== null}
          onFocus={() => setCursor(edge)} onKeyDown={event => key(event, edge)} onClick={() => press(edge)}>
          <polygon className="dots-hit" points={hit} />
          <path className="dots-ring" d={d} />
          {edge === last && <path className="dots-halo" d={d} />}
          <path className="dots-stroke" d={d} pathLength="1" />
        </g>
      })}
      <Grid n={n} />
    </svg>
    {pending !== null && <p className="dots-confirm">Tap the same line again to draw it.</p>}
  </div>
}

export function PlayersPanel({ players, turn }: { players: DotsSeat[]; turn: number | null }) {
  const { Token } = useKit()
  return <ul className="dots-players" aria-label="Players">{players.map((player, slot) =>
    <li key={slot} className={`player-card${slot === turn ? ' is-turn' : ''}${player.left ? ' is-left' : ''}`} aria-current={slot === turn || undefined}
      style={{ '--c': ink(slot) } as CSSProperties}>
      <span className="player-card-token"><Token player={slot} /></span>
      <div className="player-card-text">
        <div className="player-card-name dots-name">{player.name}</div>
        <small className="player-card-detail">{[player.left ? 'Left the game' : player.away ? 'Away' : slot === turn ? 'Drawing now' : '',
          player.wins ? `${player.wins} ${player.wins === 1 ? 'win' : 'wins'}` : ''].filter(Boolean).join(', ')}</small>
      </div>
      <strong className="dots-count">{player.boxes}<span className="dots-sr"> {player.boxes === 1 ? 'box' : 'boxes'}</span></strong>
    </li>)}</ul>
}

const places = ['1st', '2nd', '3rd', '4th', '5th', '6th']

/** Most boxes first, ties sharing a place. Players who left are listed last without one. */
export function Ranking({ players }: { players: DotsSeat[] }) {
  const { Token } = useKit()
  const rows = players.map((player, slot) => ({ ...player, slot }))
    .sort((a, b) => Number(!!a.left) - Number(!!b.left) || b.boxes - a.boxes)
  const stayed = rows.filter(row => !row.left)
  return <ol className="dots-ranking" aria-label="Final ranking">{rows.map(row => {
    const place = stayed.filter(other => other.boxes > row.boxes).length
    const tied = stayed.filter(other => other.boxes === row.boxes).length > 1
    return <li key={row.slot} className={!row.left && place === 0 ? 'is-first' : ''}>
      <b>{row.left ? 'left' : `${places[place]}${tied ? ' (tie)' : ''}`}</b>
      <span className="dots-shape" aria-hidden="true"><Token player={row.slot} /></span>
      <span className="dots-name">{row.name}</span>
      <span>{row.boxes} {row.boxes === 1 ? 'box' : 'boxes'}</span>
    </li>
  })}</ol>
}
