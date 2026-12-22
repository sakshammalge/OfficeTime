import { CompanionSlot } from '../../shell/CompanionSlot'
import { Button } from '../../ui'
import type { SetupProps } from '../kit'
import { Cover } from './Cover'
import { Section } from './Sections'

export function Setup({ game, title, intro, sections, preview, previewCaption, summary, start, children }: SetupProps) {
  // The board size lives beside its preview; everything else is a choice panel.
  const board = sections.filter(section => section.kind === 'board' && preview)
  const choices = sections.filter(section => !board.includes(section))
  const panels = choices.filter(section => section.kind !== 'opponent').length
  return <div className={`h-setup h-panels-${Math.min(panels, 4)}${choices.length > panels ? ' has-modes' : ''}`}>
    <header className="h-setup-head">
      <div><h2 className="setup-title h-setup-title">{title}</h2>{intro && <p>{intro}</p>}</div>
      <CompanionSlot size="s" />
    </header>
    <div className="h-choices">
      {choices.map(section => <Section key={section.id} section={section} />)}
      {children && <div className="h-section h-extra">{children}</div>}
    </div>
    <div className="h-board-stage">
      {board.map(section => <Section key={section.id} section={section} />)}
      {preview ? <figure className="h-preview"><div>{preview}</div>{previewCaption && <figcaption>{previewCaption}</figcaption>}</figure>
        : <div className="h-preview h-preview-cover"><Cover game={game} /></div>}
      {summary && <p className="h-summary">{summary}</p>}
      <div className="h-start">
        {start.reason && <p>{start.reason}</p>}
        <Button variant="primary" size="l" icon="play" full disabled={start.disabled} onClick={() => { document.documentElement.scrollTop = 0; start.onClick() }}>{start.label}</Button>
      </div>
    </div>
  </div>
}
