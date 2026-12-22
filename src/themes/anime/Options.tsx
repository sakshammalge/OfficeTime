import { useId } from 'react'
import type { SetupSection } from '../kit'
import { dotGrid, phase, ways } from './art/ui'
import { Crescent, Pic } from './Pic'

const wayFor = (value: string) => value === 'online' ? ways.online : value === 'duo' || value === 'pass' ? ways.pass : ways.computer
const boxes = (label: string) => Number(/(\d+)\s*(?:by|x|×)/i.exec(label)?.[1] ?? 0)
const moons = [0, 1, 2].map(level => phase(level))
const grids = new Map<number, string>()
const grid = (n: number) => grids.get(n) ?? grids.set(n, dotGrid(n)).get(n)!

// One labelled group of choices, drawn by what it chooses. Shared by setup screens and room lobbies.
export function Options({ section, plain }: { section: SetupSection; plain?: boolean }) {
  const id = useId()
  const { kind } = section
  const chosen = section.options.find(option => option.value === section.value)
  return <div className={`an-options an-options-${plain ? 'segment' : kind}`} role="group" aria-labelledby={id}>
    <h2 id={id}>{section.label}</h2>
    {section.custom ?? <div className="an-options-list">{section.options.map((option, i) => {
      const on = option.value === section.value
      const n = kind === 'board' ? boxes(option.label) : 0
      return <button type="button" key={option.value} aria-pressed={on} disabled={section.disabled}
        aria-label={option.label} aria-describedby={option.note && !plain ? `${id}${i}` : undefined} onClick={() => section.onChange(option.value)}>
        {!plain && kind === 'opponent' && <Pic box="0 0 200 100" draw={wayFor(option.value)} fit="xMidYMid meet" className="an-way" />}
        {!plain && kind === 'level' && <Pic box="0 0 36 36" draw={moons[Math.min(i, 2)]} fit="xMidYMid meet" className="an-phase" />}
        {!plain && n > 0 && <Pic box="0 0 80 80" draw={grid(n)} fit="xMidYMid meet" className="an-grid" />}
        {on && plain && <Crescent colour="#d98a1c" />}
        <span className="an-option-text"><strong>{option.label}</strong>{option.note && !plain && <small id={`${id}${i}`}>{option.note}</small>}</span>
        {on && !plain && <Crescent colour="#ff9dc6" className="an-crescent an-marker" />}
      </button>
    })}</div>}
    {!plain && chosen?.note && !section.custom && <p className="an-option-note" aria-hidden="true">{chosen.note}</p>}
  </div>
}
