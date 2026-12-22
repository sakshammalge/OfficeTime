import { Fragment, useRef } from 'react'
import { FEATURED } from '../../games/catalog'
import { CompanionSlot } from '../../shell/CompanionSlot'
import { Button, Icon } from '../../ui'
import { Art } from '../Art'
import type { HomeProps } from '../kit'
import { city } from './art/scenery'
import { panelRays, together } from './art/scenes'
import { Cover } from './Cover'
import { JoinForm } from './JoinForm'
import { useBox } from './useBox'

export function Home({ now, timer, parts, progress, completed, celebrate, finishLabel, startLabel, finishForm, editing, onEdit, thought, thoughtSource, resume, resumeTitle, onPlay, onJoin, onHost, joinError, joining }: HomeProps) {
  const art = useRef<HTMLDivElement>(null)
  const [width, height] = useBox(art, 1044, 640)
  const date = new Date(now).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
  const percent = Math.floor(progress)
  return <div className="h-home">
    <section className={`h-splash${celebrate ? ' celebrate' : ''}${timer ? '' : ' is-unset'}${completed ? ' is-done' : ''}${editing ? ' is-editing' : ''}`} aria-label="Your countdown">
      <div className="h-stage">
        <div className="h-stage-art" ref={art}><Art svg={city(width, height)} /></div>
        <p className="h-caption h-date">{date}</p>
        {completed && <p className="h-cheer">Home time!</p>}
        <div className="h-time" role="timer" aria-label={timer ? `${parts[0]} hours ${parts[1]} minutes ${parts[2]} seconds remaining` : 'Countdown not set'}>
          {timer ? parts.map((part, i) => <Fragment key={i}>{i > 0 && <i>:</i>}<b>{part}</b></Fragment>) : <span aria-hidden="true">When do you finish?</span>}
        </div>
      </div>
      <div className="h-finish">
        <h1>{completed ? 'You made it, adventurer.' : timer ? `Left until you finish at ${finishLabel}` : 'Give your day a finish line.'}</h1>
        {timer && <>
          <div className="h-meter" role="progressbar" aria-label="Progress since setting this countdown, not attendance progress" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${progress}%` }} /></div>
          <p className="h-done"><span>{completed ? 'Finish line reached' : `${percent}% of your day done`}</span><span>Started {startLabel}</span></p>
          <div className="h-finish-actions">
            <Button variant={editing ? 'secondary' : 'primary'} icon="play" onClick={() => onPlay(FEATURED)}>Play a quick game</Button>
            <Button icon="clock" aria-expanded={editing} onClick={onEdit}>Edit finish time</Button>
          </div>
        </>}
        {editing && finishForm}
      </div>
    </section>

    <section className="h-together" aria-labelledby="h-together-title">
      <Art className="h-panel-art" svg={panelRays('#2f6bff', '#3f77ff', 'corner')} />
      <Art className="h-friends" svg={together()} />
      <h2 className="h-plate" id="h-together-title">Play together</h2>
      <p>Got a room code from a friend?</p>
      <JoinForm onJoin={onJoin} error={joinError} busy={joining} />
      <button type="button" className="h-host" onClick={onHost}><Icon name="users" size={20} />Or host a room of your own</button>
    </section>
    <div className="h-mate">
      <Art className="h-panel-art" svg={panelRays('#e5383b', '#f25a52', 'centre')} />
      <CompanionSlot size="m" />
    </div>

    <section className="h-resume" aria-labelledby="resume-title">
      <h2 className="h-plate" id="resume-title">{resumeTitle}</h2>
      <div className="h-resume-grid">{resume.map(game =>
        <button type="button" key={game.id} className="h-story" aria-label={`Play ${game.name}`} onClick={() => onPlay(game.id)}>
          <span className="h-story-art"><Cover game={game.id} /></span>
          <span className="h-story-cap">
            <span className="h-story-text"><strong>{game.name}</strong><span>{game.tag ?? game.fact}</span></span>
            <span className="h-pill">Play</span>
            <Icon name="chevron-down" size={24} className="h-story-go" />
          </span>
        </button>)}</div>
    </section>
    <figure className="h-thought"><figcaption>Thought of the day</figcaption><blockquote>{thought}</blockquote><small>{thoughtSource}</small></figure>
  </div>
}
