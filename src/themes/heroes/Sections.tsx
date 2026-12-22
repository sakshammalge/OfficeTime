import { useId } from 'react'
import { Art } from '../Art'
import type { SetupSection } from '../kit'
import { check, levelBolts, modeArt, robots } from './art/scenes'

const modes: Record<string, 'cpu' | 'pass' | 'net'> = { solo: 'cpu', cpu: 'cpu', computer: 'cpu', duo: 'pass', pass: 'pass', local: 'pass', online: 'net' }

function picture(section: SetupSection, value: string, i: number, on: boolean) {
  if (section.kind === 'opponent') return <Art className="h-mode-art" svg={modeArt(modes[value] ?? 'cpu')} />
  if (section.kind === 'level' && section.options.length <= 3) return <Art className="h-bolts" svg={levelBolts(i + 1, on ? '#0b1020' : '#2f6bff')} />
  const number = Number(value)
  if (section.kind === 'count' && /computer|robot|rival/i.test(section.label) && number >= 1 && number <= 3)
    return <Art className={`h-robots h-robots-${number}`} svg={robots(number, on ? '#fff6e0' : '#ffd23f')} />
  return null
}

// One labelled group of pressed-or-not buttons, shared by setup screens and room lobbies.
export function Section({ section }: { section: SetupSection }) {
  const id = useId()
  const notes = section.options.some(option => option.note)
  return <div className={`h-section h-section-${section.kind}${notes ? ' has-notes' : ''}${section.options.length > 5 ? ' is-many' : ''}`} role="group" aria-labelledby={id}>
    <h3 id={id}>{section.label}</h3>
    {section.custom ?? <div className="h-options">{section.options.map((option, i) => {
      const on = option.value === section.value
      return <button type="button" key={option.value} aria-pressed={on} disabled={section.disabled}
        aria-label={option.label} aria-describedby={option.note ? `${id}${i}` : undefined} onClick={() => section.onChange(option.value)}>
        {picture(section, option.value, i, on)}
        <span className="h-option-text"><strong>{option.label}</strong>{option.note && <small id={`${id}${i}`}>{option.note}</small>}</span>
        {section.kind === 'opponent' && on && <Art className="h-check" svg={check()} />}
      </button>
    })}</div>}
  </div>
}
