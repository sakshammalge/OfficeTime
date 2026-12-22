import { useRef } from 'react'
import { CompanionSlot } from '../../shell/CompanionSlot'
import { Button } from '../../ui'
import { Art } from '../Art'
import type { ResultProps } from '../kit'
import { burst, splash } from './art/scenery'
import { useBox } from './useBox'

export function Result({ outcome, title, titleRef, detail, stats, newBest, board, boardCaption, primary, actions, children }: ResultProps) {
  const sky = useRef<HTMLDivElement>(null)
  const [width, height] = useBox(sky, 1440, 836)
  const loud = outcome === 'win' || outcome === 'done'
  return <div className={`h-result result-${outcome}${board ? ' has-board' : ''}`}>
    <div className="h-sky" ref={sky} aria-hidden="true"><Art svg={splash(width, height, outcome)} /></div>
    <div className="h-result-main">
      <div className={`h-headline${title.length > 16 ? ' is-long' : ''}`}>
        {loud && <Art className="h-burst" svg={burst()} />}
        <h2 ref={titleRef} tabIndex={-1}>{title}</h2>
      </div>
      {newBest && <p className="h-newbest">New personal best</p>}
      {detail && <p className="h-detail">{detail}</p>}
      {stats.length > 0 && <dl className={`h-stats h-stats-${Math.min(stats.length, 4)}`}>{stats.map(stat => <div key={stat.label}><dt>{stat.label}</dt><dd>{stat.value}</dd></div>)}</dl>}
      {children}
      <div className={`h-result-actions h-actions-${actions.length}`}>
        <Button variant="primary" size="l" icon={primary.icon} disabled={primary.disabled} onClick={primary.onClick}>{primary.label}</Button>
        {actions.map(action => <Button key={action.label} icon={action.icon} disabled={action.disabled} onClick={action.onClick}>{action.label}</Button>)}
      </div>
    </div>
    <div className="h-result-side">
      {board && <figure className="h-final">{board}{boardCaption && <figcaption>{boardCaption}</figcaption>}</figure>}
      <CompanionSlot size="l" />
    </div>
  </div>
}
