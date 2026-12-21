import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, RefObject } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { HowToPlay, Metric, ResultCard, type GameProps } from './shared'
import { hangmanHint, hangmanProgress, normalizeHangmanWord } from './rules'
import { hangmanThemes, surpriseTheme } from './hangman-words'
import { pickHangmanWords } from './solo-ai'
import './duel.css'

type Phase = 'setup' | 'setter-handoff' | 'entry' | 'guesser-handoff' | 'guessing' | 'result' | 'finished'
type Match = { phase: Phase; rounds: number; turn: number; word: string; guesses: string[]; scores: [number, number] }
const keyboardRows = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM']
const themeChoices = [surpriseTheme, ...hangmanThemes]
const roundOptions = Array.from({ length: 10 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)
const parts = ['M110 38a15 15 0 1 1-.1 0', 'M110 68v40', 'm110 77-24 20', 'm110 77 24 20', 'm110 108-21 27', 'm110 108 21 27']
// Solo setup is remembered for the session. Pass and play only carries rounds over a replay.
let soloChoice = { rounds: 3, themeId: hangmanThemes[0].id }
let replayRounds: number | null = null

export function Hangman(props: GameProps) {
  return props.mode === 'solo' ? <HangmanSolo {...props} /> : <HangmanDuo {...props} />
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
        <svg viewBox="0 0 160 170" className="game-hangman-drawing" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" aria-hidden="true">
          <path d="M15 155h125M40 155V15h70v22" opacity=".45" />
          {parts.slice(0, used).map(part => <path className="hangman-part" key={part} d={part} pathLength="1" />)}
        </svg>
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
          {letter}{tried && <span aria-hidden="true">{wrong ? '\u2715' : '\u2713'}</span>}
        </button>
      })}</div>)}</div> :
      nextLabel && <button type="button" className="game-button game-hangman-next" ref={next}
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
    <button type="button" className="game-button game-button-quiet" aria-pressed={revealed}
      onClick={onReveal}>{revealed ? 'Hide' : 'Show'} secret</button>
    {error && <p role="alert" className="game-error">{error}</p>}
  </>
}

function HangmanDuo({ onActive, onComplete, onReplay, onExit }: GameProps) {
  const [match, setMatch] = useState<Match>(() => ({
    phase: 'setup', rounds: replayRounds ?? 3, turn: 0, word: '', guesses: [], scores: [0, 0],
  }))
  const [input, setInput] = useState('')
  const [revealed, setRevealed] = useState(false)
  const [error, setError] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const reported = useRef(false)
  const end = useRef<HTMLDivElement>(null)
  const setter = match.turn % 2
  const guesser = 1 - setter
  const progress = hangmanProgress(match.word, match.guesses)
  const handoff = match.phase === 'setter-handoff' || match.phase === 'guesser-handoff'

  useEffect(() => { onActive(match.phase !== 'setup' && match.phase !== 'finished') }, [match.phase, onActive])
  useEffect(() => () => onActive(false), [onActive])
  useEffect(() => {
    if (match.phase !== 'finished' || reported.current) return
    reported.current = true
    onComplete?.(match.scores[0] === match.scores[1] ? 'draw' : match.scores[0] > match.scores[1] ? 'player-1-win' : 'player-2-win')
  }, [match.phase, match.scores, onComplete])
  useEffect(() => { replayRounds = null }, [])
  useEffect(() => {
    if (match.phase !== 'result') (match.phase === 'finished' ? end : heading).current?.focus({ preventScroll: true })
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

  const inPlay = match.phase === 'guessing' || match.phase === 'result'
  const howTo = <HowToPlay><p>Take turns setting a secret word or phrase for the other player. Six wrong letters end a turn; solving earns one point. Each round gives both players one guessing turn. Type letters or tap them; spaces and hyphens are already shown.</p></HowToPlay>

  return <div className="game-content game-duo">
    {!inPlay && howTo}
    {match.phase === 'setup' ? <>
      <h3 ref={heading} tabIndex={-1}>Set up Hangman</h3>
      <form className="game-duo-form hangman-setup" onSubmit={event => {
        event.preventDefault()
        setMatch(current => ({ ...current, phase: 'setter-handoff' }))
      }}>
        <label>Number of rounds
          <select value={match.rounds} onChange={event => setMatch(current => ({ ...current, rounds: Number(event.target.value) }))}>
            {roundOptions}
          </select>
        </label>
        <p>One round = two words. Each player guesses {match.rounds} {match.rounds === 1 ? 'word' : 'words'}. Ties are allowed.</p>
        <button type="submit" className="game-button">Start Hangman match</button>
      </form>
    </> : <>
      <div className="game-metrics">
        <Metric label="Round" value={`${Math.floor(match.turn / 2) + 1} / ${match.rounds}`} />
        <Metric label="Player 1" value={`${match.scores[0]} ${match.scores[0] === 1 ? 'point' : 'points'}`} />
        <Metric label="Player 2" value={`${match.scores[1]} ${match.scores[1] === 1 ? 'point' : 'points'}`} />
      </div>
      {handoff ? <div className="game-duo-handoff">
        <h3 ref={heading} tabIndex={-1}>Pass to Player {(match.phase === 'setter-handoff' ? setter : guesser) + 1}</h3>
        <p>{match.phase === 'setter-handoff' ? 'The other player must look away while you enter a secret word or phrase.' : 'The secret is hidden. You will guess on the next screen.'}</p>
        <button type="button" className="game-button" onClick={() => setMatch(current =>
          current.phase === 'setter-handoff' ? { ...current, phase: 'entry' } :
            current.phase === 'guesser-handoff' ? { ...current, phase: 'guessing' } : current
        )}>I am Player {(match.phase === 'setter-handoff' ? setter : guesser) + 1} - ready</button>
      </div> : match.phase === 'entry' ? <>
        <h3 ref={heading} tabIndex={-1}>Player {setter + 1}: set a secret for Player {guesser + 1}</h3>
        <form className="game-duo-form" onSubmit={event => {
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
          <button type="submit" className="game-button">Lock secret and pass device</button>
        </form>
      </> : match.phase === 'finished' ? <div ref={end} tabIndex={-1} className="duel-end">
        <ResultCard title={match.scores[0] === match.scores[1] ? "It's a draw!" : `Player ${match.scores[0] > match.scores[1] ? 1 : 2} wins Hangman!`}
          detail={<span role="status">{match.rounds === 1 ? 'The round is complete.' : `All ${match.rounds} rounds are complete.`}</span>}
          stats={[{ label: 'Player 1', value: match.scores[0] }, { label: 'Player 2', value: match.scores[1] }]}
          onReplay={onReplay && (() => { replayRounds = match.rounds; onReplay() })} onExit={onExit} />
      </div> : <HangmanBoard title={`Player ${guesser + 1}: ${match.phase === 'result' ? progress.outcome === 'solved' ? 'word solved!' : 'out of guesses' : 'guess the secret'}`}
        headingRef={heading} {...progress} word={match.word} guesses={match.guesses} guessing={match.phase === 'guessing'} onGuess={guess}
        resultNote={progress.outcome === 'solved' ? `Player ${guesser + 1} earns one point.` : 'No point awarded.'}
        nextLabel={match.turn + 1 === match.rounds * 2 ? 'Show match result' : 'Continue - next word'}
        onNext={() => setMatch(current =>
          current.phase !== 'result' ? current : current.turn + 1 === current.rounds * 2 ? { ...current, word: '', guesses: [], phase: 'finished' } :
            { ...current, turn: current.turn + 1, word: '', guesses: [], phase: 'setter-handoff' }
        )} />}
    </>}
    {(match.phase === 'setup' || handoff || match.phase === 'entry') && <p className="game-hint">Pass and play: look away during the other player's private screen. Secrets and scores are not saved.</p>}
    {inPlay && howTo}
  </div>
}

type SoloPhase = 'setup' | 'guessing' | 'result' | 'finished'
type SoloMatch = {
  phase: SoloPhase; rounds: number; themeId: string; words: string[]; themes: string[]; index: number
  guesses: string[]; penalty: number; results: boolean[]; best: number
}

function HangmanSolo({ bests, onActive, onComplete, onRecord, onReplay, onExit }: GameProps) {
  const [match, setMatch] = useState<SoloMatch>(() => ({ phase: 'setup', ...soloChoice, words: [], themes: [], index: 0, guesses: [], penalty: 0, results: [], best: 0 }))
  const heading = useRef<HTMLHeadingElement>(null)
  const end = useRef<HTMLDivElement>(null)
  const reported = useRef(false)
  const word = match.words[match.index] ?? ''
  const progress = hangmanProgress(word, match.guesses, match.penalty)
  const solved = match.results.filter(Boolean).length
  const canHint = match.phase === 'guessing' && hangmanHint(word, match.guesses, match.penalty, () => 0) !== null

  useEffect(() => { onActive(match.phase === 'guessing' || match.phase === 'result') }, [match.phase, onActive])
  useEffect(() => () => onActive(false), [onActive])
  useEffect(() => {
    if (match.phase !== 'finished' || reported.current) return
    reported.current = true
    onRecord('hangmanSoloBest', solved, 'max')
    onComplete?.('completed')
  }, [match.phase, solved, onComplete, onRecord])
  useEffect(() => {
    if (match.phase !== 'result') (match.phase === 'finished' ? end : heading).current?.focus({ preventScroll: true })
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

  const inPlay = match.phase === 'guessing' || match.phase === 'result'
  const howTo = <HowToPlay><p>The computer picks a secret word or phrase from a theme. Guess it one letter at a time; six wrong letters end a round. Hint reveals one letter once per word and costs a life. Solve as many as you can.</p></HowToPlay>

  return <div className="game-content game-duo">
    {!inPlay && howTo}
    {match.phase === 'setup' ? <>
      <h3 ref={heading} tabIndex={-1}>Set up Hangman</h3>
      <form className="game-duo-form hangman-setup" onSubmit={event => {
        event.preventDefault()
        const theme = themeChoices.find(item => item.id === match.themeId) ?? hangmanThemes[0]
        const picked = pickHangmanWords(theme.words, match.rounds)
        const words = picked.map(item => normalizeHangmanWord(item).word ?? item.toUpperCase())
        const themes = picked.map(item => theme === surpriseTheme ? `Surprise: ${hangmanThemes.find(t => t.words.includes(item))!.label}` : theme.label)
        const best = bests.hangmanSoloBest ?? 0
        soloChoice = { rounds: match.rounds, themeId: match.themeId }
        setMatch(current => current.phase !== 'setup' ? current : { ...current, phase: 'guessing', words, themes, best })
      }}>
        <label>Number of rounds
          <select value={match.rounds} onChange={event => setMatch(current => ({ ...current, rounds: Number(event.target.value) }))}>
            {roundOptions}
          </select>
        </label>
        <label>Theme
          <select value={match.themeId} onChange={event => setMatch(current => ({ ...current, themeId: event.target.value }))}>
            {themeChoices.map(theme => <option key={theme.id} value={theme.id}>{theme.label}</option>)}
          </select>
        </label>
        <p>You guess {match.rounds} {match.rounds === 1 ? 'word' : 'words'}, all different.</p>
        <button type="submit" className="game-button">Start Hangman</button>
      </form>
    </> : <>
      <div className="game-metrics">
        <Metric label="Round" value={`${Math.min(match.index + 1, match.rounds)} / ${match.rounds}`} />
        <Metric label="Solved" value={solved} />
        <Metric label="Best" value={bests.hangmanSoloBest ?? '-'} />
      </div>
      {match.phase === 'finished' ? <div ref={end} tabIndex={-1} className="duel-end">
        <ResultCard title="Hangman finished" detail={<span className="game-solo-summary" role="status">You solved {solved} of {match.rounds}</span>}
          newBest={solved > match.best} onReplay={onReplay} onExit={onExit}>
          <ul className="hangman-recap">{match.words.map((item, i) =>
            <li key={item} className={match.results[i] ? 'is-solved' : 'is-missed'}>
              <span>{item}</span><small><i aria-hidden="true">{match.results[i] ? '\u2713 ' : '\u2715 '}</i>{match.results[i] ? 'solved' : 'missed'}</small>
            </li>)}</ul>
        </ResultCard>
      </div> : <HangmanBoard title={match.phase === 'result' ? progress.outcome === 'solved' ? 'Word solved!' : 'Out of guesses' : 'Guess the secret'}
        headingRef={heading} {...progress} word={word} guesses={match.guesses} penalty={match.penalty} guessing={match.phase === 'guessing'} onGuess={guess}
        resultNote={progress.outcome === 'solved' ? 'Nicely done.' : 'No point this round.'}
        toolbar={<div className="hangman-tools">
          <span className="hangman-theme">{match.themes[match.index]}</span>
          {match.phase === 'guessing' && <button type="button" className="game-button game-button-quiet" disabled={!canHint}
            onClick={hint}>Hint (1 life)</button>}
        </div>}
        nextLabel={match.index + 1 === match.rounds ? 'Show final result' : 'Continue - next word'}
        onNext={() => setMatch(current =>
          current.phase !== 'result' ? current : current.index + 1 === current.rounds ? { ...current, phase: 'finished', guesses: [] } :
            { ...current, index: current.index + 1, guesses: [], penalty: 0, phase: 'guessing' }
        )} />}
    </>}
    {match.phase === 'setup' && <p className="game-hint">Words come from a built-in list. Your score is saved only if it beats your best.</p>}
    {inPlay && howTo}
  </div>
}
