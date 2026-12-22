// The reaction target for each theme: a moon signal, a comic burst and a desk buzzer. Colours follow the phase in skill.css.
import type { ReactNode } from 'react'
import type { ThemeName } from './retro/theme'

const bolt = 'M55 14 30 56h16l-7 31 31-45H53l10-28z'
const burst = Array.from({ length: 24 }, (_, i) => {
  const a = i * Math.PI / 12, r = i % 2 ? 38 : 49
  return `${i ? 'L' : 'M'}${(50 + Math.cos(a) * r).toFixed(1)} ${(50 + Math.sin(a) * r).toFixed(1)}`
}).join('') + 'Z'

const art: Record<ThemeName, ReactNode> = {
  anime: <>
    <circle className="halo" cx="50" cy="50" r="48" />
    <circle className="ring" cx="50" cy="50" r="40" />
    <circle className="face" cx="50" cy="50" r="33" />
    <path className="mark" d={bolt} transform="translate(17 17) scale(.66)" />
  </>,
  heroes: <>
    <path className="halo" d={burst} />
    <circle className="face" cx="50" cy="50" r="31" />
    <path className="mark" d={bolt} transform="translate(14 14) scale(.72)" />
  </>,
  office: <>
    <ellipse className="base" cx="50" cy="78" rx="44" ry="14" />
    <path className="base-top" d="M6 74v-6c0-8 20-14 44-14s44 6 44 14v6c0 8-20 14-44 14S6 82 6 74z" />
    <path className="face" d="M18 66c0-30 14-48 32-48s32 18 32 48c-7 7-19 10-32 10s-25-3-32-10z" />
    <path className="shine" d="M28 54c1-13 7-22 15-26" />
    <path className="mark" d={bolt} transform="translate(27 25) scale(.46)" />
  </>,
}

export function Target({ theme, phase }: { theme: ThemeName; phase: string }) {
  return <svg className={`skill-target skill-target-${theme} is-${phase}`} viewBox="0 0 100 100" aria-hidden="true">{art[theme]}</svg>
}
