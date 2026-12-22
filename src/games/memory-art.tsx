// Card art for Memory: twelve faces and a back for each theme. All drawn here.
import type { ReactNode } from 'react'
import type { ThemeName } from './retro/theme'

const star = (cx: number, cy: number, r: number, inner = r * .45, points = 5) => Array.from({ length: points * 2 }, (_, i) => {
  const a = i * Math.PI / points - Math.PI / 2, d = i % 2 ? inner : r
  return `${i ? 'L' : 'M'}${(cx + Math.cos(a) * d).toFixed(1)} ${(cy + Math.sin(a) * d).toFixed(1)}`
}).join('') + 'Z'
const around = (count: number) => Array.from({ length: count }, (_, i) => i * 360 / count)

// Filled with the card's tint; var(--line) is the theme's outline.
const faces: ReactNode[] = [
  <><path d={star(32, 30, 22, 8, 4)} /><path d={star(50, 50, 9, 3.5, 4)} /><path d={star(13, 51, 6, 2.5, 4)} /></>,
  <><path d="M14 44a18 18 0 0 1 36 0z" /><path className="stroke" d="M8 44h48M16 53h32M32 8v9M12 17l6 7M52 17l-6 7M4 32l9 3M60 32l-9 3" /></>,
  <><path d="M38 7A25 25 0 1 0 57 45 20 20 0 0 1 38 7z" /><path d={star(48, 20, 7, 3)} /></>,
  <>{around(4).map(a => <path key={a} transform={`rotate(${a + 45} 32 29)`} d="M32 29C22 24 18 13 25 10c4-2 7 1 7 4 0-3 3-6 7-4 7 3 3 14-7 19z" />)}<path className="stroke" d="M32 31c0 12 3 20 11 26" /></>,
  <path key="bolt" d="M37 4 13 37h16l-4 23 26-35H35z" />,
  <>{around(5).map(a => <path key={a} transform={`rotate(${a} 32 32)`} d="M32 30C20 24 19 9 27 7l5 5 5-5c8 2 7 17-5 23z" />)}<circle className="core" cx="32" cy="32" r="6" /></>,
  <><path d="M20 10h24l13 16-25 30L7 26z" /><path className="shine" d="M7 26h50M20 10l5 16 7 30 7-30 5-16M25 26l7-16 7 16" /></>,
  <><path d="M32 56C10 42 6 30 8 22c3-11 18-13 24-1 6-12 21-10 24 1 2 8-2 20-24 34z" /><path className="shine" d="M15 24c0-4 3-7 7-7" /></>,
  <><path d="M25 46V12l28-6v34h-5V18l-18 4v24z" /><ellipse cx="20" cy="47" rx="10" ry="8" /><ellipse cx="43" cy="41" rx="10" ry="8" /></>,
  <><path d="M3 54 24 18l10 17 7-11 20 30z" /><path className="core" d="m24 18 7 12-5-2-3 4-3-4-3 2zM41 24l7 11-4-2-3 3-3-4z" /><path className="stroke" d="M24 18V6" /><path d="m25 6 12 4-12 4z" /></>,
  <><path d="M6 33a26 25 0 0 1 52 0q-6.500-6-13 0-6.500-6-13 0-6.500-6-13 0-6.500-6-13 0z" /><path className="stroke" d="M32 33v18a6 6 0 0 1-12 0M32 4v5" /></>,
  <><path className="stroke" d="M32 20v34M20 28h24M9 37c1 12 11 18 23 18s22-6 23-18M9 37l-4 6M9 37l7 3M55 37l4 6M55 37l-7 3" /><circle className="stroke" cx="32" cy="13" r="7" /></>,
]

export function CardFace({ art }: { art: number }) {
  return <svg className="card-face" viewBox="0 0 64 64">{faces[art]}</svg>
}

const backs: Record<ThemeName, ReactNode> = {
  anime: <>
    <rect width="100" height="100" fill="#2c2560" />
    <rect x="7" y="7" width="86" height="86" rx="10" fill="none" stroke="#8d7ab8" strokeWidth="1.500" />
    <circle cx="50" cy="50" r="27" fill="#ffd58a" opacity=".12" />
    <path d="M57 28a23 23 0 1 0 15 37 18 18 0 0 1-15-37z" fill="#ffd58a" />
    <g fill="#ffffff">{[[22, 22, 4], [78, 24, 2.500], [80, 76, 4], [24, 75, 2.500], [68, 45, 3]].map(([x, y, r]) => <path key={`${x}${y}`} d={star(x, y, r, r * .35, 4)} />)}</g>
  </>,
  heroes: <>
    <rect width="100" height="100" fill="#e5383b" />
    <g fill="#ff6a5c">{around(12).map(a => <path key={a} transform={`rotate(${a} 50 50)`} d="M50 50 42-25h16z" />)}</g>
    <rect x="7" y="7" width="86" height="86" fill="none" stroke="#fff6e0" strokeWidth="4" />
    <path d={star(50, 51, 30, 14)} fill="#ffd23f" stroke="#0b1020" strokeWidth="4" strokeLinejoin="round" />
  </>,
  office: <>
    <rect width="100" height="100" fill="#245a8c" />
    <g stroke="#ffffff1a" strokeWidth="3">{[-75, -50, -25, 0, 25, 50, 75].map(x => <path key={x} d={`M${x} 0l100 100`} />)}</g>
    <rect x="7" y="7" width="86" height="86" rx="4" fill="none" stroke="#cfe0ee" strokeWidth="2" />
    <path d="M50 24 76 50 50 76 24 50z" fill="#f6d860" />
    <path d="M42 45h16M42 55h11" stroke="#245a8c" strokeWidth="4" strokeLinecap="round" />
  </>,
}

export function CardBack({ theme }: { theme: ThemeName }) {
  return <svg className="card-back" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">{backs[theme]}</svg>
}

export function Star({ on }: { on: boolean }) {
  return <svg className={on ? 'memory-star is-on' : 'memory-star'} viewBox="0 0 40 40" aria-hidden="true"><path d={star(20, 21, 18, 8)} /></svg>
}
