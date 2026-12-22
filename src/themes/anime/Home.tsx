import type { CSSProperties } from 'react'
import { Button } from '../../ui'
import { CompanionSlot } from '../../shell/CompanionSlot'
import type { HomeProps } from '../kit'
import * as A from './art/paint'
import { homeLand, homeLandPhone, fireworks } from './art/scenes'
import { petalsField } from './art/ui'
import { Crescent, Pic } from './Pic'
import { useNarrow } from './useNarrow'
import { Plaque } from './Plaque'
import { JoinForm } from './JoinForm'

const stars = () => A.stars(1920, 330, 200, 11)
const moon = A.moon(0, 0, 74)
const branch = () => A.branch(-6, 138, 1.12, 1)
const drift = () => A.petals([[318, 232, 1.1, 40], [276, 318, .9, -30], [372, 396, .8, 100, .8], [196, 408, 1, 15, .85], [40, 350, .7, 130, .7]])
const party = () => fireworks(1440, 836)

// The day as the moon's path: gold behind it, dotted ahead.
function MoonPath({ t, moving }: { t: number; moving: boolean }) {
  const at = (u: number): CSSProperties => ({ left: `${50 - 50 * Math.cos(Math.PI * u)}%`, top: `${100 - 100 * Math.sin(Math.PI * u)}%` })
  const end = at(t)
  const curve = (from: number, to: number) => Array.from({ length: 49 }, (_, i) => {
    const u = from + (to - from) * i / 48
    return `${i ? 'L' : 'M'}${(500 - 500 * Math.cos(Math.PI * u)).toFixed(1)} ${(400 - 400 * Math.sin(Math.PI * u)).toFixed(1)}`
  }).join('')
  return <div className="an-arc" aria-hidden="true">
    <svg viewBox="0 0 1000 400" preserveAspectRatio="none">
      {moving && <path className="an-arc-done" d={curve(0, t)} />}
      <path className="an-arc-ahead" d={curve(moving ? t : 0, 1)} />
    </svg>
    {[.125, .25, .375, .5, .625, .75, .875].map(u => <i key={u} className={moving && u < t ? 'an-arc-dot is-done' : 'an-arc-dot'} style={at(u)} />)}
    <i className="an-arc-end is-start" style={at(0)} />
    <i className="an-arc-end" style={at(1)} />
    <span className="an-moon" style={end}><Pic box="-240 -240 480 480" draw={moon} /></span>
  </div>
}

export function Home({ now, timer, parts, progress, completed, celebrate, finishLabel, startLabel, finishForm, editing, onEdit, thought, thoughtSource, resume, resumeTitle, onPlay, onJoin, onHost, joinError, joining }: HomeProps) {
  const narrow = useNarrow()
  const date = new Date(now).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
  const state = !timer ? 'is-unset' : completed ? 'is-complete' : 'is-running'
  return <div className="an-home">
    <section className={`an-hero ${state}${editing ? ' is-editing' : ''}${celebrate ? ' celebrate' : ''}`} aria-label="Your countdown">
      <div className="an-hero-sky" aria-hidden="true">
        <Pic box="0 0 1920 330" draw={stars} fit="xMidYMin slice" className="an-hero-stars" />
        {narrow ? <Pic box="0 250 390 346" draw={homeLandPhone} fit="xMidYMax slice" className="an-hero-land" />
          : <Pic box="-240 270 1920 510" draw={homeLand} fit="xMidYMax slice" className="an-hero-land" />}
        {celebrate && <Pic box="0 0 1440 836" draw={party} fit="xMidYMin slice" className="an-hero-party" />}
        <Pic box="0 0 400 320" draw={branch} fit="xMinYMin meet" className="an-hero-branch" />
        <Pic box="0 0 400 320" draw={drift} fit="xMinYMin meet" className="an-hero-petals" />
      </div>
      <MoonPath t={!timer ? .74 : completed ? .86 : Math.max(.04, Math.min(.96, progress / 100))} moving={!!timer} />
      <div className="an-hero-body">
        <p className="an-date">{date}</p>
        <div className="an-numerals countdown" role="timer" aria-label={timer ? `${parts[0]} hours ${parts[1]} minutes ${parts[2]} seconds remaining` : 'Countdown not set'}>
          <span aria-hidden="true">{parts.join(':')}</span>
        </div>
        <h1>{completed ? 'You made it, adventurer.' : timer ? <>Left until <span className="an-wide">you finish at </span>{finishLabel}</> : 'Give your day a finish line.'}</h1>
        {!timer && <p className="an-hero-note">Tell us when you finish and the moon will keep time for you.</p>}
        {completed && <p className="an-hero-note">Your countdown is complete. Head home when you are ready, or stay for a game.</p>}
        {timer && <div className="an-day">
          <span><span className="an-wide">{completed ? 'Finish line reached' : `${Math.floor(progress)}% of your day done`}</span><span className="an-slim">{completed ? 'Done' : `${Math.floor(progress)}% done`}</span></span>
          <div className="an-track" role="progressbar" aria-label="Progress since setting this countdown, not attendance progress" aria-valuenow={Math.floor(progress)} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${progress}%` }} /></div>
          <Button aria-expanded={editing} onClick={onEdit}><Pencil />Edit finish time</Button>
        </div>}
        {editing && <div className="an-finish">{finishForm}</div>}
      </div>
      {timer && <>
        <p className="an-end is-start"><span>Started</span> <b>{startLabel}</b></p>
        <p className="an-end"><span>Finish</span> <b>{finishLabel}</b></p>
      </>}
      {celebrate && <Pic box="0 0 1000 600" draw={petalsField} className="an-confetti" />}
    </section>
    <div className="an-home-main">
      <section className="an-resume" aria-labelledby="resume-title">
        <h2 id="resume-title">{resumeTitle}</h2>
        <div className="an-resume-grid">{resume.map(game => <Plaque key={game.id} game={game} onPlay={onPlay} action="Play" />)}</div>
      </section>
      <figure className="an-thought"><Crescent /><blockquote>{thought}</blockquote><figcaption>Thought of the day<small>{thoughtSource}</small></figcaption></figure>
    </div>
    <aside className="an-home-side">
      <section className="an-panel an-together-card" aria-labelledby="together-card">
        <h2 id="together-card">Play together</h2>
        <p>Join a friend&rsquo;s room, or start your own.</p>
        <JoinForm onJoin={onJoin} error={joinError} busy={joining} primary={!editing} />
        <Button full icon="plus" onClick={onHost}>Start a room</Button>
      </section>
      <CompanionSlot size="m" className="an-home-companion" />
    </aside>
  </div>
}

const Pencil = () => <svg className="ui-icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="m4 20 1-4.5L16 4.500l3.500 3.500L8.500 19zM14 6.500 17.500 10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
