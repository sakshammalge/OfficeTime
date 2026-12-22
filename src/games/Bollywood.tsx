import { useEffect, useRef, useState } from 'react'
import { HowToPlay, type GameProps } from './shared'
import { WhodunitSolo } from './WhodunitSolo'
import { shuffled } from './rules'
import { photoDescription, usePhotoFallback, whodunitCategories, type WhodunitCategory } from './whodunit-catalog'
import { PhotoCredits, Portrait, RevealCard, StarCard } from './whodunit-cards'
import { chooseCategory, chosenCategory } from './whodunit-chosen'
import { Button } from '../ui'
import { useKit } from '../themes/kit'
import { PlayerCard } from './frame/PlayerCard'
import { ResultScreen } from './frame/ResultScreen'
import { SetupScreen } from './frame/SetupScreen'
import { Stage } from './frame/Stage'
import { StatCard } from './frame/StatCard'
import { HandOver } from './versus'
import { opponentSection, type Opponent, useFromTop } from './versus-options'

type Player = 0 | 1
type Phase = 'handoff-select' | 'select' | 'handoff-turn' | 'turn' | 'won'

let lastOpponent: Opponent = 'solo'

export function Bollywood(props: GameProps) {
  if (!props.mode && props.onChooseMode) return <WhodunitSetup {...props} />
  return props.mode === 'duo' ? <WhodunitRound {...props} category={chosenCategory()} /> : <WhodunitSolo {...props} category={chosenCategory()} />
}

const photoNote = <p>Sitcom cards use in-character photos from TVmaze. Superhero and Harry Potter cards use actor portraits, not movie stills. Hover a card for the performer and film or show. Missing photos show initials.</p>

function WhodunitSetup({ onChooseMode }: GameProps) {
  const [opponent, setOpponent] = useState(lastOpponent)
  const [category, setCategory] = useState(chosenCategory)
  const photos = usePhotoFallback()
  return <>
    <SetupScreen game="bollywood" title="Set up Whodunit" intro="Ask yes or no questions, rule suspects out and name the secret one."
      sections={[opponentSection(opponent, setOpponent),
        { id: 'category', kind: 'board', label: 'Suspects', value: category.id, onChange: id => setCategory(whodunitCategories.find(item => item.id === id)!),
          options: whodunitCategories.map(option => ({ value: option.id, label: option.label, note: option.description })) },
      ]}
      summary={opponent === 'solo' ? 'The computer picks one of 40 candidates. A wrong final guess loses.'
        : opponent === 'duo' ? 'Each player secretly picks one of 40 candidates. Secret picks and turns stay on this device.' : undefined}
      preview={<div className="wd-preview" aria-hidden="true">{category.candidates.slice(0, 12).map((candidate, i) =>
        <span key={candidate.name}><Portrait candidate={candidate} color={i % 4} photos={photos} /></span>)}</div>}
      previewCaption={`40 candidates: ${category.label}`}
      start={{ label: 'Start game', onClick: () => { lastOpponent = opponent; chooseCategory(category.id); onChooseMode!(opponent) } }}>
      <PhotoCredits category={category} />
    </SetupScreen>
    <HowToPlay>
      <p>Choose one category for both players. Ask yes/no questions, rule candidates out, then make a final guess.</p>
      {photoNote}
    </HowToPlay>
  </>
}

function WhodunitRound({ onActive, onComplete, onReplay, onExit, onChooseMode, category }: GameProps & { category: WhodunitCategory }) {
  const { Token } = useKit()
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
  const workspace = useRef<HTMLDivElement>(null)
  const reported = useRef(false)
  const opponent: Player = player === 0 ? 1 : 0
  const winner = wrongGuess ? opponent : player
  const isHandoff = phase === 'handoff-select' || phase === 'handoff-turn'
  const selectionDetail = category.candidates.find(candidate => candidate.name === (guessing ? guess : selection))

  useFromTop(phase === 'won')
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

  const rules = <HowToPlay>
    <p><strong>{category.label} · 40 candidates.</strong> Each player secretly picks a candidate. Take turns asking one yes/no question aloud and answering truthfully. Tap cards to rule them out, then pass the device. A correct final guess wins; a wrong one gives the other player the win. Both players may pick the same candidate.</p>
    <p>{category.id === 'sitcoms' ? 'Photos show the sitcom characters, supplied by TVmaze. ' : category.fictional ? 'Photos show actor portraits, not movie stills. ' : 'Ask about public career facts you both know. '}This is friendly pass-and-play, not a tamper-proof private game. Restarting or refreshing clears both boards.</p>
  </HowToPlay>

  if (isHandoff) return <>
    <HandOver game="bollywood" player={player} headingRef={heading} className="game-bollywood-handoff"
      text={phase === 'handoff-select' ? 'Pick your secret star on the next screen. The other player looks away.' : 'Your private board is next. The other player looks away.'}
      onReady={() => {
        onActive(true)
        setPhase(phase === 'handoff-select' ? 'select' : 'turn')
      }} />
    {rules}
  </>

  if (phase === 'won') return <>
    <ResultScreen game="bollywood" outcome="done" title={`Player ${winner + 1} wins!`}
      status={`Player ${winner + 1} wins!`}
      detail={wrongGuess ? `Player ${player + 1} guessed ${guess} incorrectly. A wrong final guess gives Player ${opponent + 1} an immediate win.`
        : `You guessed Player ${opponent + 1}'s star: ${secrets[opponent]}.`}
      stats={[]}
      board={<div className="game-bollywood-reveal wd-reveals">
        <RevealCard candidate={find(secrets[0])} photos={photos} label={<p>Player 1 chose <strong>{secrets[0]}</strong></p>} />
        <RevealCard candidate={find(secrets[1])} photos={photos} label={<p>Player 2 chose <strong>{secrets[1]}</strong></p>} />
      </div>}
      primary={{ label: 'Play again', icon: 'restart', onClick: () => onReplay?.() }}
      actions={[
        ...onChooseMode ? [{ label: 'Change setup', icon: 'settings' as const, onClick: () => onChooseMode(null) }] : [],
        ...onExit ? [{ label: 'Back to arcade', icon: 'grid' as const, onClick: onExit }] : [],
      ]}>
      <PhotoCredits category={category} />
    </ResultScreen>
    {rules}
  </>

  return <>
    <Stage game="bollywood" className="game-content wd-stage vs-two game-bollywood-workspace"
      status={<div className="vs-turn" ref={workspace}>
        <h3 ref={heading} tabIndex={-1}>Player {player + 1}: {phase === 'select' ? 'choose your secret star' : guessing ? 'make your final guess' : `guess Player ${opponent + 1}'s star`}</h3>
        <p className="game-status" role="status">{phase === 'select' ?
          selection ? `${selection} selected. Remember your star, then lock it in.` : 'Only you should see this screen. Pick one star to keep secret.' :
          guessing ? guess ? `Guess ${guess}? A wrong final guess gives Player ${opponent + 1} the win. Confirm below or cancel.` : `Select a remaining star. A wrong final guess gives Player ${opponent + 1} the win.` :
            'Ask one yes/no question aloud. Tap cards to rule them out or restore them, then end your turn.'}
          {selectionDetail?.context && <span className="game-candidate-detail"> {selectionDetail.context} · {photoDescription(selectionDetail)}.</span>}</p>
      </div>}
      left={<div className="wd-side">
        <PlayerCard name={`Player ${player + 1}`} token={<Token player={player} />} active detail={phase === 'select' ? 'Choosing a secret' : 'Your board'} />
        {phase === 'turn' && <StatCard label="On your wall" value={<span className="wd-count">{deck.length - eliminated[player].length} candidates left</span>} />}
        <div className={`game-bollywood-actions ${phase === 'turn' || selection ? 'wd-bar' : ''}`}>
          {phase === 'select' ? <Button variant="primary" disabled={!selection} onClick={lockSelection}>Lock in my secret star</Button> :
            guessing ? <>
              <Button variant="primary" disabled={!guess} onClick={confirmGuess}>Confirm final guess</Button>
              <Button onClick={() => { setGuessing(false); setGuess(null) }}>Cancel guess</Button>
            </> : <>
              <Button variant="primary" onClick={passTurn}>End turn - pass device</Button>
              <Button onClick={() => setGuessing(true)}>Make a final guess</Button>
              <Button icon="undo" disabled={!lastToggle} onClick={() => {
                if (lastToggle) toggle(lastToggle)
                setLastToggle(null)
              }}>Undo last</Button>
              <Button icon="restart" disabled={eliminated[player].length === 0} onClick={() => {
                setEliminated(current => player === 0 ? [[], current[1]] : [current[0], []])
                setLastToggle(null)
              }}>Restore all cards</Button>
            </>}
        </div>
      </div>}
      board={<div className="game-bollywood-grid wd-wall" aria-label={phase === 'select' ? 'Choose a secret star' : `${category.label} candidate board`}>
        {deck.map((candidate, i) => {
          const star = candidate.name
          const removed = phase === 'turn' && eliminated[player].includes(star)
          const selected = phase === 'select' ? selection === star : guessing ? guess === star : removed
          return <StarCard key={star} candidate={candidate} color={i % 4} photos={photos}
            state={removed ? 'out' : selected ? 'selected' : ''}
            label={`${phase === 'select' ? 'Select' : guessing ? 'Guess' : removed ? 'Restore' : 'Eliminate'} ${star}`}
            pressed={selected} disabled={guessing && removed} onClick={() => pick(star)} />
        })}
      </div>}
      footer={<PhotoCredits category={category} />} />
    {rules}
  </>
}
