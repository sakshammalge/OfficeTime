import { useMemo } from 'react'
import { Art } from '../Art'
import { brush, crescent } from './art/ui'

// A painting that fills its box. `draw` must be a stable module function or string.
export function Pic({ box, draw, fit = 'xMidYMid slice', className }: { box: string; draw: string | (() => string); fit?: string; className?: string }) {
  const svg = useMemo(() => `<svg viewBox="${box}" preserveAspectRatio="${fit}">${typeof draw === 'string' ? draw : draw()}</svg>`, [box, draw, fit])
  return <Art svg={svg} className={className} />
}
export const Crescent = ({ colour, className = 'an-crescent' }: { colour?: string; className?: string }) => <Art svg={crescent(colour)} className={className} />
export const Brush = ({ colour }: { colour?: string }) => <Art svg={brush(colour)} className="an-brush" />
export const PageTitle = ({ children }: { children: string }) => <div className="an-title"><h1>{children}</h1><Brush /></div>
