import type { ReactNode } from 'react'

// What the keyboard does, for screens that have one.
export function Keys({ rows }: { rows: [ReactNode, string][] }) {
  return <dl className="solo-keys">{rows.map(([keys, does]) => <div key={does}><dt>{keys}</dt><dd>{does}</dd></div>)}</dl>
}
