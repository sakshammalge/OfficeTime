import { Badge, Button } from '../../ui'
import { CompanionSlot } from '../../shell/CompanionSlot'
import type { ResultProps } from '../kit'
import { fireworks, floating } from './art/scenes'
import { petalsField } from './art/ui'
import { Brush, Pic } from './Pic'
import { useNarrow } from './useNarrow'

const party = () => fireworks(1440, 836)
const smallParty = () => fireworks(390, 788)
const quiet = () => floating(1440, 836)
const smallQuiet = () => floating(390, 788)

export function Result({ outcome, title, titleRef, detail, stats, newBest, board, boardCaption, primary, actions, children }: ResultProps) {
  const narrow = useNarrow()
  const cheer = outcome === 'win' || outcome === 'done'
  return <div className={`an-result result-${outcome}`}>
    <div className="an-sky" aria-hidden="true">
      {narrow ? <Pic box="0 0 390 788" draw={cheer ? smallParty : smallQuiet} fit="xMidYMin slice" /> : <Pic box="0 0 1440 836" draw={cheer ? party : quiet} fit="xMidYMax slice" />}
      {cheer && <Pic box="0 0 1000 600" draw={petalsField} className="an-confetti" />}
    </div>
    <div className="an-scroll">
      <div className="an-scroll-paper">
        {newBest && <Badge tone="success" icon="trophy">New personal best</Badge>}
        <h2 className="result-title" ref={titleRef} tabIndex={-1}>{title}</h2>
        <Brush colour={cheer ? '#e8588f' : '#7d74b8'} />
        {detail && <p className="an-detail">{detail}</p>}
        {board && <figure className="an-board">{board}{boardCaption && <figcaption>{boardCaption}</figcaption>}</figure>}
        {stats.length > 0 && <dl className={`an-stats an-stats-${stats.length}`}>{stats.map(stat => <div key={stat.label}><dt>{stat.label}</dt><dd>{stat.value}</dd></div>)}</dl>}
        {children}
      </div>
    </div>
    <div className="an-result-actions">
      <Button variant="primary" size="l" icon={primary.icon} disabled={primary.disabled} onClick={primary.onClick}>{primary.label}</Button>
      {actions.map(action => <Button key={action.label} icon={action.icon} disabled={action.disabled} onClick={action.onClick}>{action.label}</Button>)}
    </div>
    <CompanionSlot size="l" />
  </div>
}
