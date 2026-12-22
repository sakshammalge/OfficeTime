import type { ReactNode } from 'react'

export function PlayerCard({ name, token, art, detail, wins, active, children }: {
  name: ReactNode
  token?: ReactNode
  art?: ReactNode       // a portrait, for themes that draw one
  detail?: ReactNode
  wins?: number
  active?: boolean      // their turn
  children?: ReactNode
}) {
  return <div className={`player-card${active ? ' is-turn' : ''}`}>
    {art && <div className="player-card-art">{art}</div>}
    {token && <span className="player-card-token">{token}</span>}
    <div className="player-card-text">
      <div className="player-card-name">{name}</div>
      {detail && <div className="player-card-detail">{detail}</div>}
      {wins !== undefined && <div className="player-card-wins"><b title="Games won">{wins}</b> {wins === 1 ? 'win' : 'wins'}</div>}
      {children}
    </div>
  </div>
}
