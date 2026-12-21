import { useEffect, useRef, useState } from 'react'
import type { GameProps } from './shared'
import { WhodunitSolo } from './WhodunitSolo'
import { shuffled } from './rules'
import { whodunitCategories, type WhodunitCategory } from './whodunit-catalog'

type Player = 0 | 1
type Phase = 'handoff-select' | 'select' | 'handoff-turn' | 'turn' | 'won'

function photoDescription(candidate: WhodunitCategory['candidates'][number]) {
  return `${candidate.inCharacter ? 'In-character photo; played by' : 'Actor photo:'} ${candidate.subject.replace(/ \([^)]*\)$/, '')}`
}

export function Bollywood(props: GameProps) {
  return props.mode === 'solo' ? <WhodunitSolo {...props} /> : <WhodunitDuo {...props} />
}
function WhodunitDuo(props: GameProps) {
  const [category, setCategory] = useState<WhodunitCategory | null>(null)
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => { if (!category) title.current?.focus() }, [category])
  if (category) return <WhodunitRound {...props} category={category} />
  return <div className="game-content">
    <h3 ref={title} tabIndex={-1}>Choose a Whodunit category</h3>
    <p className="game-rules">Choose one category for both players. Each game has 40 candidates, shuffled once for the round. Secret selections and turns stay on this device. A wrong final guess immediately gives the other player the win.</p>
    <div className="game-category-grid" aria-label="Whodunit categories">
      {whodunitCategories.map(option => <button key={option.id} type="button" className="game-category" onClick={() => setCategory(option)}>
        <strong>{option.label}</strong><span>{option.description}</span><small>40 candidates · 2 players</small>
      </button>)}
    </div>
    <p className="game-hint">Sitcom cards use in-character photographs from TVmaze. Superhero and Harry Potter cards currently use actor portraits, not movie stills. Hover a card or select a candidate for the performer and film/show. Missing photos are explicitly marked with initials.</p>
  </div>
}

function WhodunitRound({ onActive, onComplete, category }: GameProps & { category: WhodunitCategory }) {
  const [deck] = useState(() => shuffled(category.candidates))
  const [phase, setPhase] = useState<Phase>('handoff-select')
  const [player, setPlayer] = useState<Player>(0)
  const [secrets, setSecrets] = useState<[string | null, string | null]>([null, null])
  const [selection, setSelection] = useState<string | null>(null)
  const [eliminated, setEliminated] = useState<[string[], string[]]>([[], []])
  const [guessing, setGuessing] = useState(false)
  const [guess, setGuess] = useState<string | null>(null)
  const [wrongGuess, setWrongGuess] = useState(false)
  const [unavailablePhotos, setUnavailablePhotos] = useState<string[]>([])
  const heading = useRef<HTMLHeadingElement>(null)
  const workspace = useRef<HTMLDivElement>(null)
  const reported = useRef(false)
  const opponent: Player = player === 0 ? 1 : 0
  const winner = wrongGuess ? opponent : player
  const isHandoff = phase === 'handoff-select' || phase === 'handoff-turn'
  const photoCredits = category.candidates.filter(candidate => candidate.photo)
  const selectionDetail = category.candidates.find(candidate => candidate.name === (guessing ? guess : selection))

  useEffect(() => () => onActive(false), [onActive])
  useEffect(() => {
    heading.current?.focus({ preventScroll: !!workspace.current })
    workspace.current?.scrollIntoView({ block: 'start', behavior: 'instant' })
  }, [phase, player])

  function lockSelection() {
    if (!selection) return
    setSecrets(current => player === 0 ? [selection, current[1]] : [current[0], selection])
    setSelection(null)
    if (player === 0) {
      setPlayer(1)
      setPhase('handoff-select')
    } else {
      setPlayer(0)
      setPhase('handoff-turn')
    }
  }

  function passTurn() {
    setPlayer(opponent)
    setGuessing(false)
    setGuess(null)
    setPhase('handoff-turn')
  }

  function confirmGuess() {
    if (!guess || reported.current) return
    reported.current = true
    setWrongGuess(guess !== secrets[opponent])
    setPhase('won')
    onActive(false)
    onComplete?.((guess === secrets[opponent] ? player : opponent) === 0 ? 'player-1-win' : 'player-2-win')
  }

  function toggleStar(star: string) {
    if (phase === 'select') {
      setSelection(star)
    } else if (guessing) {
      setGuess(star)
    } else {
      setEliminated(current => {
        const next: [string[], string[]] = [[...current[0]], [...current[1]]]
        next[player] = next[player].includes(star) ? next[player].filter(name => name !== star) : [...next[player], star]
        return next
      })
    }
  }

  return <div className="game-content">
    <p className="game-rules"><strong>{category.label} · 40 candidates.</strong> Two players, one device. Each secretly picks a candidate. Take turns asking one yes/no question aloud and answering truthfully. Tap cards to rule them out, then pass the device. Or make a final guess: correct wins, incorrect immediately gives the other player the win. Both players may choose the same candidate.</p>
    <p className="game-hint">{category.id === 'sitcoms' ? 'Photos show the sitcom characters, supplied by TVmaze. ' : category.fictional ? 'Photos currently show actor portraits, not movie stills. ' : 'Ask about public career facts you both know. '}{category.fictional && 'Hover a card or select a candidate to see the performer and film/show. '}Photo credits are below the board. This is friendly pass-and-play, not an online or tamper-proof private game. Restart returns to category selection.</p>

    {isHandoff ? <div className="game-bollywood-handoff">
      <span className="game-bollywood-ticket" aria-hidden="true">TAKE {phase === 'handoff-select' ? '01' : '02'}</span>
      <h3 ref={heading} tabIndex={-1}>Pass to Player {player + 1}</h3>
      <p>{phase === 'handoff-select' ? 'Choose your secret candidate on the next screen. The other player must look away.' : 'Your private elimination board is next. The other player should look away while you use it.'}</p>
      <button type="button" className="game-button" onClick={() => {
        onActive(true)
        setPhase(phase === 'handoff-select' ? 'select' : 'turn')
      }}>I am Player {player + 1} - ready</button>
    </div> : phase === 'won' ? <div className="game-bollywood-handoff">
      <span className="game-bollywood-ticket">THAT'S A WRAP</span>
      <h3 ref={heading} tabIndex={-1}>Player {winner + 1} wins!</h3>
      <p>{wrongGuess ? <>Player {player + 1} guessed <strong>{guess}</strong> incorrectly. A wrong final guess gives Player {opponent + 1} an immediate win.</> :
        <>You guessed Player {opponent + 1}'s star: <strong>{secrets[opponent]}</strong>.</>}</p>
      <div className="game-bollywood-reveal">
        <p>Player 1 chose <strong>{secrets[0]}</strong></p>
        <p>Player 2 chose <strong>{secrets[1]}</strong></p>
      </div>
      <p>Use Restart above for a fresh round.</p>
    </div> : <div className="game-bollywood-workspace" ref={workspace}>
      <div className="game-bollywood-turn">
        <div><p className="game-eyebrow">{phase === 'select' ? 'PRIVATE CASTING' : 'YOUR DETECTIVE BOARD'}</p>
          <h3 ref={heading} tabIndex={-1}>Player {player + 1}: {phase === 'select' ? 'choose your secret star' : guessing ? 'make your final guess' : `guess Player ${opponent + 1}'s star`}</h3></div>
        {phase === 'turn' && <span>{deck.length - eliminated[player].length} candidates left</span>}
      </div>
      <p className="game-status" role="status">{phase === 'select' ?
        selection ? `${selection} selected. Remember your star, then lock it in.` : 'Only you should see this screen. Pick one star to keep secret.' :
        guessing ? guess ? `Guess ${guess}? A wrong final guess gives Player ${opponent + 1} the win. Confirm below or cancel.` : `Select a remaining star. A wrong final guess gives Player ${opponent + 1} the win.` :
          'Ask one yes/no question aloud. Tap cards to eliminate or restore them; then end your turn.'}
        {selectionDetail?.context && <span className="game-candidate-detail"> {selectionDetail.context} · {photoDescription(selectionDetail)}.</span>}</p>
      <div className="game-bollywood-actions">
        {phase === 'select' ? <button type="button" className="game-button" disabled={!selection} onClick={lockSelection}>Lock in my secret star</button> :
          guessing ? <>
            <button type="button" className="game-button" disabled={!guess} onClick={confirmGuess}>Confirm final guess</button>
            <button type="button" className="game-button game-button-quiet" onClick={() => { setGuessing(false); setGuess(null) }}>Cancel guess</button>
          </> : <>
            <button type="button" className="game-button" onClick={passTurn}>End turn - pass device</button>
            <button type="button" className="game-button game-button-quiet" onClick={() => setGuessing(true)}>Make a final guess</button>
            <button type="button" className="game-button game-button-quiet" disabled={eliminated[player].length === 0} onClick={() => {
              setEliminated(current => player === 0 ? [[], current[1]] : [current[0], []])
            }}>Restore all cards</button>
          </>}
      </div>
      <div className="game-bollywood-grid" aria-label={phase === 'select' ? 'Choose a secret star' : `${category.label} candidate board`}>
        {deck.map((candidate, i) => {
          const star = candidate.name
          const photo = candidate.photo
          const removed = phase === 'turn' && eliminated[player].includes(star)
          const selected = phase === 'select' ? selection === star : guessing ? guess === star : removed
          return <button key={star} type="button"
            className={`game-star ${removed ? 'game-star-eliminated' : ''} ${selected && !removed ? 'game-star-selected' : ''}`}
            title={candidate.context ? `${star} - ${candidate.context}. ${photoDescription(candidate)}` : star}
            aria-label={`${phase === 'select' ? 'Select' : guessing ? 'Guess' : removed ? 'Restore' : 'Eliminate'} ${star}`}
            aria-pressed={selected} disabled={guessing && removed} onClick={() => toggleStar(star)}>
            <span className={`game-star-avatar game-star-color-${i % 4}`} aria-hidden="true">
              {!photo || unavailablePhotos.includes(star) ? star.split(' ').map(part => part[0]).join('') :
                <img className={candidate.inCharacter ? 'game-character-photo' : undefined} src={`${import.meta.env.BASE_URL}${photo.src}`} alt="" loading="lazy" decoding="async"
                  onError={() => setUnavailablePhotos(current => current.includes(star) ? current : [...current, star])} />}
            </span>
            <strong>{star.replace(/ \([^)]*\)/g, '')}</strong>
            {(!photo || unavailablePhotos.includes(star)) && <span className="game-star-caption">Photo unavailable - showing initials</span>}
          </button>
        })}
      </div>
    </div>}
    {!isHandoff && photoCredits.length > 0 && <details className="game-photo-credits">
      <summary>Photo credits and licenses</summary>
      <p>
        {photoCredits.some(candidate => candidate.inCharacter) && <>Character photographs supplied by <a href="https://www.tvmaze.com" target="_blank" rel="noopener noreferrer">TVmaze</a> under its <a href="https://www.tvmaze.com/api#images" target="_blank" rel="noopener noreferrer">image API terms</a>. TVmaze API data is <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>; underlying image rights remain with their respective owners. </>}
        {photoCredits.some(candidate => !candidate.inCharacter) && <>Portraits from Wikimedia Commons are cropped for display and retain their linked licenses. {category.fictional && 'These are performer portraits, not character stills. '}</>}
        Images are resized for card display. No endorsement by the people, studios, or photographers is implied.
      </p>
      <ul>{photoCredits.map(candidate => {
        const photo = candidate.photo!
        return <li key={candidate.name}>
        <a href={photo.source} target="_blank" rel="noopener noreferrer">{photo.name}</a>
        {' - '}{photo.author}{' - '}
        <a href={photo.licenseUrl} target="_blank" rel="noopener noreferrer">{photo.license}</a>
      </li>})}</ul>
    </details>}
    <p className="game-hint">Secret selections and boards stay in this round only. Refreshing or restarting clears both players' progress.</p>
  </div>
}
