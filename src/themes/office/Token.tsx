// A toy counter. Six players, told apart by the stamped shape as well as the colour.
const marks = [
  'm20 11 2.6 5.6 6 .8-4.4 4.200 1.1 6-5.3-3-5.3 3 1.1-6-4.400-4.200 6-.8Z',
  'M20 12a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm0 3.5a4.500 4.500 0 1 1 0 9 4.500 4.500 0 0 1 0-9Z',
  'M20 11.5 28.500 26h-17Z', 'M13.500 13.500h13v13h-13Z', 'M20 11 29 20 20 29 11 20Z', 'M17 12h6v5h5v6h-5v5h-6v-5h-5v-6h5Z',
]

export function Token({ player, symbol }: { player: number; symbol?: string }) {
  return <svg className={`token token-${player}`} viewBox="0 0 40 40" aria-hidden="true">
    <circle className="token-face" cx="20" cy="20" r="19.5" />
    <circle cx="20" cy="20" r="19.5" fill="#000" opacity=".26" />
    <circle className="token-face" cx="19.2" cy="18.9" r="17.8" />
    <circle cx="18.2" cy="17.6" r="14" fill="#fff" opacity=".17" />
    <circle cx="20" cy="20" r="12.5" fill="none" stroke="#000" strokeWidth="1.6" opacity=".2" />
    {symbol ? <text className="token-mark" x="20" y="26.5" textAnchor="middle" fontSize="18" fontWeight="700">{symbol}</text>
      : <path className="token-mark" fillRule="evenodd" opacity=".86" d={marks[player % marks.length]} />}
    <ellipse cx="12.5" cy="10.5" rx="6" ry="3.4" transform="rotate(-35 12.5 10.5)" fill="#fff" opacity=".55" />
  </svg>
}
