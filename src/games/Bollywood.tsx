import { useEffect, useRef, useState } from 'react'
import { HowToPlay, ResultCard, type GameProps } from './shared'
import { WhodunitSolo } from './WhodunitSolo'
import { shuffled } from './rules'
import { photoDescription, usePhotoFallback, type WhodunitCategory } from './whodunit-catalog'
import { CategoryPicker, PhotoCredits, RevealCard, StarCard } from './whodunit-cards'

type Player = 0 | 1
type Phase = 'handoff-select' | 'select' | 'handoff-turn' | 'turn' | 'won'

export function Bollywood(props: GameProps) {
  return props.mode === 'solo' ? <WhodunitSolo {...props} /> : <WhodunitDuo {...props} />
}
function WhodunitDuo(props: GameProps) {
  const [category, setCategory] = useState<WhodunitCategory | null>(null)
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => { if (!category) title.current?.focus() }, [category])
  if (category) return <WhodunitRound {...props} category={category} />
  return <CategoryPicker titleRef={title} detail="40 candidates · 2 players" onChoose={setCategory}
    rules={<p>Choose one category for both players. Secret picks and turns stay on this device. A wrong final guess gives the other player the win.</p>} />
}

function WhodunitRound({ onActive, onComplete, onReplay, onExit, category }: GameProps & { category: WhodunitCategory }) {
  const [deck] = useState(() => shuffled(category.candidates))
  const [phase, setPhase] = useState<Phase>('handoff-select')
  const [player, setPlayer] = useState<Player>(0)
  const [secrets, setSecrets] = useState<[string | null, string | null]>([null, null])
  const [selection, setSelection] = useState<string | null>(null)
  const [eliminated, setEliminated] = useState<[string[], string[]]>([[], []])
  const [lastToggle, setLastToggle] = useState<string | null>(null)
  const [guessing, setGuessing] = useState(false)
  const [guess, setGuess] = useState<string | null>(null)
  const [wrongGuess, setWrongGuess] = useState(false)
  const photos = usePhotoFallback()
  const heading = useRef<HTMLHeadingElement>(null)
  const finale = useRef<HTMLDivElement>(null)
  const workspace = useRef<HTMLDivElement>(null)
  const reported = useRef(false)
  const opponent: Player = player === 0 ? 1 : 0
  const winner = wrongGuess ? opponent : player
  const isHandoff = phase === 'handoff-select' || phase === 'handoff-turn'
  const selectionDetail = category.candidates.find(candidate => candidate.name === (guessing ? guess : selection))

  useEffect(() => () => onActive(false), [onActive])
  useEffect(() => {
    if (finale.current) { finale.current.focus(); return }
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
    setLastToggle(null)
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

  function toggle(star: string) {
    setEliminated(current => {
      const next: [string[], string[]] = [[...current[0]], [...current[1]]]
      next[player] = next[player].includes(star) ? next[player].filter(name => name !== star) : [...next[player], star]
      return next
    })
  }

  function pick(star: string) {
    if (phase === 'select') setSelection(star)
    else if (guessing) setGuess(star)
    else {
      toggle(star)
      setLastToggle(star)
    }
  }

  const find = (name: string | null) => category.candidates.find(candidate => candidate.name === name)!

  return <div className="game-content wd-wide">
    {isHandoff ? <div className="game-bollywood-handoff">
      <span className="game-bollywood-ticket" aria-hidden="true">TAKE {phase === 'handoff-select' ? '01' : '02'}</span>
      <span className="wd-player" aria-hidden="true">P{player + 1}</span>
      <h3 ref={heading} tabIndex={-1}>Pass to Player {player + 1}</h3>
      <p>{phase === 'handoff-select' ? 'Pick your secret star on the next screen. The other player looks away.' : 'Your private board is next. The other player looks away.'}</p>
      <button type="button" className="game-button" onClick={() => {
        onActive(true)
        setPhase(phase === 'handoff-select' ? 'select' : 'turn')
      }}>I am Player {player + 1} - ready</button>
    </div> : phase === 'won' ? <div ref={finale} tabIndex={-1} className="wd-finale">
      <ResultCard title={`Player ${winner + 1} wins!`} onReplay={onReplay} onExit={onExit}
        detail={wrongGuess ? <>Player {player + 1} guessed <strong>{guess}</strong> incorrectly. A wrong final guess gives Player {opponent + 1} an immediate win.</> :
          <>You guessed Player {opponent + 1}'s star: <strong>{secrets[opponent]}</strong>.</>}>
        <div className="game-bollywood-reveal wd-reveals">
          <RevealCard candidate={find(secrets[0])} photos={photos} label={<p>Player 1 chose <strong>{secrets[0]}</strong></p>} />
          <RevealCard candidate={find(secrets[1])} photos={photos} label={<p>Player 2 chose <strong>{secrets[1]}</strong></p>} />
        </div>
      </ResultCard>
    </div> : <div className="game-bollywood-workspace" ref={workspace}>
      <div className="game-bollywood-turn">
        <div><p className="game-eyebrow">{phase === 'select' ? 'PRIVATE CASTING' : 'YOUR DETECTIVE BOARD'}</p>
          <h3 ref={heading} tabIndex={-1}>Player {player + 1}: {phase === 'select' ? 'choose your secret star' : guessing ? 'make your final guess' : `guess Player ${opponent + 1}'s star`}</h3></div>
        {phase === 'turn' && <span className="wd-count">{deck.length - eliminated[player].length} candidates left</span>}
      </div>
      <p className="game-status" role="status">{phase === 'select' ?
        selection ? `${selection} selected. Remember your star, then lock it in.` : 'Only you should see this screen. Pick one star to keep secret.' :
        guessing ? guess ? `Guess ${guess}? A wrong final guess gives Player ${opponent + 1} the win. Confirm below or cancel.` : `Select a remaining star. A wrong final guess gives Player ${opponent + 1} the win.` :
          'Ask one yes/no question aloud. Tap cards to rule them out or restore them, then end your turn.'}
        {selectionDetail?.context && <span className="game-candidate-detail"> {selectionDetail.context} · {photoDescription(selectionDetail)}.</span>}</p>
      <div className={`game-bollywood-actions ${phase === 'turn' || selection ? 'wd-bar' : ''}`}>
        {phase === 'select' ? <button type="button" className="game-button" disabled={!selection} onClick={lockSelection}>Lock in my secret star</button> :
          guessing ? <>
            <button type="button" className="game-button" disabled={!guess} onClick={confirmGuess}>Confirm final guess</button>
            <button type="button" className="game-button game-button-quiet" onClick={() => { setGuessing(false); setGuess(null) }}>Cancel guess</button>
          </> : <>
            <button type="button" className="game-button" onClick={passTurn}>End turn - pass device</button>
            <button type="button" className="game-button game-button-quiet" onClick={() => setGuessing(true)}>Make a final guess</button>
            <button type="button" className="game-button game-button-quiet" disabled={!lastToggle} onClick={() => {
              if (lastToggle) toggle(lastToggle)
              setLastToggle(null)
            }}>Undo last</button>
            <button type="button" className="game-button game-button-quiet" disabled={eliminated[player].length === 0} onClick={() => {
              setEliminated(current => player === 0 ? [[], current[1]] : [current[0], []])
              setLastToggle(null)
            }}>Restore all cards</button>
          </>}
      </div>
      <div className="game-bollywood-grid" aria-label={phase === 'select' ? 'Choose a secret star' : `${category.label} candidate board`}>
        {deck.map((candidate, i) => {
          const star = candidate.name
          const removed = phase === 'turn' && eliminated[player].includes(star)
          const selected = phase === 'select' ? selection === star : guessing ? guess === star : removed
          return <StarCard key={star} candidate={candidate} color={i % 4} photos={photos}
            state={removed ? 'out' : selected ? 'selected' : ''}
            label={`${phase === 'select' ? 'Select' : guessing ? 'Guess' : removed ? 'Restore' : 'Eliminate'} ${star}`}
            pressed={selected} disabled={guessing && removed} onClick={() => pick(star)} />
        })}
      </div>
    </div>}
    {!isHandoff && <PhotoCredits category={category} />}
    <HowToPlay>
      <p><strong>{category.label} · 40 candidates.</strong> Each player secretly picks a candidate. Take turns asking one yes/no question aloud and answering truthfully. Tap cards to rule them out, then pass the device. A correct final guess wins; a wrong one gives the other player the win. Both players may pick the same candidate.</p>
      <p>{category.id === 'sitcoms' ? 'Photos show the sitcom characters, supplied by TVmaze. ' : category.fictional ? 'Photos show actor portraits, not movie stills. ' : 'Ask about public career facts you both know. '}This is friendly pass-and-play, not a tamper-proof private game. Restarting or refreshing clears both boards.</p>
    </HowToPlay>
  </div>
}
