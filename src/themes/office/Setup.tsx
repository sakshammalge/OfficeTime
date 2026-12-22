import { useId } from 'react'
import { CompanionSlot } from '../../shell/CompanionSlot'
import { Button, Icon } from '../../ui'
import { Art } from '../Art'
import type { SetupProps, SetupSection } from '../kit'
import { inkScrawl, paperclipArt } from './art/places'

// A ruled table of tick boxes. Options with a note get a row each; short ones share a row.
export function Choices({ section, number }: { section: SetupSection; number?: number }) {
  const id = useId()
  const listed = section.kind === 'opponent'
  const chosen = section.options.find(option => option.value === section.value)
  return <div className={`of-choice options-${section.kind}${listed ? ' is-listed' : ''}${section.custom ? ' is-custom' : ''}`} role="group" aria-labelledby={id}>
    <h3 id={id}>{number !== undefined && <span aria-hidden="true">{number}</span>}{section.label}</h3>
    {section.custom ?? <div className="of-table">{section.options.map((option, i) =>
      <button type="button" key={option.value} aria-pressed={option.value === section.value} disabled={section.disabled}
        aria-label={option.label} aria-describedby={option.note ? `${id}${i}` : undefined} onClick={() => section.onChange(option.value)}>
        <span className="of-tick" aria-hidden="true"><Icon name="check" size={16} /></span>
        <strong>{option.label}</strong>{option.note && <small id={`${id}${i}`}>{option.note}</small>}
      </button>)}</div>}
    {chosen?.note && !section.custom && <p className="of-choice-note" aria-hidden="true">{chosen.note}</p>}
  </div>
}

export function Setup({ title, intro, sections, preview, previewCaption, summary, start, children }: SetupProps) {
  return <div className={`of-setup${preview ? ' has-preview' : ''}`}>
    <div className="of-form-paper" aria-hidden="true" />
    <header className="of-form-head">
      <div><h2>{title}</h2>{intro && <p>{intro}</p>}</div>
      <p className="of-stamp">Request for leisure<strong>Form 27-B</strong></p>
    </header>
    <div className="of-form-body">
      {sections.map((section, i) => <Choices key={section.id} section={section} number={i + 1} />)}
      {children}
    </div>
    <div className="of-form-foot">
      <div className="of-signature" aria-hidden="true"><Art svg={inkScrawl} /><span>Signature of requester (already filled in, to save time)</span></div>
      <div className="of-form-start">
        {summary && <p className="of-summary">{summary}</p>}
        <Button variant="primary" size="l" icon="play" full disabled={start.disabled} onClick={() => { document.documentElement.scrollTop = 0; start.onClick() }}>{start.label}</Button>
        {start.reason && <p className="of-reason">{start.reason}</p>}
      </div>
    </div>
    <aside className="of-setup-side">
      {preview && <figure className="of-attachment">
        <Art svg={paperclipArt} className="of-clip" />
        <div className="of-graph">{preview}</div>
        <figcaption><strong>Attachment A</strong>{previewCaption && <span>{previewCaption}</span>}</figcaption>
      </figure>}
      <p className="of-sticky of-approval">Approval usually takes no time at all.</p>
      <CompanionSlot size="m" />
    </aside>
  </div>
}
