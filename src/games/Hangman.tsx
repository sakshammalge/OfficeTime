import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, RefObject } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { HowToPlay, type GameProps } from './shared'
import { Button, Icon } from '../ui'
import { useKit } from '../themes/kit'
import type { SetupSection } from '../themes/kit'
import { PlayerCard } from './frame/PlayerCard'
import { ResultScreen } from './frame/ResultScreen'
import { SetupScreen } from './frame/SetupScreen'
import { Stage } from './frame/Stage'
import { StatCard } from './frame/StatCard'
import { HandOver, Interlude } from './versus'
import { opponentSection, type Opponent, useFromTop } from './versus-options'
import { hangmanHint, hangmanProgress, normalizeHangmanWord } from './rules'
import { hangmanThemes, surpriseTheme } from './hangman-words'
import { pickHangmanWords } from './solo-ai'
import './duel.css'

type Phase = 'setter-handoff' | 'entry' | 'guesser-handoff' | 'guessing' | 'result' | 'finished'
type Match = { phase: Phase; rounds: number; turn: number; word: string; guesses: string[]; scores: [number, number] }
const keyboardRows = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM']
const themeChoices = [surpriseTheme, ...hangmanThemes]
const roundOptions = Array.from({ length: 10 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))
// Head, body, arms, legs. Head and hands are drawn over the lines so the figure reads as a person.
const parts = ['M106 41a16 16 0 1 1 32 0a16 16 0 1 1-32 0', 'M122 58v44', 'M122 68Q108 76 100 92', 'M122 68Q136 76 144 92', 'M122 101Q112 116 105 134', 'M122 101Q132 116 139 134']
// Setup is remembered for the session.
let lastOpponent: Opponent = 'solo'
let soloChoice = { rounds: 3, themeId: hangmanThemes[0].id }
let duoRounds = 3

export function Hangman(props: GameProps) {
  if (!props.mode && props.onChooseMode) return <HangmanSetup {...props} />
  return props.mode === 'duo' ? <HangmanDuo {...props} /> : <HangmanSolo {...props} />
}

function Gallows({ used }: { used: number }) {
  return <svg viewBox="0 0 180 176" className="game-hangman-drawing" aria-hidden="true">
    <path className="gallows-ground" d="M12 164Q70 156 168 164" />
    <path className="gallows-wood" d="M40 161V14M32 16H128M40 46 70 16" />
    <path className="gallows-rope" d="M122 16v10" />
    {parts.slice(0, used).map((part, i) => <path className={`hangman-part${i ? '' : ' hangman-head'}`} key={part} d={part} pathLength="1" />)}
    {used > 0 && <path className="hangman-face" d={used === 6 ? 'm113 36 5 5m0-5-5 5m13-5 5 5m0-5-5 5M116 50q6-4 12 0' : 'M116 39v2M128 39v2M117 49q5 3 10 0'} />}
  </svg>
}

const soloRules = <HowToPlay><p>The computer picks a secret word or phrase from a theme. Guess it one letter at a time; six wrong letters end a round. Hint reveals one letter once per word and costs a life. Solve as many as you can.</p></HowToPlay>
const duoRules = <HowToPlay><p>Take turns setting a secret word or phrase for the other player. Six wrong letters end a turn; solving earns one point. Each round gives both players one guessing turn. Type letters or tap them; spaces and hyphens are already shown.</p>
  <p>Look away during the other player's private screen. Secrets and scores are not saved.</p></HowToPlay>

function HangmanSetup({ onChooseMode }: GameProps) {
  const [opponent, setOpponent] = useState(lastOpponent)
  const [solo, setSolo] = useState(soloChoice)
  const [rounds, setRounds] = useState(3)
  const count = opponent === 'duo' ? rounds : solo.rounds
  const roundSection: SetupSection = { id: 'rounds', kind: 'count', label: 'Number of rounds', value: String(count), options: roundOptions,
    onChange: value => opponent === 'duo' ? setRounds(Number(value)) : setSolo({ ...solo, rounds: Number(value) }) }
  const sections: SetupSection[] = [opponentSection(opponent, setOpponent, '2 players'),
    ...opponent === 'solo' ? [{ id: 'theme', kind: 'board' as const, label: 'Theme', value: solo.themeId, onChange: (themeId: string) => setSolo({ ...solo, themeId }),
      options: themeChoices.map(theme => ({ value: theme.id, label: theme.label })) }, roundSection]
      : opponent === 'duo' ? [roundSection] : [],
  ]
  const theme = themeChoices.find(item => item.id === solo.themeId) ?? hangmanThemes[0]
  return <>
    <SetupScreen game="hangman" title="Set up Hangman" intro="Find the secret word one letter at a time, before the drawing is done."
      sections={sections}
      summary={opponent === 'solo' ? `You guess ${solo.rounds} ${solo.rounds === 1 ? 'word' : 'words'}, all different. ${theme.label}.`
        : opponent === 'duo' ? `One round is two words. Each player guesses ${rounds} ${rounds === 1 ? 'word' : 'words'}. Ties are allowed.` : undefined}
      preview={<div className="hm-preview" role="img" aria-label="A word with some letters found">
        <Gallows used={4} />
        <span>{[...'OF_IC_'].map((letter, i) => <i key={i} className={letter === '_' ? '' : 'is-open'}>{letter === '_' ? '' : letter}</i>)}</span>
      </div>} previewCaption="Six wrong letters end a turn"
      start={{ label: 'Start game', onClick: () => { lastOpponent = opponent; soloChoice = solo; duoRounds = rounds; onChooseMode!(opponent) } }} />
    {opponent === 'duo' ? duoRules : soloRules}
  </>
}

// Driven by what can be seen of the word, so an online player can use it without knowing the word.
export function HangmanBoard({ title, headingRef, mask, wrong: misses, outcome, word, guesses, penalty = 0, guessing, onGuess, resultNote, nextLabel, onNext, toolbar, pending = [], disabled = false }: {
  title: string
  headingRef: RefObject<HTMLHeadingElement | null>
  mask: readonly string[]
  wrong: readonly string[]
  outcome: string // 'playing', 'solved' or 'lost'
  word: string | null
  guesses: readonly string[]
  penalty?: number
  guessing: boolean
  onGuess: (letter: string) => void
  resultNote: ReactNode
  nextLabel?: string
  onNext?: () => void
  toolbar?: ReactNode
  pending?: readonly string[] // picked, waiting to be answered
  disabled?: boolean
}) {
  const board = useRef<HTMLDivElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  const used = Math.min(6, misses.length + penalty)
  const lost = outcome === 'lost'
  const words = mask.join('').split(' ')
  const longest = Math.max(1, ...words.map(part => part.length))
  useEffect(() => { if (!guessing) next.current?.focus({ preventScroll: true }) }, [guessing])
  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || !/^[a-z]$/i.test(event.key)) return
    event.preventDefault()
    onGuess(event.key.toUpperCase())
  }
  return <div className="game-hangman-board" ref={board} tabIndex={0} role="group"
    aria-label="Hangman guessing area. Type letters or use the letter buttons." onKeyDown={handleKey}>
    <div className="hangman-top">
      <h3 ref={headingRef} tabIndex={-1}>{title}</h3>
      {toolbar}
    </div>
    <div className="game-hangman-display">
      <div className="hangman-gallows">
        <Gallows used={used} />
        <div className="hangman-lives" aria-hidden="true">
          {parts.map((part, i) => <i key={part} className={i < 6 - used ? 'is-life' : ''} />)}
        </div>
      </div>
      <div className="game-hangman-word" aria-label="Secret word progress" style={{ '--longest': longest } as CSSProperties}>
        {words.map((part, i) => {
          const start = words.slice(0, i).reduce((sum, item) => sum + item.length + 1, 0)
          return <span className="game-hangman-word-part" key={i}>
            {[...part].map((letter, j) => {
              const hidden = letter === '_'
              const missed = hidden && lost && word !== null
              return <span className={`game-hangman-letter${!/[A-Z_]/.test(letter) ? ' is-mark' : missed ? ' is-missed' : hidden ? '' : ' is-open'}`}
                key={`${j}${letter}`} aria-label={hidden && !missed ? 'Hidden letter' : undefined}>{missed ? word![start + j] : letter}</span>
            })}
          </span>
        })}
      </div>
    </div>
    <p className="game-status" role="status">{6 - used} wrong {6 - used === 1 ? 'guess' : 'guesses'} left. Wrong letters: {misses.join(', ') || 'none'}.
      {penalty > 0 && guessing && ' Hint used: one life.'}
      {!guessing && <>{word !== null && <> Answer: <strong className="hangman-answer">{[...word].map((letter, i) =>
        <span key={i} className={mask[i] === '_' ? 'is-missed' : ''}>{letter}</span>)}</strong>.</>} {resultNote}</>}
    </p>
    {guessing ? <div className="game-letter-keyboard" aria-label="Guess a letter">{keyboardRows.map(row =>
      <div className="hangman-row" key={row}>{[...row].map(letter => {
        const tried = guesses.includes(letter)
        const wrong = misses.includes(letter)
        return <button type="button" key={letter} disabled={disabled || tried || pending.includes(letter)} aria-label={`Guess ${letter}`}
          className={tried ? wrong ? 'letter-wrong' : 'letter-correct' : ''}
          onClick={() => { board.current?.focus({ preventScroll: true }); onGuess(letter) }}>
          {letter}{tried && <span aria-hidden="true"><Icon name={wrong ? 'close' : 'check'} size={13} /></span>}
        </button>
      })}</div>)}</div> :
      nextLabel && <button type="button" className="ui-button ui-button-primary ui-button-l game-hangman-next" ref={next}
        onKeyDown={event => { if (event.repeat) event.preventDefault() }} onClick={onNext}>{nextLabel}</button>}
  </div>
}
export function SecretWordFields({ value, revealed, error, onChange, onReveal }: {
  value: string
  revealed: boolean
  error: string
  onChange: (value: string) => void
  onReveal: () => void
}) {
  return <>
    <label>Secret word or phrase
      <input type={revealed ? 'text' : 'password'} value={value} autoComplete="off" spellCheck={false}
        autoCapitalize="off" aria-invalid={!!error} aria-describedby="hangman-word-help"
        onChange={event => onChange(event.target.value)} />
    </label>
    <p id="hangman-word-help">Use 2-50 English letters, plus spaces or hyphens. No dictionary check: choose a fair answer your opponent could know.</p>
    <Button size="s" icon={revealed ? 'eye-off' : 'eye'} aria-pressed={revealed} onClick={onReveal}>{revealed ? 'Hide' : 'Show'} secret</Button>
    {error && <p role="alert" className="game-error">{error}</p>}
  </>
}

function HangmanDuo({ onActive, onComplete, onReplay, onExit, onChooseMode }: GameProps) {
  const { Token } = useKit()
  const [match, setMatch] = useState<Match>(() => ({
    phase: 'setter-handoff', rounds: duoRounds, turn: 0, word: '', guesses: [], scores: [0, 0],
  }))
  const [input, setInput] = useState('')
  const [revealed, setRevealed] = useState(false)
  const [error, setError] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const reported = useRef(false)
  const setter = match.turn % 2
  const guesser = 1 - setter
  const progress = hangmanProgress(match.word, match.guesses)
  const handoff = match.phase === 'setter-handoff' || match.phase === 'guesser-handoff'

  useFromTop(match.phase === 'finished')
  useEffect(() => { onActive(match.phase !== 'finished') }, [match.phase, onActive])
  useEffect(() => () => onActive(false), [onActive])
  useEffect(() => {
    if (match.phase !== 'finished' || reported.current) return
    reported.current = true
    onComplete?.(match.scores[0] === match.scores[1] ? 'draw' : match.scores[0] > match.scores[1] ? 'player-1-win' : 'player-2-win')
  }, [match.phase, match.scores, onComplete])
  useEffect(() => {
    if (match.phase !== 'result') heading.current?.focus({ preventScroll: true })
  }, [match.phase])

  function guess(letter: string) {
    setMatch(current => {
      if (current.phase !== 'guessing' || current.guesses.includes(letter)) return current
      const guesses = [...current.guesses, letter]
      const next = hangmanProgress(current.word, guesses)
      const scores: [number, number] = [...current.scores]
      if (next.outcome === 'solved') scores[1 - current.turn % 2]++
      return { ...current, guesses, scores, phase: next.outcome === 'playing' ? 'guessing' : 'result' }
    })
  }

  const points = (player: number) => `${match.scores[player]} ${match.scores[player] === 1 ? 'point' : 'points'}`
  const round = `Round ${Math.min(Math.floor(match.turn / 2) + 1, match.rounds)} of ${match.rounds}`

  if (handoff) {
    const player = (match.phase === 'setter-handoff' ? setter : guesser) as 0 | 1
    return <>
      <HandOver game="hangman" player={player} headingRef={heading} className="game-duo-handoff"
        text={match.phase === 'setter-handoff' ? 'The other player must look away while you enter a secret word or phrase.' : 'The secret is hidden. You will guess on the next screen.'}
        onReady={() => setMatch(current =>
          current.phase === 'setter-handoff' ? { ...current, phase: 'entry' } :
            current.phase === 'guesser-handoff' ? { ...current, phase: 'guessing' } : current)}>
        <p className="vs-scores"><span>{round}</span><span>Player 1: {points(0)}</span><span>Player 2: {points(1)}</span></p>
      </HandOver>
      {duoRules}
    </>
  }

  if (match.phase === 'entry') return <>
    <Interlude game="hangman" className="hm-entry">
      <h3 ref={heading} tabIndex={-1}>Player {setter + 1}: set a secret for Player {guesser + 1}</h3>
      <form className="hm-secret" onSubmit={event => {
        event.preventDefault()
        const result = normalizeHangmanWord(input)
        if (result.error !== undefined) { setError(result.error); return }
        setInput('')
        setRevealed(false)
        setError('')
        setMatch(current => current.phase !== 'entry' ? current : { ...current, word: result.word, guesses: [], phase: 'guesser-handoff' })
      }}>
        <SecretWordFields value={input} revealed={revealed} error={error}
          onChange={value => { setInput(value); setError('') }} onReveal={() => setRevealed(value => !value)} />
        <Button type="submit" variant="primary" size="l" full>Lock secret and pass device</Button>
      </form>
    </Interlude>
    {duoRules}
  </>

  if (match.phase === 'finished') {
    const title = match.scores[0] === match.scores[1] ? "It's a draw!" : `Player ${match.scores[0] > match.scores[1] ? 1 : 2} wins Hangman!`
    const done = match.rounds === 1 ? 'The round is complete.' : `All ${match.rounds} rounds are complete.`
    return <>
      <ResultScreen game="hangman" outcome={match.scores[0] === match.scores[1] ? 'draw' : 'done'} status={done} title={title} detail={done}
        stats={[{ label: 'Player 1', value: match.scores[0] }, { label: 'Player 2', value: match.scores[1] }]}
        primary={{ label: 'Play again', icon: 'restart', onClick: () => onReplay?.() }}
        actions={[
          ...onChooseMode ? [{ label: 'Change setup', icon: 'settings' as const, onClick: () => onChooseMode(null) }] : [],
          ...onExit ? [{ label: 'Back to arcade', icon: 'grid' as const, onClick: onExit }] : [],
        ]} />
      {duoRules}
    </>
  }

  const card = (player: 0 | 1) => <PlayerCard name={`Player ${player + 1}`} token={<Token player={player} />} active={guesser === player}
    detail={guesser === player ? 'Guessing' : 'Set the word'}>
    <div className="player-card-wins hm-points">{points(player)}</div>
  </PlayerCard>
  return <Stage game="hangman" className="game-content game-duo hm-game" ratio={1.15}
    left={card(0)} right={card(1)}
    board={<HangmanBoard title={`Player ${guesser + 1}: ${match.phase === 'result' ? progress.outcome === 'solved' ? 'word solved!' : 'out of guesses' : 'guess the secret'}`}
      headingRef={heading} {...progress} word={match.word} guesses={match.guesses} guessing={match.phase === 'guessing'} onGuess={guess}
      resultNote={progress.outcome === 'solved' ? `Player ${guesser + 1} earns one point.` : 'No point awarded.'}
      nextLabel={match.turn + 1 === match.rounds * 2 ? 'Show match result' : 'Continue - next word'}
      onNext={() => setMatch(current =>
        current.phase !== 'result' ? current : current.turn + 1 === current.rounds * 2 ? { ...current, word: '', guesses: [], phase: 'finished' } :
          { ...current, turn: current.turn + 1, word: '', guesses: [], phase: 'setter-handoff' }
      )} />}
    footer={<><StatCard label="Round" value={`${Math.floor(match.turn / 2) + 1} / ${match.rounds}`} />{duoRules}</>} />
}

type SoloPhase = 'guessing' | 'result' | 'finished'
type SoloMatch = {
  phase: SoloPhase; rounds: number; themeId: string; words: string[]; themes: string[]; index: number
  guesses: string[]; penalty: number; results: boolean[]; best: number
}

function deal(best: number): SoloMatch {
  const { rounds, themeId } = soloChoice
  const theme = themeChoices.find(item => item.id === themeId) ?? hangmanThemes[0]
  const picked = pickHangmanWords(theme.words, rounds)
  const words = picked.map(item => normalizeHangmanWord(item).word ?? item.toUpperCase())
  const themes = picked.map(item => theme === surpriseTheme ? `Surprise: ${hangmanThemes.find(t => t.words.includes(item))!.label}` : theme.label)
  return { phase: 'guessing', rounds, themeId, words, themes, index: 0, guesses: [], penalty: 0, results: [], best }
}

function HangmanSolo({ bests, onActive, onComplete, onRecord, onReplay, onExit, onChooseMode }: GameProps) {
  const [match, setMatch] = useState<SoloMatch>(() => deal(bests.hangmanSoloBest ?? 0))
  const heading = useRef<HTMLHeadingElement>(null)
  const reported = useRef(false)
  const word = match.words[match.index] ?? ''
  const progress = hangmanProgress(word, match.guesses, match.penalty)
  const solved = match.results.filter(Boolean).length
  const canHint = match.phase === 'guessing' && hangmanHint(word, match.guesses, match.penalty, () => 0) !== null

  useFromTop(match.phase === 'finished')
  useEffect(() => { onActive(match.phase === 'guessing' || match.phase === 'result') }, [match.phase, onActive])
  useEffect(() => () => onActive(false), [onActive])
  useEffect(() => {
    if (match.phase !== 'finished' || reported.current) return
    reported.current = true
    onRecord('hangmanSoloBest', solved, 'max')
    onComplete?.('completed')
  }, [match.phase, solved, onComplete, onRecord])
  useEffect(() => {
    if (match.phase !== 'result') heading.current?.focus({ preventScroll: true })
  }, [match.phase, match.index])

  function settle(current: SoloMatch, guesses: string[], penalty: number): SoloMatch {
    const { outcome } = hangmanProgress(current.words[current.index], guesses, penalty)
    if (outcome === 'playing') return { ...current, guesses, penalty }
    return { ...current, guesses, penalty, phase: 'result', results: [...current.results, outcome === 'solved'] }
  }
  function guess(letter: string) {
    setMatch(current => current.phase !== 'guessing' || current.guesses.includes(letter) ? current :
      settle(current, [...current.guesses, letter], current.penalty))
  }
  function hint() {
    const letter = hangmanHint(word, match.guesses, match.penalty)
    if (!letter) return
    heading.current?.focus({ preventScroll: true })
    setMatch(current => current.phase !== 'guessing' || current.penalty || current.guesses.includes(letter) ? current :
      settle(current, [...current.guesses, letter], 1))
  }

  if (match.phase === 'finished') return <>
    <ResultScreen game="hangman" outcome="done" status={`You solved ${solved} of ${match.rounds}`} title="Hangman finished" detail={`You solved ${solved} of ${match.rounds}`}
      stats={[{ label: 'Solved', value: solved }, { label: 'Best', value: Math.max(solved, match.best) }]} newBest={solved > match.best}
      primary={{ label: 'Play again', icon: 'restart', onClick: () => onReplay?.() }}
      actions={[
        ...onChooseMode ? [{ label: 'Change setup', icon: 'settings' as const, onClick: () => onChooseMode(null) }] : [],
        ...onExit ? [{ label: 'Back to arcade', icon: 'grid' as const, onClick: onExit }] : [],
      ]}>
      <Recap words={match.words} results={match.results} />
    </ResultScreen>
    {soloRules}
  </>

  return <Stage game="hangman" className="game-content game-duo hm-game hm-solo" ratio={1.15}
    left={<>
      <StatCard label="Round" value={`${Math.min(match.index + 1, match.rounds)} / ${match.rounds}`} />
      <StatCard label="Solved" value={solved} />
    </>}
    right={<>
      <StatCard label="Best" value={bests.hangmanSoloBest ?? 'None yet'} detail="words solved in one game" />
      {match.results.length > 0 && <Recap words={match.words.slice(0, match.results.length)} results={match.results} />}
    </>}
    board={<HangmanBoard title={match.phase === 'result' ? progress.outcome === 'solved' ? 'Word solved!' : 'Out of guesses' : 'Guess the secret'}
      headingRef={heading} {...progress} word={word} guesses={match.guesses} penalty={match.penalty} guessing={match.phase === 'guessing'} onGuess={guess}
      resultNote={progress.outcome === 'solved' ? 'Nicely done.' : 'No point this round.'}
      toolbar={<div className="hangman-tools">
        <span className="hangman-theme">{match.themes[match.index]}</span>
        {match.phase === 'guessing' && <Button size="s" disabled={!canHint} onClick={hint}>Hint (1 life)</Button>}
      </div>}
      nextLabel={match.index + 1 === match.rounds ? 'Show final result' : 'Continue - next word'}
      onNext={() => setMatch(current =>
        current.phase !== 'result' ? current : current.index + 1 === current.rounds ? { ...current, phase: 'finished', guesses: [] } :
          { ...current, index: current.index + 1, guesses: [], penalty: 0, phase: 'guessing' }
      )} />}
    footer={<>{onChooseMode && match.index === 0 && !match.guesses.length && <Button size="s" icon="settings" onClick={() => onChooseMode(null)}>Change setup</Button>}{soloRules}</>} />
}

function Recap({ words, results }: { words: string[]; results: boolean[] }) {
  return <ul className="hangman-recap">{words.map((item, i) =>
    <li key={item} className={results[i] ? 'is-solved' : 'is-missed'}>
      <span>{item}</span><small><Icon name={results[i] ? 'check' : 'close'} size={14} />{results[i] ? 'solved' : 'missed'}</small>
    </li>)}</ul>
}
