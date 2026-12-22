import { useState } from 'react'
import { CompanionSlot } from '../../shell/CompanionSlot'
import { Button } from '../../ui'
import { Art } from '../Art'
import type { ResultProps } from '../kit'
import { blueSeal, confetti, goldSeal, signature, trophyArt } from './art/places'

// Each ending has its own piece of paper; only a win gets the curtain and the confetti.
const papers = {
  win: { heading: 'Employee award certificate', signed: 'Head of morale', dated: 'Date of triumph' },
  done: { heading: 'Certificate of completion', signed: 'Head of morale', dated: 'Date filed' },
  draw: { heading: 'Minutes of the meeting', signed: 'Noted by the chair', dated: 'Meeting date' },
  loss: { heading: 'Incident report', signed: 'Witness', dated: 'Date of incident' },
}

export function Result({ outcome, title, titleRef, detail, stats, newBest, board, boardCaption, primary, actions, children }: ResultProps) {
  const paper = papers[outcome]
  const party = outcome === 'win'
  const [today] = useState(() => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }))
  return <div className={`of-result is-${outcome}${board ? ' has-board' : ''}`}>
    {(party || outcome === 'done') && <div className="of-drape" aria-hidden="true" />}
    {party && <Art svg={confetti} className="of-result-confetti" />}
    <div className="of-certificate">
      <div className="of-certificate-sheet">
        <p className="of-certificate-kind">{paper.heading}</p>
        <h2 ref={titleRef} tabIndex={-1}>{title}</h2>
        {detail && <p className="of-certificate-detail">{detail}</p>}
        {newBest && <p className="of-best">New personal best</p>}
        {stats.length > 0 && <dl className="of-certificate-stats">{stats.map(stat => <div key={stat.label}><dt>{stat.label}</dt><dd>{stat.value}</dd></div>)}</dl>}
        {children}
        <div className="of-certificate-foot" aria-hidden="true">
          <div><Art svg={signature} /><span>{paper.signed}</span></div>
          <div><b>{today}</b><span>{paper.dated}</span></div>
        </div>
      </div>
      {(party || outcome === 'done') && <Art svg={party ? goldSeal : blueSeal} className="of-seal" />}
    </div>
    {board ? <figure className="of-exhibit">{board}<figcaption><strong>Exhibit A</strong>{boardCaption && <span>{boardCaption}</span>}</figcaption></figure>
      : party && <Art svg={trophyArt} className="of-prop" />}
    <div className="of-result-companion"><CompanionSlot size="l" /></div>
    <div className="of-actions">
      <Button variant="primary" size="l" icon={primary.icon} disabled={primary.disabled} onClick={primary.onClick}>{primary.label}</Button>
      {actions.map(action => <Button key={action.label} size="l" icon={action.icon} disabled={action.disabled} onClick={action.onClick}>{action.label}</Button>)}
    </div>
  </div>
}
