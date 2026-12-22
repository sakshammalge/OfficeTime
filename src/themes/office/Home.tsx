import { CompanionSlot } from '../../shell/CompanionSlot'
import { Button, Icon } from '../../ui'
import { Art } from '../Art'
import { JoinForm } from './JoinForm'
import type { HomeProps } from '../kit'
import { birthday, confetti, homeLeft, homeRight, leaving, slats } from './art/places'
import { Cover } from './Cover'

const units = ['hours', 'minutes', 'seconds']

function Calendar({ now }: { now: number }) {
  const date = new Date(now)
  return <div className="of-calendar">
    <span className="of-calendar-month">{date.toLocaleDateString('en-GB', { month: 'long' })}</span>
    <strong>{date.getDate()}</strong>
    <span className="of-calendar-day">{date.toLocaleDateString('en-GB', { weekday: 'long' })}</span>
  </div>
}

export function Home({ now, timer, parts, progress, completed, celebrate, finishLabel, startLabel, finishForm, editing, onEdit, thought, thoughtSource, resume, resumeTitle, onPlay, onJoin, onHost, joinError, joining }: HomeProps) {
  return <div className="of-home">
    <section className={`of-hero${celebrate ? ' celebrate' : ''}${completed ? ' is-done' : ''}${timer ? '' : ' is-unset'}`} aria-label="Your countdown">
      <Art svg={slats} className="of-slats" />
      {completed && <Art svg={confetti} className="of-hero-confetti" />}
      <Art svg={homeLeft} className="of-hero-left" />
      <Art svg={homeRight} className="of-hero-right" />
      <div className="of-desk" aria-hidden="true" />
      <Art svg={completed ? leaving : birthday} className="of-banner" />
      <h1>{completed ? 'You made it, adventurer.' : timer ? `Home time is ${finishLabel}` : 'Give your day a finish line.'}</h1>
      <div className="of-clockrow">
        <div className="of-clock" role="timer" aria-label={timer ? `${parts[0]} hours ${parts[1]} minutes ${parts[2]} seconds remaining` : 'Countdown not set'}>
          <div className="of-clock-case">{parts.map((part, i) => <span className="of-flip" key={i}><strong>{part}</strong><small>{units[i]}</small></span>)}</div>
        </div>
        <Calendar now={now} />
      </div>
      <div className="of-memo">
        {timer && <div className="of-progress">
          <div className="of-progress-main">
            <span>{completed ? 'Finish line reached. The arcade stays open.' : `Your day is ${Math.floor(progress)}% done`}</span>
            <div className="of-track" role="progressbar" aria-label="Progress since setting this countdown, not attendance progress" aria-valuenow={Math.floor(progress)} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${progress}%` }} /></div>
            <small>Started {startLabel}{completed && `, finished ${finishLabel}`}</small>
          </div>
          <Button icon="settings" aria-expanded={editing} onClick={onEdit}>Edit finish time</Button>
        </div>}
        {!timer && <p className="of-memo-lead">When do you head home? Set it once and the clock does the rest.</p>}
        {editing && finishForm}
      </div>
      <div className="of-hero-companion"><CompanionSlot size="l" /></div>
    </section>
    <div className="of-below">
      <section className="of-resume" aria-labelledby="resume-title">
        <h2 id="resume-title">{resumeTitle}</h2>
        <div className="of-resume-grid">{resume.map((game, i) =>
          <button type="button" key={game.id} className="of-resume-card" aria-label={`Play ${game.name}`} onClick={() => onPlay(game.id)}>
            <span className="of-resume-art"><Cover game={game.id} /></span>
            <span className="of-resume-text"><strong>{game.name}</strong><span>{game.tag ?? game.fact}</span></span>
            <span className={`of-key${i === 0 && timer && !editing ? ' is-primary' : ''}`}><span>Play</span><Icon name="arrow-right" size={20} /></span>
          </button>)}</div>
      </section>
      <aside className="of-side">
        <section className="of-together-card" aria-labelledby="of-together-title">
          <h2 id="of-together-title">Play together</h2>
          <p>Got a code from a colleague? Enter it here.</p>
          <JoinForm onJoin={onJoin} error={joinError} busy={joining} />
          <Button variant="ghost" icon="plus" onClick={onHost}>Start a new room</Button>
        </section>
        <figure className="of-sticky of-thought">
          <figcaption>Thought of the day<small>{thoughtSource}</small></figcaption>
          <blockquote>{thought}</blockquote>
        </figure>
      </aside>
    </div>
  </div>
}
