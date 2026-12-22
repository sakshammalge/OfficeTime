import { useTheme } from '../../themes/kit'

const lantern = (x: number, y: number, r: number) => <g transform={`translate(${x} ${y})`}>
  <path d={`M0 ${-y}V${-r * 1.15}`} stroke="#8d7fc0" strokeWidth="1.5" />
  <circle r={r * 1.9} fill="#ffb35c" opacity=".13" />
  <ellipse rx={r} ry={r * 1.15} fill="#e8663d" />
  <ellipse rx={r * .55} ry={r * 1.15} fill="#ffc56e" />
  <path d={`M${-r * .6} ${-r * 1.15}h${r * 1.2}M${-r * .6} ${r * 1.15}h${r * 1.2}`} stroke="#4a1c2c" strokeWidth={r * .34} />
</g>

// What hangs or lies around the table, in two corners so it never sits under a seat's words.
export function TableDecor() {
  const theme = useTheme()
  const art = theme === 'anime' ? <>{lantern(36, 52, 18)}{lantern(86, 96, 13)}</>
    : theme === 'heroes' ? <path d="M42 6 52 34l30 1-24 18 9 29-25-17-25 17 9-29L2 35l30-1Z" transform="translate(8 6) scale(.8)" fill="#ffd23f" stroke="#0b1020" strokeWidth="5" strokeLinejoin="round" />
    : null
  // The office table fills the room corner to corner, so there is nowhere to set anything down whole.
  if (!art) return null
  return <div className="pk-decor" aria-hidden="true">
    <svg viewBox="0 0 112 124">{art}</svg>
    {theme === 'anime' && <svg viewBox="0 0 112 124">{art}</svg>}
  </div>
}
