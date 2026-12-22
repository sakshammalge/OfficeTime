import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { GamePanel, type GameId } from './games/GamePanel'
import { GameArt, Logo, Scene } from './Artwork'
import { companionConfig, providerLabel } from '../companion.config'
import { Companion } from './companion/Companion'
import { tableParam } from './games/poker/display'
import { readSession } from './games/poker/session'
import { ARCADE_ID, lastRoom, roomLink, roomRequested } from './games/online/session'
import { createActivityFeed, isSoloGame } from './companion/activity'
import type { GameResult, PlayMoment } from './companion/dialogue'
import { BASE_TITLE, clockParts, dailyThought, tabTitle, loadState, nextDeadline, remaining, STORAGE_KEY, targetLabel, type Theme } from './lib/state'
import { useDailyThought } from './lib/useDailyThought'
import './App.css'

const games: { id: GameId; name: string; tag: string; description: string; record: string; unit: string }[] = [
  { id: 'memory', name: 'Memory Match', tag: 'A LITTLE BRAIN MAGIC', description: 'Find your pairs. Trust your instincts.', record: 'memoryMoves', unit: 'moves' },
  { id: 'snake', name: 'Pixel Snake', tag: 'THE CLASSIC, RELOADED', description: 'Small snake. Big snack ambitions.', record: 'snakeScore', unit: 'pts' },
  { id: '2048', name: '2048', tag: 'ONE MORE MERGE', description: 'Slide, combine, and chase the big one.', record: 'puzzleScore', unit: 'pts' },
  { id: 'reaction', name: 'Lightning Reflex', tag: 'BLINK AND YOU MISS IT', description: 'How fast is your inner superhero?', record: 'reactionMs', unit: 'ms' },
  { id: 'typing', name: 'Typing Sprint', tag: 'FINGERS, MEET FLOW', description: 'Find your rhythm in a quick typing dash.', record: 'typingWpm', unit: 'WPM' },
  { id: 'tictactoe', name: 'Tic-Tac-Tactics', tag: 'A WORTHY LITTLE RIVAL', description: 'You, a clever computer, and nine squares.', record: 'tttDraws', unit: 'draws' },
  { id: 'stopwatch', name: 'Inner Clock', tag: 'TRUST YOUR TIMING', description: 'Count in your mind. Stop on the dot.', record: 'stopwatchErrorMs', unit: 'ms error' },
  { id: 'bollywood', name: 'Whodunit', tag: 'FIVE CATEGORIES, ONE MYSTERY', description: '40 candidates. Ask, eliminate, and guess.', record: '', unit: '' },
  { id: 'hangman', name: 'Hangman', tag: 'A WORD BETWEEN FRIENDS', description: 'Set a secret. Swap roles. Guess together.', record: '', unit: '' },
  { id: 'battleship', name: 'Battleship', tag: 'SMALL OCEAN, BIG RIVALRY', description: 'Place your fleet. Make every missile count.', record: '', unit: '' },
  { id: 'bricks', name: 'Brick Breaker', tag: 'ONE MORE BOUNCE', description: 'Angle the paddle. Bring down the wall.', record: 'bricksScore', unit: 'pts' },
  { id: 'aliens', name: 'Alien Waves', tag: 'HOLD THE LINE', description: 'Slide, fire, and see off every wave.', record: 'aliensScore', unit: 'pts' },
  { id: 'maze', name: 'Maze Chase', tag: 'SNACKS AROUND EVERY CORNER', description: 'Gather the crumbs. Dodge the chasers.', record: 'mazeScore', unit: 'pts' },
  { id: 'fourrow', name: 'Four in a Row', tag: 'DROP, BLOCK, CONNECT', description: 'Line up four before your rival does.', record: '', unit: '' },
  { id: 'dots', name: 'Dots & Boxes', tag: 'A DOODLE DUEL', description: 'Draw a line. Claim the most boxes.', record: '', unit: '' },
  { id: 'poker', name: 'Poker', tag: 'ONE TABLE, ALL YOUR FRIENDS', description: 'Texas hold\u2019em for 2\u20138 players, with play chips only.', record: '', unit: '' },
]
// The companion is hidden and told nothing while these are open (poker is always private: other people's seats are not mine to share).
const privateGames: readonly GameId[] = ['bollywood', 'hangman', 'battleship', 'fourrow', 'dots', 'poker']
const PAIR = '1\u20132 PLAYERS \u00b7 VS COMPUTER OR PASS & PLAY \u00b7 '
// Multiplayer cards say who can play; the rest show a record.
const playerNotes: Partial<Record<GameId, string>> = {
  bollywood: `${PAIR}OR ONLINE`,
  hangman: `${PAIR}ONLINE FOR UP TO 8`,
  battleship: `${PAIR}OR ONLINE`,
  fourrow: `${PAIR}OR ONLINE`,
  dots: '1\u20136 PLAYERS \u00b7 VS COMPUTER OR PASS & PLAY \u00b7 ONLINE FOR UP TO 6',
  poker: '2\u20138 PLAYERS \u00b7 ONLINE \u00b7 PLAY CHIPS ONLY',
}
const themes: { id: Theme; symbol: string; name: string; label: string }[] = [
  { id: 'anime', symbol: '\u2726', name: 'Moonlit quest', label: 'Anime' },
  { id: 'heroes', symbol: '\u26a1', name: 'Hero hour', label: 'Heroes' },
  { id: 'office', symbol: '\u2615', name: 'The breakroom', label: 'Sitcom' },
]

// A shared link, or a seat saved by a refresh, opens its game directly. An explicit link beats a saved seat.
function requestedGame(): { game: GameId; online: boolean } | null {
  if (tableParam() !== null || (!roomLink() && !lastRoom() && readSession() !== null)) return { game: 'poker', online: false }
  const room = roomRequested()
  return room ? { game: ARCADE_ID[room], online: true } : null
}

function useClock(onTick: (now: number) => void) {
  const [now, setNow] = useState(Date.now)
  const notify = useEffectEvent(onTick)
  useEffect(() => {
    const update = () => {
      const current = Date.now()
      setNow(current)
      notify(current)
    }
    const interval = window.setInterval(update, 250)
    window.addEventListener('focus', update)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', update)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  return now
}

function App() {
  const [loaded] = useState(() => loadState({ getItem: key => localStorage.getItem(key) }, Date.now()))
  const [saved, setSaved] = useState(loaded.data)
  const [storageError, setStorageError] = useState(loaded.error)
  const [notice, setNotice] = useState('')
  const [finishTime, setFinishTime] = useState(() => loaded.data.timer ?
    `${String(new Date(loaded.data.timer.deadline).getHours()).padStart(2, '0')}:${String(new Date(loaded.data.timer.deadline).getMinutes()).padStart(2, '0')}` : '18:00')
  const [requested] = useState(requestedGame)
  const [activeGame, setActiveGame] = useState<GameId | null>(requested?.game ?? null)
  const [online, setOnline] = useState(requested?.online ?? false)
  // Only the game opened on load skips the opponent choice.
  const [resumeOnline, setResumeOnline] = useState(requested?.online ?? false)
  const [gameResult, setGameResult] = useState<GameResult | null>(null)
  const [soloMode, setSoloMode] = useState(false)
  const [yourTurn, setYourTurn] = useState(false)
  const [tabHidden, setTabHidden] = useState(() => document.hidden)
  const [moment, setMoment] = useState<{ id: number; moment: PlayMoment } | null>(null)
  const momentCount = useRef(0)
  const [activity] = useState(() => {
    const feed = createActivityFeed()
    if (requested) feed.setSuppressed(true)
    feed.record({ kind: 'interface', action: 'site-opened' })
    return feed
  })
  const [editTimer, setEditTimer] = useState(false)
  const [celebrate, setCelebrate] = useState(false)
  const audio = useRef<AudioContext | null>(null)
  const oscillators = useRef<OscillatorNode[]>([])
  const soundEpoch = useRef(0)
  const innerClock = useRef(false)
  const handled = useRef<string | null>(null)
  const arcadeHeading = useRef<HTMLHeadingElement>(null)
  const appTop = useRef<HTMLDivElement>(null)
  const timer = saved.timer
  const now = useClock(handleCompletion)
  // Independent of the companion's Mute/Hide. No request while Inner Clock is open.
  const aiThought = useDailyThought(now, activeGame !== 'stopwatch')
  const seconds = timer && !timer.completed ? remaining(timer.deadline, now) : 0
  const completed = !!timer && (timer.completed || seconds === 0)
  const parts = timer ? clockParts(seconds) : ['--', '--', '--']
  const theme = themes.find(t => t.id === saved.theme)!
  const progress = timer ? Math.min(100, Math.max(0, (now - timer.start) / (timer.deadline - timer.start) * 100)) : 0
  const privateGame = !!activeGame && privateGames.includes(activeGame) && !soloMode
  // Summed across the unlabelled record and each difficulty.
  const tttTotal = (kind: 'Wins' | 'Draws' | 'Losses') => ['', 'Easy', 'Clever'].reduce((sum, level) => sum + (saved.bests[`ttt${kind}${level}`] ?? 0), 0)
  function cardNote({ id, record, unit }: typeof games[number]) {
    if (playerNotes[id]) return playerNotes[id]
    if (id === 'tictactoe') return `${tttTotal('Wins')}W \u00b7 ${tttTotal('Draws')}D \u00b7 ${tttTotal('Losses')}L`
    const best = saved.bests[record]
    return best === undefined ? 'A fresh personal best awaits' : `PERSONAL BEST \u00b7 ${Math.round(best)} ${unit}`
  }

  useEffect(() => {
    const onVisibility = () => setTabHidden(document.hidden)
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])
  const title = tabTitle(timer ? seconds : null, completed, activeGame === 'stopwatch', (activeGame === 'poker' || online) && yourTurn && tabHidden, games.find(g => g.id === activeGame)?.name)
  useEffect(() => {
    document.title = title
  }, [title])
  useEffect(() => () => { document.title = BASE_TITLE }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = saved.theme
  }, [saved.theme])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved))
    } catch (error) {
      // oxlint-disable-next-line react/set-state-in-effect -- Report failures from external storage synchronization.
      setStorageError(`Changes cannot be saved in this browser: ${error instanceof Error ? error.message : String(error)}. This session still works, but settings and scores may be lost on refresh.`)
    }
  }, [saved])

  function handleCompletion(now: number) {
    if (!timer || timer.completed || now < timer.deadline || handled.current === timer.id) return
    handled.current = timer.id
    setSaved(current => current.timer?.id === timer.id ? { ...current, timer: { ...current.timer, completed: true } } : current)
    if (innerClock.current) return
    setCelebrate(true)
    setNotice('Your countdown is complete. You made it! The arcade stays open.')
    if (saved.sound) {
      const owner = soundEpoch.current
      const chime = async () => {
        try {
          const context = audio.current
          if (!context) throw new Error('Enable sound again on this page to allow audio.')
          await context.resume()
          if (innerClock.current || soundEpoch.current !== owner) return
          if (context.state !== 'running') throw new Error('Your browser blocked audio playback.')
          for (const [index, frequency] of [523.25, 659.25, 783.99].entries()) {
            const oscillator = context.createOscillator()
            oscillators.current.push(oscillator)
            oscillator.onended = () => { oscillators.current = oscillators.current.filter(item => item !== oscillator) }
            const gain = context.createGain()
            oscillator.connect(gain)
            gain.connect(context.destination)
            const start = context.currentTime + index * 0.16
            oscillator.frequency.value = frequency
            gain.gain.setValueAtTime(0, start)
            gain.gain.linearRampToValueAtTime(0.08, start + 0.02)
            gain.gain.exponentialRampToValueAtTime(0.001, start + 0.5)
            oscillator.start(start)
            oscillator.stop(start + 0.55)
          }
        } catch (error) {
          if (innerClock.current || soundEpoch.current !== owner) return
          setNotice(`Countdown complete, but sound could not play. ${error instanceof Error ? error.message : String(error)}`)
        }
      }
      void chime()
    }
  }

  useEffect(() => () => { soundEpoch.current++; if (audio.current) void audio.current.close() }, [])

  const onRecord = useCallback((key: string, value: number, mode: 'max' | 'min' | 'add') => {
    setSaved(current => {
      const previous = current.bests[key]
      const next = mode === 'add' ? (previous ?? 0) + value :
        previous === undefined ? value : mode === 'min' ? Math.min(previous, value) : Math.max(previous, value)
      return { ...current, bests: { ...current.bests, [key]: next } }
    })
  }, [])

  async function toggleSound() {
    activity.record({ kind: 'interface', action: 'sound-toggled' })
    if (saved.sound) {
      setSaved(current => ({ ...current, sound: false }))
      return
    }
    try {
      audio.current ??= new AudioContext()
      await audio.current.resume()
      if (audio.current.state !== 'running') throw new Error('Audio playback was blocked by the browser.')
      setSaved(current => ({ ...current, sound: true }))
      setNotice('Completion sound enabled for this page. Keep the tab open to hear it.')
    } catch (error) {
      setNotice(`Sound could not be enabled: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  function startTimer(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    try {
      const start = Date.now()
      const deadline = nextDeadline(finishTime, start)
      activity.record({ kind: 'interface', action: 'countdown-set' })
      setSaved(current => ({ ...current, timer: { id: crypto.randomUUID(), start, deadline, completed: false } }))
      setCelebrate(false)
      setNotice(`Countdown set for ${targetLabel(deadline, start)}.`)
      setEditTimer(false)
    } catch (error) {
      setNotice(error instanceof Error ? error.message : String(error))
    }
  }

  function clearTimer() {
    if (timer && !completed && !window.confirm('Clear this countdown? Your games and records will stay.')) return
    activity.record({ kind: 'interface', action: 'countdown-cleared' })
    setSaved(current => ({ ...current, timer: null }))
    setCelebrate(false)
    setNotice('Countdown cleared. Set a new finish time whenever you like.')
  }

  function backToArcade() {
    activity.setSuppressed(false)
    activity.record({ kind: 'interface', action: 'game-left' })
    innerClock.current = false
    setActiveGame(null)
    setGameResult(null)
    setSoloMode(false)
    setOnline(false)
    setResumeOnline(false)
    setMoment(null)
    setEditTimer(false)
    window.setTimeout(() => arcadeHeading.current?.focus(), 0)
  }
  function launchGame(game: GameId) {
    activity.setSuppressed(!isSoloGame(game))
    activity.record({ kind: 'interface', action: 'game-opened' })
    innerClock.current = game === 'stopwatch'
    if (innerClock.current) {
      soundEpoch.current++
      for (const oscillator of oscillators.current) oscillator.stop()
      oscillators.current = []
      setCelebrate(false)
      setNotice('')
    }
    setGameResult(null)
    setSoloMode(false)
    setOnline(false)
    setResumeOnline(false)
    setMoment(null)
    setActiveGame(game)
    // Instant, so it also suits reduced motion. Optional call: jsdom has no scrollIntoView.
    appTop.current?.scrollIntoView?.({ block: 'start', behavior: 'instant' })
  }

  return (
    <div ref={appTop} className={`app ${activeGame ? 'has-game' : ''}`}>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="topbar">
        <a className="brand" href="#main" aria-label="Office Sidequests home" onClick={() => activity.record({ kind: 'interface', action: 'navigation' })}><span className="brand-mark"><Logo /></span><span>office<span className="brand-light">sidequests</span><span className="brand-dot">.</span></span></a>
        <nav aria-label="Main navigation" onClick={() => activity.record({ kind: 'interface', action: 'navigation' })}><a href="#main" className={!activeGame ? 'nav-active' : ''}>Your space</a><a href="#arcade">The arcade <span aria-hidden="true">{'\u2197'}</span></a></nav>
        <div className="local-badge"><span /> {activeGame === 'poker' ? 'Poker uses this site\u2019s table server' : online ? 'Online rooms use this site\u2019s server' : 'Local-only storage'}</div>
      </header>

      <main id="main">
        <section className="page-intro" aria-labelledby="page-title">
          <div><p className="eyebrow"><span className="little-star">{'\u2726'}</span> A SMALL ESCAPE FROM THE EVERYDAY</p><h1 id="page-title">Less clock-watching.<br className="mobile-break" /> More <em>sidequesting.</em></h1><p>Your day has a finish line. Enjoy the journey there.</p></div>
          <div className="date-stamp"><span>{new Date(now).toLocaleDateString(undefined, { weekday: 'long' })}</span><strong>{new Date(now).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}</strong><small>Make a little room for play.</small></div>
        </section>

        {(storageError || (activeGame !== 'stopwatch' && notice)) && <div className="notice" role="status" aria-label="Site notice">{storageError || notice}<button aria-label="Dismiss message" onClick={() => { activity.record({ kind: 'interface', action: 'notice-dismissed' }); setStorageError(''); setNotice('') }}>{'\u00d7'}</button></div>}

        <div className="theme-row"><span className="theme-caption">SET THE SCENE</span><div className="theme-switch" role="group" aria-label="Visual theme">{themes.map(t => <button key={t.id} aria-pressed={saved.theme === t.id} onClick={() => { activity.record({ kind: 'interface', action: 'theme-changed' }); setSaved(current => ({ ...current, theme: t.id })) }}><span aria-hidden="true">{t.symbol}</span> {t.label}</button>)}</div><span className="theme-name">{theme.name} <span aria-hidden="true">{'\u2727'}</span></span></div>

        {activeGame && activeGame !== 'stopwatch' && <div className="compact-timer"><span><span className="live-dot" /> {completed ? 'Quest complete' : timer ? 'Until your finish line' : 'No countdown yet'}</span><strong aria-label={timer ? `${parts[0]} hours ${parts[1]} minutes ${parts[2]} seconds remaining` : 'Not set'}>{parts.join(':')}</strong><button className="text-button" onClick={() => { activity.record({ kind: 'interface', action: 'countdown-settings-toggled' }); setEditTimer(v => !v) }}>{editTimer ? 'Hide settings' : 'Edit finish time'} {'\u2197'}</button></div>}

        {activeGame !== 'stopwatch' && (!activeGame || editTimer) && <section className="dashboard-grid" aria-label="Your countdown and daily thought">
          <div className={`timer-card ${completed ? 'is-complete' : ''} ${celebrate ? 'celebrate' : ''}`}>
            <Scene theme={saved.theme} />
            <div className="timer-content">
              <p className="eyebrow"><span className="live-dot" /> {completed ? 'MAIN QUEST COMPLETE' : 'MAIN QUEST \u00b7 THE HOME STRETCH'}</p>
              <h2>{completed ? 'You made it, adventurer.' : timer ? 'Your next chapter awaits.' : 'Give your day a finish line.'}</h2>
              <p className="timer-description">{completed ? 'The countdown is done. Take a breath. Your sidequests are still here.' : timer ? 'A little closer to logging off. A little time for something fun.' : 'Set the time your full day is reached. We\u2019ll take it from here.'}</p>
              <div className="countdown" role="timer" aria-label={timer ? `${parts[0]} hours ${parts[1]} minutes ${parts[2]} seconds remaining` : 'Countdown not set'}>{parts.map((part, i) => <div className="time-part" key={i}>{i > 0 && <span className="time-colon" aria-hidden="true">:</span>}<strong>{part}</strong><span>{['HOURS', 'MINUTES', 'SECONDS'][i]}</span></div>)}</div>
              <div className="progress-caption"><span>{timer ? completed ? 'FINISH LINE REACHED' : 'SESSION PROGRESS' : 'A NEW QUEST IS WAITING'}</span><span>{timer ? `${Math.floor(progress)}%` : '\u2726'}</span></div>
              <div className="progress-track" role="progressbar" aria-label="Progress since setting this countdown, not attendance progress" aria-valuenow={Math.floor(progress)} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${progress}%` }} /></div>
              {timer && <p className="deadline">Finish line <strong>{targetLabel(timer.deadline, now)}</strong></p>}
            </div>
            <div className="timer-controls">
              <form onSubmit={startTimer}><label htmlFor="finish-time">Full-day finish time<input id="finish-time" type="time" required value={finishTime} onChange={event => setFinishTime(event.target.value)} /></label><button className="primary-button" type="submit">{timer ? 'Set new countdown' : 'Start my countdown'} <span aria-hidden="true">{'\u2197'}</span></button></form>
              <div className="timer-options"><button className="text-button" aria-pressed={saved.sound} onClick={() => void toggleSound()}>{saved.sound ? '\u266b Sound on' : '\u266a Sound off'}</button>{timer && <button className="text-button" onClick={clearTimer}>Clear timer</button>}<span>Next occurrence of your chosen time</span></div>
            </div>
          </div>
          <aside className="thought-card"><div className="thought-heading"><span>{'\u2726'}</span><p>A MOMENT OF <br />PERSPECTIVE</p><span className="thought-number">01 / DAY</span></div><div className="quote-mark" aria-hidden="true">{'\u201c'}</div><blockquote>{aiThought ?? dailyThought(now)}</blockquote><div className="thought-bottom"><span className="thought-line" /><p>THOUGHT OF THE DAY<span>{aiThought ? `Written by ${providerLabel}` : 'From the built-in collection'}</span></p><span className="thought-flower" aria-hidden="true">{'\u2733'}</span></div></aside>
        </section>}

        <Companion timer={timer} now={now} result={gameResult} moment={moment} resultOnly={privateGame} activity={activity}
          site={{ game: isSoloGame(activeGame) ? activeGame : null, theme: saved.theme, sound: saved.sound }}
          suppressed={activeGame === 'stopwatch' || (privateGame && gameResult?.game !== activeGame)} />

        <section id="arcade" className="arcade-section" aria-labelledby="arcade-title">
          <div className="section-heading"><div><p className="eyebrow">CHOOSE YOUR NEXT SIDEQUEST</p><h2 id="arcade-title" ref={arcadeHeading} tabIndex={-1}>{activeGame ? games.find(g => g.id === activeGame)?.name : 'A little play goes a long way.'}</h2></div><span className="game-count">{activeGame ? 'One quest at a time. No rush.' : `${games.length} GAMES \u00b7 ZERO PRESSURE`}</span></div>
          {activeGame ? <GamePanel key={activeGame} game={activeGame} finish={{ parts, hasTimer: !!timer, completed }} onTurn={setYourTurn} initialMode={resumeOnline ? 'online' : undefined} bests={saved.bests} onRecord={onRecord} onBack={backToArcade} onResult={setGameResult} onActivity={activity.record} onRestart={() => {
            if (privateGames.includes(activeGame)) activity.setSuppressed(true)
            activity.record({ kind: 'interface', action: 'game-restarted' })
            setGameResult(null)
            setSoloMode(false)
            setOnline(false)
            setMoment(null)
          }} onMode={mode => {
            setSoloMode(mode === 'solo')
            setOnline(mode === 'online')
            if (mode !== 'online') setResumeOnline(false)
            activity.setSuppressed(mode !== 'solo')
          }} onMoment={activeGame === 'tictactoe' || activeGame === 'bollywood' ? next => setMoment({ id: ++momentCount.current, moment: next }) : undefined} /> : <div className="game-grid">{games.map((game, index) => <button key={game.id} className={`game-card card-${game.id}`} onClick={() => launchGame(game.id)} aria-label={`Play ${game.name}`}>
            <div className="card-art"><span className="card-index">{String(index + 1).padStart(2, '0')}</span><GameArt kind={game.id}/><span className="play-orb" aria-hidden="true">{'\u2197'}</span></div>
            <div className="card-info"><span className="card-tag">{game.tag}</span><h3>{game.name}</h3><p>{game.description}</p><div className="card-bottom"><span>{cardNote(game)}</span><strong>Play <span aria-hidden="true">{'\u2192'}</span></strong></div></div>
          </button>)}</div>}
        </section>
        <div className="gentle-note"><span aria-hidden="true">{'\u2727'}</span><p>A little downtime is still your time. Make it a good one.</p><span aria-hidden="true">{'\u2727'}</span></div>
      </main>
      <footer><span className="footer-brand">office sidequests<span>.</span></span><p>Local-first. No accounts. Poker and online rooms send your nickname and moves to this site&rsquo;s server. {companionConfig.provider === 'gemini' ? 'Companion chat uses Google Gemini only after you connect.' : 'Companion chat stays on this device.'}</p><span className="footer-note">A countdown, not an attendance tracker.</span></footer>
    </div>
  )
}

export default App
