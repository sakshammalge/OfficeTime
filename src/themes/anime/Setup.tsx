import { Button } from '../../ui'
import { CompanionSlot } from '../../shell/CompanionSlot'
import type { SetupProps } from '../kit'
import { Cover } from './Cover'
import { Options } from './Options'
import { Brush } from './Pic'

export function Setup({ game, title, intro, sections, preview, previewCaption, summary, start, children }: SetupProps) {
  return <div className="an-setup">
    <div className="an-setup-form">
      <header className="an-title">
        <h2 className="setup-title">{title}</h2>
        <Brush />
        {intro && <p>{intro}</p>}
      </header>
      <div className="an-setup-sections">{sections.map(section => <Options key={section.id} section={section} />)}</div>
      {children}
      <div className="an-start">
        <Button variant="primary" size="l" icon="play" disabled={start.disabled} onClick={() => { document.documentElement.scrollTop = 0; start.onClick() }}>{start.label}</Button>
        {(summary || start.reason) && <div>{summary && <p className="an-summary">{summary}</p>}{start.reason && <p className="an-reason">{start.reason}</p>}</div>}
      </div>
    </div>
    <aside className="an-setup-side">
      <figure className={`an-note${preview ? '' : ' is-cover'}`}>
        <div className="an-paper">{preview ?? <Cover game={game} />}</div>
        {preview && previewCaption && <figcaption>{previewCaption}</figcaption>}
      </figure>
      <CompanionSlot size="m" />
    </aside>
  </div>
}
