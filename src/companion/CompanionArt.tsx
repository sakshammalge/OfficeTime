import type { CharacterId, TimerStage } from './dialogue'
// Shared styles come first so each character's motion.css is bundled after them.
import './companion.css'
import { Deadpool } from './characters/deadpool/Art'
import { Desmond } from './characters/desmond/Art'
import { MichaelScott } from './characters/michael-scott/Art'
import { Quip } from './characters/quip/Art'
import { Rukai } from './characters/rukai/Art'
import { SatoruGojo } from './characters/satoru-gojo/Art'

const characterArt = { rukai: Rukai, quip: Quip, desmond: Desmond, 'satoru-gojo': SatoruGojo, deadpool: Deadpool, 'michael-scott': MichaelScott }

// `portrait` frames the head and shoulders for the chat header, without the desk and its extras.
export function CompanionArt({ character, stage, portrait }: { character: CharacterId; stage: TimerStage; portrait?: boolean }) {
  const Character = characterArt[character]
  if (portrait) return <svg className={`companion-art companion-portrait companion-${character}`} viewBox="56 8 108 108" fill="none" aria-hidden="true">
    <Character />
  </svg>
  return <svg className={`companion-art companion-${character} pose-${stage}`} viewBox="14 8 192 166" fill="none" aria-hidden="true">
    <ellipse className="companion-shadow" cx="110" cy="164" rx="70" ry="7" fill="currentColor" opacity=".14" />
    <path d="M25 154h175" stroke="currentColor" strokeWidth="4" strokeLinecap="round" opacity=".3" />
    <Character />
    <g className="companion-bag">
      <path d="M175 126v-8q0-4 4-4h8q4 0 4 4v8" stroke="#c99a72" strokeWidth="4" />
      <rect x="164" y="123" width="38" height="30" rx="8" fill="#a9765a" />
      <path d="M164 135h38" stroke="#f5d6b3" strokeWidth="3" /><rect x="178" y="131" width="10" height="9" rx="3" fill="#f5d6b3" />
    </g>
    <g className="companion-cheer" stroke="var(--companion-color)" strokeWidth="4" strokeLinecap="round">
      <path d="m52 39-11-7m21-6-4-12M28 57l-11-2m168-28 10-10m-4 27 13-3m-15 17 12 5" />
    </g>
  </svg>
}
