import { useId, useMemo } from 'react'
import { disc } from './art/ui'

export function Token({ player, symbol }: { player: number; symbol?: string }) {
  const prefix = `t${useId().replace(/[^a-z0-9]/gi, '')}-`
  const html = useMemo(() => disc(player, !symbol).replace(/ id="/g, ` id="${prefix}`).replace(/url\(#/g, `url(#${prefix}`), [player, symbol, prefix])
  return <svg className={`token token-${player}`} viewBox="0 0 100 100" aria-hidden="true">
    <g dangerouslySetInnerHTML={{ __html: html }} />
    {symbol && <text className="an-token-symbol" x="50" y="68" textAnchor="middle" fontSize="50" fontWeight="900">{symbol}</text>}
  </svg>
}
