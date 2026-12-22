import type { ThemeName } from './theme'

// Lanterns, shields or mugs: one per life, spent ones faded.
const art: Record<ThemeName, (on: boolean) => React.ReactNode> = {
  anime: on => <>
    <path d="M12 1v4" stroke="currentColor" strokeWidth="1.5" />
    <ellipse cx="12" cy="14" rx="9" ry="9.5" fill={on ? '#f0644b' : '#4a3f74'} />
    <path d="M4.500 11h15M3.5 15h17M5.5 19h13" stroke={on ? '#ffd08a' : '#6a5c94'} strokeWidth="1" />
    <path d="M8 4h8v2.500H8zM8 22h8v2H8z" fill={on ? '#a5323f' : '#2f2756'} />
    <path d="M12 24v5" stroke={on ? '#ffd58a' : '#4a3f74'} strokeWidth="2" />
  </>,
  heroes: on => <>
    <path d="M12 3 22 7v9c0 6-4 10-10 12C6 26 2 22 2 16V7z" fill={on ? '#e5383b' : '#d8cba6'} stroke="#0b1020" strokeWidth="2" strokeLinejoin="round" />
    {on && <path d="m12 8.500 2 4.300 4.600.5-3.400 3.200 1 4.600-4.200-2.400-4.200 2.400 1-4.600-3.400-3.200 4.600-.5z" fill="#fff6e0" />}
  </>,
  office: on => <g opacity={on ? 1 : .3}>
    <path d="M7 3q3 3 0 6M12 3q3 3 0 6" stroke="#8c979f" strokeWidth="1.500" fill="none" opacity={on ? 1 : 0} />
    <path d="M17 14h2a4 4 0 0 1 0 8h-2" stroke={on ? '#a93326' : '#55636f'} strokeWidth="2.500" fill="none" />
    <path d="M3 11h15v13a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" fill={on ? '#c0392b' : '#8c979f'} />
    <ellipse cx="10.500" cy="11.500" rx="7.500" ry="2" fill="#5b3320" />
  </g>,
}

export function Lives({ theme, lives, max = 3 }: { theme: ThemeName; lives: number; max?: number }) {
  const shown = Math.max(max, lives)
  return <span className="retro-lives" role="img" aria-label={`${lives} of ${shown} lives`}>
    {Array.from({ length: shown }, (_, i) => <svg key={i} viewBox="0 0 24 30" aria-hidden="true">{art[theme](i < lives)}</svg>)}
  </span>
}
