import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { GamePanel, type GameId, type LeaveGuard } from './games/GamePanel'
import { companionConfig, providerLabel } from '../companion.config'
import { Companion, type CompanionHandle } from './companion/Companion'
import { clearTableParam, tableParam } from './games/poker/display'
import { normalizeCode } from './games/poker/protocol'
import { readSession } from './games/poker/session'
import { ARCADE_ID, clearRoomParams, lastRoom, readSession as readRoomSeat, roomLink, roomRequested } from './games/online/session'
import { ROOM_GAMES } from './games/online/protocol'
import { lookupCode } from './games/online/lookup'
import { CATALOG, FEATURED, STARTERS, matches, summary, type ArcadeFilter } from './games/catalog'
import { GAME_IDS } from './games/ids'
import { createActivityFeed, isSoloGame } from './companion/activity'
import type { GameResult, PlayMoment } from './companion/dialogue'
import { BASE_TITLE, clockParts, dailyThought, tabTitle, loadState, nextDeadline, remaining, withRecent, STORAGE_KEY, targetLabel, type Theme } from './lib/state'
import { useDailyThought } from './lib/useDailyThought'
import { currentRoute, navigate, onRoute, useRoute } from './lib/route'
import { getKit, loadKit, ThemeContext } from './themes/kit'
import { TopBar } from './shell/TopBar'
import { TabBar } from './shell/TabBar'
import { Notice } from './shell/Notice'
import { CompanionSlotProvider } from './shell/CompanionSlot'
import { SiteBarsContext } from './shell/gameBar'
import { FinishForm } from './pages/FinishForm'
import './shell/shell.css'

// The companion is hidden and told nothing while these are open (poker is always private: other people's seats are not mine to share).
const privateGames: readonly GameId[] = ['bollywood', 'hangman', 'battleship', 'fourrow', 'dots', 'poker']

// A shared link, or a seat saved by a refresh, opens its game directly. An explicit link beats a saved seat.
function requestedGame(): { game: GameId; online: boolean } | null {
  if (tableParam() !== null || (!roomLink() && !lastRoom() && readSession() !== null)) return { game: 'poker', online: false }
  const room = roomRequested()
  return room ? { game: ARCADE_ID[room], online: true } : null
}
function initialGame(): { game: GameId; online: boolean } | null {
  const route = currentRoute()
  return requestedGame() ?? (route.page === 'play' ? { game: route.game, online: false } : null)
}
function heldSeat(id: GameId) {
  if (id === 'poker') return readSession() !== null
  return ROOM_GAMES.some(game => ARCADE_ID[game] === id && readRoomSeat(game) !== null)
}
const timeOfDay = (at: number) => new Date(at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })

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
  const [requested] = useState(initialGame)
  const [activeGame, setActiveGame] = useState<GameId | null>(requested?.game ?? null)
  const [online, setOnline] = useState(requested?.online ?? false)
  // Only a game opened by a link, a saved seat or "Start a room" skips the opponent choice.
  const [resumeOnline, setResumeOnline] = useState(requested?.online ?? false)
  const [gameResult, setGameResult] = useState<GameResult | null>(null)
  const [soloMode, setSoloMode] = useState(false)
  const [yourTurn, setYourTurn] = useState(false)
  const [tabHidden, setTabHidden] = useState(() => document.hidden)
  const [moment, setMoment] = useState<{ id: number; moment: PlayMoment } | null>(null)
  const [filter, setFilter] = useState<ArcadeFilter>('all')
  const [joinError, setJoinError] = useState('')
  const [joining, setJoining] = useState(false)
  const joinAttempt = useRef(0)
  const momentCount = useRef(0)
  const [activity] = useState(() => {
    const feed = createActivityFeed()
    if (requested) feed.setSuppressed(!isSoloGame(requested.game))
    feed.record({ kind: 'interface', action: 'site-opened' })
    return feed
  })
  const [editTimer, setEditTimer] = useState(false)
  const [celebrate, setCelebrate] = useState(false)
  const audio = useRef<AudioContext | null>(null)
  const oscillators = useRef<OscillatorNode[]>([])
  const soundEpoch = useRef(0)
  const innerClock = useRef(requested?.game === 'stopwatch')
  const handled = useRef<string | null>(null)
  const openGameRef = useRef<GameId | null>(requested?.game ?? null)
  const leaveGuard = useRef<LeaveGuard>(null)
  const companion = useRef<CompanionHandle>(null)
  const main = useRef<HTMLElement>(null)
  const appTop = useRef<HTMLDivElement>(null)
  const route = useRoute()
  const page = route.page === 'play' ? 'arcade' : route.page
  const timer = saved.timer
  const now = useClock(handleCompletion)
  // Independent of the companion's Mute/Hide. No request while Inner Clock is open.
  const aiThought = useDailyThought(now, activeGame !== 'stopwatch')
  const seconds = timer && !timer.completed ? remaining(timer.deadline, now) : 0
  const completed = !!timer && (timer.completed || seconds === 0)
  const parts = timer ? clockParts(seconds) : ['--', '--', '--']
  const finish = { parts, hasTimer: !!timer, completed }
  const progress = timer ? Math.min(100, Math.max(0, (now - timer.start) / (timer.deadline - timer.start) * 100)) : 0
  const privateGame = !!activeGame && privateGames.includes(activeGame) && !soloMode
  const suppressed = activeGame === 'stopwatch' || (privateGame && gameResult?.game !== activeGame)
  const kit = getKit(saved.theme)!

  useEffect(() => {
    const onVisibility = () => setTabHidden(document.hidden)
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])
  const title = tabTitle(timer ? seconds : null, completed, activeGame === 'stopwatch', (activeGame === 'poker' || online) && yourTurn && tabHidden, activeGame ? CATALOG[activeGame].name : undefined)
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

  async function chooseTheme(theme: Theme) {
    activity.record({ kind: 'interface', action: 'theme-changed' })
    try {
      // Already loaded themes switch at once; a new one switches when its art has arrived.
      if (!getKit(theme)) await loadKit(theme)
    } catch {
      setNotice('That theme could not be loaded. Check your connection and try again.')
      return
    }
    setSaved(current => ({ ...current, theme }))
  }

  function resetGame() {
    setGameResult(null)
    setSoloMode(false)
    setOnline(false)
    setResumeOnline(false)
    setMoment(null)
    setEditTimer(false)
    setJoinError('')
    setJoining(false)
    joinAttempt.current++
  }
  function closeGame() {
    activity.setSuppressed(false)
    activity.record({ kind: 'interface', action: 'game-left' })
    innerClock.current = false
    openGameRef.current = null
    clearRoomParams()
    clearTableParam()
    setActiveGame(null)
    resetGame()
  }
  function openGame(game: GameId, asOnline = false) {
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
    resetGame()
    setOnline(asOnline)
    setResumeOnline(asOnline)
    openGameRef.current = game
    setActiveGame(game)
    setSaved(current => ({ ...current, recent: withRecent(current.recent, game) }))
    navigate({ page: 'play', game })
    // Instant, so it also suits reduced motion. Optional call: jsdom has no scrollIntoView.
    appTop.current?.scrollIntoView?.({ block: 'start', behavior: 'instant' })
  }
  function backToArcade() {
    closeGame()
    navigate({ page: 'arcade' })
  }

  // Back and Forward move between pages too, and leaving a run that way asks the same question as the button.
  const followRoute = useEffectEvent(() => {
    const next = currentRoute()
    const wanted = next.page === 'play' ? next.game : null
    if (wanted === openGameRef.current) {
      if (!wanted) { setJoinError(''); setJoining(false); joinAttempt.current++ }
      return
    }
    if (openGameRef.current && leaveGuard.current && !leaveGuard.current.mayLeave()) {
      navigate({ page: 'play', game: openGameRef.current })
      return
    }
    if (wanted) openGame(wanted)
    else closeGame()
  })
  useEffect(() => {
    const stop = onRoute(followRoute)
    if (openGameRef.current) navigate({ page: 'play', game: openGameRef.current }, { replace: true })
    return stop
  }, [])
  // A new page starts at the top with its heading focused. Games place focus themselves.
  const shown = activeGame ?? page
  const previous = useRef(shown)
  useEffect(() => {
    if (previous.current === shown) return
    previous.current = shown
    if (activeGame) return
    const focus = window.setTimeout(() => {
      appTop.current?.scrollIntoView?.({ block: 'start', behavior: 'instant' })
      const heading = main.current?.querySelector('h1')
      if (!heading) return
      heading.tabIndex = -1
      heading.focus({ preventScroll: true })
    }, 0)
    return () => window.clearTimeout(focus)
  }, [shown, activeGame])

  async function joinByCode(raw: string) {
    const code = normalizeCode(raw)
    if (!code) { setJoinError('Enter the 6-character room code.'); return }
    const attempt = ++joinAttempt.current
    setJoinError('')
    setJoining(true)
    const found = await lookupCode(code)
    if (joinAttempt.current !== attempt) return
    setJoining(false)
    if ('error' in found) { setJoinError(found.error); return }
    // The same address a shared link has, so the join screen opens with the code filled in.
    window.history.pushState(window.history.state, '', `${window.location.pathname}${found.query}${window.location.hash}`)
    openGame(found.game, found.game !== 'poker')
  }

  const onNavigate = () => activity.record({ kind: 'interface', action: 'navigation' })
  const openChat = suppressed ? undefined : () => companion.current?.openChat()
  const siteBars = <>
    <TopBar page="together" theme={saved.theme} onTheme={theme => void chooseTheme(theme)} onNavigate={onNavigate} finish={finish} />
    <TabBar page="together" onNavigate={onNavigate} onChat={openChat} />
  </>
  const info = (id: GameId) => summary(id, saved.bests, heldSeat(id) ? 'Your seat is waiting' : undefined)
  const recent = saved.recent ?? []

  function content() {
    if (activeGame) return <SiteBarsContext value={siteBars}>
      <GamePanel key={activeGame} game={activeGame} finish={finish} guard={leaveGuard} onTurn={setYourTurn} initialMode={resumeOnline ? 'online' : undefined} bests={saved.bests} onRecord={onRecord} onBack={backToArcade} onResult={setGameResult} onActivity={activity.record} onRestart={() => {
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
      }} onMoment={activeGame === 'tictactoe' || activeGame === 'bollywood' ? next => setMoment({ id: ++momentCount.current, moment: next }) : undefined} />
    </SiteBarsContext>
    if (page === 'arcade') return <kit.Arcade total={GAME_IDS.length} filter={filter} onFilter={setFilter} onPlay={openGame} featured={info(FEATURED)}
      games={GAME_IDS.filter(id => matches(CATALOG[id], filter) && !(filter === 'all' && id === FEATURED)).map(info)} />
    if (page === 'together') return <kit.Together onJoin={code => void joinByCode(code)} error={joinError} busy={joining}
      games={GAME_IDS.filter(id => CATALOG[id].online).map(info)} onHost={id => openGame(id, id !== 'poker')} />
    return <kit.Home now={now} timer={timer} parts={parts} progress={progress} completed={completed} celebrate={celebrate}
      finishLabel={timer ? timeOfDay(timer.deadline) : ''} startLabel={timer ? timeOfDay(timer.start) : ''}
      editing={editTimer || !timer} onEdit={() => { activity.record({ kind: 'interface', action: 'countdown-settings-toggled' }); setEditTimer(value => !value) }}
      finishForm={<FinishForm value={finishTime} onChange={setFinishTime} onSubmit={startTimer} hasTimer={!!timer} sound={saved.sound} onSound={() => void toggleSound()} onClear={clearTimer} />}
      thought={aiThought ?? dailyThought(now)} thoughtSource={aiThought ? `Written by ${providerLabel}` : 'From the built-in collection'}
      resume={(recent.length ? recent : STARTERS).map(info)} resumeTitle={recent.length ? 'Pick up where you left off' : 'Good places to start'}
      onPlay={openGame} onJoin={code => void joinByCode(code)} onHost={() => { onNavigate(); navigate({ page: 'together' }) }} joinError={joinError} joining={joining} />
  }

  return <ThemeContext value={saved.theme}>
    <CompanionSlotProvider>
      <div ref={appTop} className={activeGame ? 'app has-game' : `app page-${page}`}>
        <button type="button" className="skip-link" onClick={() => main.current?.focus()}>Skip to content</button>
        {!activeGame && <TopBar page={page} theme={saved.theme} onTheme={theme => void chooseTheme(theme)} onNavigate={onNavigate} finish={page === 'home' ? undefined : finish} />}
        <main id="main" ref={main} tabIndex={-1}>{content()}</main>
        {(storageError || (activeGame !== 'stopwatch' && notice)) && <Notice text={storageError || notice}
          onDismiss={() => { activity.record({ kind: 'interface', action: 'notice-dismissed' }); setStorageError(''); setNotice('') }} />}
        <Companion handle={companion} timer={timer} now={now} result={gameResult} moment={moment} resultOnly={privateGame} activity={activity}
          site={{ game: isSoloGame(activeGame) ? activeGame : null, theme: saved.theme, sound: saved.sound }} suppressed={suppressed} />
        {!activeGame && <footer className="site-footer">
          <p>No accounts. Poker and online rooms share your nickname and moves with this site. {companionConfig.provider === 'gemini' ? 'Companion chat is answered by Google Gemini, which connects by itself, so keep work and private details out of it.' : 'Companion chat stays on this device.'} A countdown, not an attendance tracker.</p>
        </footer>}
        {!activeGame && <TabBar page={page} onNavigate={onNavigate} onChat={openChat} />}
      </div>
    </CompanionSlotProvider>
  </ThemeContext>
}

export default App
