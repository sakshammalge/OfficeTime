import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, RefObject } from 'react'
import type { ReactNode } from 'react'
import { Metric, type GameProps } from './shared'
import { hangmanProgress, normalizeHangmanWord } from './rules'
import { hangmanThemes } from './hangman-words'
import { pickHangmanWords } from './solo-ai'

type Phase = 'setup' | 'setter-handoff' | 'entry' | 'guesser-handoff' | 'guessing' | 'result' | 'finished'
type Match = { phase: Phase; rounds: number; turn: number; word: string; guesses: string[]; scores: [number, number] }
const alphabet = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']

export function Hangman(props: GameProps) {
  return props.mode === 'solo' ? <HangmanSolo {...props} /> : <HangmanDuo {...props} />
}

function HangmanBoard({ title, headingRef, word, guesses, guessing, onGuess, resultNote, footer }: {
  title: string
  headingRef: RefObject<HTMLHeadingElement | null>
  word: string
  guesses: readonly string[]
  guessing: boolean
  onGuess: (letter: string) => void
  resultNote: ReactNode
  footer: ReactNode
}) {
  const progress = hangmanProgress(word, guesses)
  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || !/^[a-z]$/i.test(event.key)) return
    event.preventDefault()
    onGuess(event.key.toUpperCase())
  }
  return <div className="game-hangman-board" tabIndex={0} role="group"
    aria-label="Hangman guessing area. Type letters or use the letter buttons." onKeyDown={handleKey}>
    <h3 ref={headingRef} tabIndex={-1}>{title}</h3>
    <div className="game-hangman-display">
      <svg viewBox="0 0 160 170" className="game-hangman-drawing" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" aria-hidden="true">
        <path d="M15 155h125M40 155V15h70v22" opacity=".45" />
        {progress.wrong.length >= 1 && <circle cx="110" cy="53" r="15" />}
        {progress.wrong.length >= 2 && <path d="M110 68v40" />}
        {progress.wrong.length >= 3 && <path d="m110 77-24 20" />}
        {progress.wrong.length >= 4 && <path d="m110 77 24 20" />}
        {progress.wrong.length >= 5 && <path d="m110 108-21 27" />}
        {progress.wrong.length >= 6 && <path d="m110 108 21 27" />}
      </svg>
      <div className="game-hangman-word" aria-label="Secret word progress">
        {progress.mask.join('').split(' ').map((part, i) => <span className="game-hangman-word-part" key={i}>
          {[...part].map((letter, j) => <span className="game-hangman-letter" key={j} aria-label={letter === '_' ? 'Hidden letter' : undefined}>{letter}</span>)}
        </span>)}
      </div>
    </div>
    <p className="game-status" role="status">{6 - progress.wrong.length} wrong guesses left. Wrong letters: {progress.wrong.join(', ') || 'none'}.
      {!guessing && <> Answer: <strong>{word}</strong>. {resultNote}</>}
    </p>
    {guessing ? <>
      <div className="game-letter-keyboard" aria-label="Guess a letter">{alphabet.map(letter =>
        <button type="button" key={letter} disabled={guesses.includes(letter)} onClick={() => onGuess(letter)}
          aria-label={`Guess ${letter}`} className={guesses.includes(letter) ? progress.wrong.includes(letter) ? 'letter-wrong' : 'letter-correct' : ''}>
          {letter}{guesses.includes(letter) && <span aria-hidden="true">{progress.wrong.includes(letter) ? ' -' : ' +'}</span>}
        </button>)}</div>
      <p className="game-hint">Focus this area to type A-Z, or tap the letters. Spaces and hyphens are already shown.</p>
    </> : footer}
  </div>
}
function HangmanDuo({ onActive, onComplete }: GameProps) {
  const [match, setMatch] = useState<Match>({
    phase: 'setup', rounds: 3, turn: 0, word: '', guesses: [], scores: [0, 0],
  })
  const [input, setInput] = useState('')
  const [revealed, setRevealed] = useState(false)
  const [error, setError] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const reported = useRef(false)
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
  useEffect(() => { heading.current?.focus({ preventScroll: true }) }, [match.phase])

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

  return <div className="game-content game-duo">
    <p className="game-rules">Take turns setting a secret word or phrase for the other player. Six wrong letters end a turn; solving earns one point. Each round gives both players one guessing turn.</p>
    {match.phase === 'setup' ? <>
      <h3 ref={heading} tabIndex={-1}>Set up Hangman</h3>
      <form className="game-duo-form" onSubmit={event => {
        event.preventDefault()
        setMatch(current => ({ ...current, phase: 'setter-handoff' }))
      }}>
        <label>Number of rounds
          <select value={match.rounds} onChange={event => setMatch(current => ({ ...current, rounds: Number(event.target.value) }))}>
            {Array.from({ length: 10 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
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
          <label>Secret word or phrase
            <input type={revealed ? 'text' : 'password'} value={input} autoComplete="off" spellCheck={false}
              autoCapitalize="off" aria-invalid={!!error} aria-describedby="hangman-word-help"
              onChange={event => { setInput(event.target.value); setError('') }} />
          </label>
          <p id="hangman-word-help">Use 2-50 English letters, plus spaces or hyphens. No dictionary check: choose a fair answer your opponent could know.</p>
          <button type="button" className="game-button game-button-quiet" aria-pressed={revealed}
            onClick={() => setRevealed(value => !value)}>{revealed ? 'Hide' : 'Show'} secret</button>
          {error && <p role="alert" className="game-error">{error}</p>}
          <button type="submit" className="game-button">Lock secret and pass device</button>
        </form>
      </> : match.phase === 'finished' ? <div className="game-duo-handoff">
        <h3 ref={heading} tabIndex={-1}>{match.scores[0] === match.scores[1] ? "It's a draw!" : `Player ${match.scores[0] > match.scores[1] ? 1 : 2} wins Hangman!`}</h3>
        <p>{match.rounds === 1 ? 'The round is complete.' : `All ${match.rounds} rounds are complete.`} Use Restart above to set up a new match.</p>
      </div> : <HangmanBoard title={`Player ${guesser + 1}: ${match.phase === 'result' ? progress.outcome === 'solved' ? 'word solved!' : 'out of guesses' : 'guess the secret'}`}
        headingRef={heading} word={match.word} guesses={match.guesses} guessing={match.phase === 'guessing'} onGuess={guess}
        resultNote={progress.outcome === 'solved' ? `Player ${guesser + 1} earns one point.` : 'No point awarded.'}
        footer={<button type="button" className="game-button" onClick={() => setMatch(current =>
          current.phase !== 'result' ? current : current.turn + 1 === current.rounds * 2 ? { ...current, word: '', guesses: [], phase: 'finished' } :
            { ...current, turn: current.turn + 1, word: '', guesses: [], phase: 'setter-handoff' }
        )}>{match.turn + 1 === match.rounds * 2 ? 'Show match result' : 'Continue - next word'}</button>} />}
    </>}
    <p className="game-hint">Friendly pass-and-play: look away during the other player's private screen. Secrets and scores are not saved. Restart clears the whole match.</p>
  </div>
}

type SoloPhase = 'setup' | 'guessing' | 'result' | 'finished'
type SoloMatch = { phase: SoloPhase; rounds: number; themeId: string; words: string[]; index: number; guesses: string[]; solved: number }

function HangmanSolo({ onActive, onComplete, onRecord }: GameProps) {
  const [match, setMatch] = useState<SoloMatch>({ phase: 'setup', rounds: 3, themeId: hangmanThemes[0].id, words: [], index: 0, guesses: [], solved: 0 })
  const heading = useRef<HTMLHeadingElement>(null)
  const reported = useRef(false)
  const word = match.words[match.index] ?? ''
  const progress = hangmanProgress(word, match.guesses)

  useEffect(() => { onActive(match.phase === 'guessing' || match.phase === 'result') }, [match.phase, onActive])
  useEffect(() => () => onActive(false), [onActive])
  useEffect(() => {
    if (match.phase !== 'finished' || reported.current) return
    reported.current = true
    onRecord('hangmanSoloBest', match.solved, 'max')
    onComplete?.('completed')
  }, [match.phase, match.solved, onComplete, onRecord])
  useEffect(() => { heading.current?.focus({ preventScroll: true }) }, [match.phase, match.index])

  function guess(letter: string) {
    setMatch(current => {
      if (current.phase !== 'guessing' || current.guesses.includes(letter)) return current
      const guesses = [...current.guesses, letter]
      const next = hangmanProgress(current.words[current.index], guesses)
      return {
        ...current, guesses, solved: current.solved + (next.outcome === 'solved' ? 1 : 0),
        phase: next.outcome === 'playing' ? 'guessing' : 'result',
      }
    })
  }

  return <div className="game-content game-duo">
    <p className="game-rules">The computer picks a secret word or phrase from a theme. Guess it one letter at a time; six wrong letters end a round. Solve as many as you can.</p>
    {match.phase === 'setup' ? <>
      <h3 ref={heading} tabIndex={-1}>Set up Hangman</h3>
      <form className="game-duo-form" onSubmit={event => {
        event.preventDefault()
        const theme = hangmanThemes.find(item => item.id === match.themeId) ?? hangmanThemes[0]
        const words = pickHangmanWords(theme.words, match.rounds).map(item => normalizeHangmanWord(item).word ?? item.toUpperCase())
        setMatch(current => current.phase !== 'setup' ? current : { ...current, phase: 'guessing', words, index: 0, guesses: [], solved: 0 })
      }}>
        <label>Number of rounds
          <select value={match.rounds} onChange={event => setMatch(current => ({ ...current, rounds: Number(event.target.value) }))}>
            {Array.from({ length: 10 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
          </select>
        </label>
        <label>Theme
          <select value={match.themeId} onChange={event => setMatch(current => ({ ...current, themeId: event.target.value }))}>
            {hangmanThemes.map(theme => <option key={theme.id} value={theme.id}>{theme.label}</option>)}
          </select>
        </label>
        <p>You guess {match.rounds} {match.rounds === 1 ? 'word' : 'words'}, all different.</p>
        <button type="submit" className="game-button">Start Hangman</button>
      </form>
    </> : <>
      <div className="game-metrics">
        <Metric label="Round" value={`${Math.min(match.index + 1, match.rounds)} / ${match.rounds}`} />
        <Metric label="Solved" value={match.solved} />
      </div>
      {match.phase === 'finished' ? <div className="game-duo-handoff">
        <h3 ref={heading} tabIndex={-1}>Hangman finished</h3>
        <p className="game-solo-summary" role="status">You solved {match.solved} of {match.rounds}</p>
        <p>Use Restart above to play again.</p>
      </div> : <HangmanBoard title={match.phase === 'result' ? progress.outcome === 'solved' ? 'Word solved!' : 'Out of guesses' : 'Guess the secret'}
        headingRef={heading} word={word} guesses={match.guesses} guessing={match.phase === 'guessing'} onGuess={guess}
        resultNote={progress.outcome === 'solved' ? 'Nicely done.' : 'No point this round.'}
        footer={<button type="button" className="game-button" onClick={() => setMatch(current =>
          current.phase !== 'result' ? current : current.index + 1 === current.rounds ? { ...current, phase: 'finished', guesses: [] } :
            { ...current, index: current.index + 1, guesses: [], phase: 'guessing' }
        )}>{match.index + 1 === match.rounds ? 'Show final result' : 'Continue - next word'}</button>} />}
    </>}
    <p className="game-hint">Words come from a built-in list. Your score is saved only if it beats your best.</p>
  </div>
}
