import { useEffect, useMemo, useRef, useState } from 'react'
import { HowToPlay, Metric, ResultCard, type GameProps } from './shared'
import { shuffled } from './rules'
import { photoDescription, usePhotoFallback, type WhodunitCategory } from './whodunit-catalog'
import { questionsFor } from './whodunit-questions'
import { CategoryPicker, PhotoCredits, RevealCard, StarCard } from './whodunit-cards'
import type { WhodunitCategoryId } from '../companion/dialogue'

type Asked = { id: string; label: string; answer: boolean; ruled: number }

const PAR = 7
const COMPANION_HINT = 'Your desk companion roots for the computer when connected to the AI.'

export function WhodunitSolo(props: GameProps) {
  const [category, setCategory] = useState<WhodunitCategory | null>(null)
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => { if (!category) title.current?.focus() }, [category])
  if (category) return <SoloRound {...props} category={category} />
  return <CategoryPicker titleRef={title} detail="40 candidates · vs computer" onChoose={setCategory} note={COMPANION_HINT}
    rules={<p>The computer secretly picks one of 40 candidates. Ask yes/no questions from the menu and the board rules candidates out for you. Every answer is true. A wrong final guess loses.</p>} />
}

function SoloRound({ onActive, onComplete, onRecord, onMoment, onReplay, onExit, bests, category }: GameProps & { category: WhodunitCategory }) {
  const categoryId = category.id as WhodunitCategoryId
  const questions = useMemo(() => questionsFor(categoryId), [categoryId])
  const [secret] = useState(() => category.candidates[Math.floor(Math.random() * category.candidates.length)].name)
  const [deck] = useState(() => shuffled(category.candidates))
  const [previousBest] = useState(() => bests.whodunitSoloQuestions)
  const [asked, setAsked] = useState<Asked[]>([])
  const [guessing, setGuessing] = useState(false)
  const [guess, setGuess] = useState<string | null>(null)
  const [result, setResult] = useState<'win' | 'loss' | null>(null)
  const photos = usePhotoFallback()
  const heading = useRef<HTMLHeadingElement>(null)
  const finale = useRef<HTMLDivElement>(null)
  const started = useRef(false)
  const fewSent = useRef(false)
  const reported = useRef(false)

  const remaining = useMemo(() => category.candidates.filter(candidate =>
    asked.every(item => questions.find(question => question.id === item.id)!.answer(candidate.name) === item.answer)).map(candidate => candidate.name), [asked, category, questions])
  const detail = category.candidates.find(candidate => candidate.name === guess)
  const open = questions.filter(question => !asked.some(item => item.id === question.id))
  const groups = [
    { label: 'About them', list: open.filter(question => !question.id.startsWith('name-')) },
    { label: 'About the name', list: open.filter(question => question.id.startsWith('name-')) },
  ]
  const used = asked.length
  const stars = used <= 5 ? 3 : used <= PAR ? 2 : 1

  useEffect(() => {
    onActive(true)
    return () => onActive(false)
  }, [onActive])
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    if (started.current) return
    started.current = true
    onMoment?.({ game: 'bollywood', event: 'start', category: categoryId, question: null, answer: null, remaining: category.candidates.length })
  }, [onMoment, categoryId, category.candidates.length])
  useEffect(() => { if (result) finale.current?.focus({ preventScroll: true }) }, [result])

  function ask(id: string) {
    if (result || asked.some(item => item.id === id)) return
    const question = questions.find(item => item.id === id)!
    const answer = question.answer(secret)
    const after = remaining.filter(name => question.answer(name) === answer).length
    const before = remaining.length
    setAsked(current => [...current, { id, label: question.label, answer, ruled: before - after }])
    if (before >= 4 && (before - after) * 2 >= before) {
      onMoment?.({ game: 'bollywood', event: 'big-elimination', category: categoryId, question: id, answer, remaining: after })
    }
    if (after <= 3 && !fewSent.current) {
      fewSent.current = true
      onMoment?.({ game: 'bollywood', event: 'few-left', category: categoryId, question: id, answer, remaining: after })
    }
  }

  function startGuess(star: string | null = remaining.length === 1 ? remaining[0] : null) {
    setGuessing(true)
    setGuess(star)
  }

  function confirmGuess() {
    if (!guess || reported.current) return
    reported.current = true
    const outcome = guess === secret ? 'win' : 'loss'
    setResult(outcome)
    setGuessing(false)
    onActive(false)
    onMoment?.({ game: 'bollywood', event: outcome, category: categoryId, question: null, answer: null, remaining: remaining.length })
    if (outcome === 'win') onRecord('whodunitSoloQuestions', asked.length, 'min')
    onComplete?.(outcome)
  }

  const status = result === 'win' ? `Correct! The secret candidate was ${secret}. You needed ${used} ${used === 1 ? 'question' : 'questions'}.`
    : result === 'loss' ? `Not quite. You guessed ${guess}, but the secret candidate was ${secret}.`
    : guessing ? guess ? `Guess ${guess}? A wrong final guess loses the round. Confirm or cancel.` : 'Select a remaining candidate. A wrong final guess loses the round.'
    : used ? 'Ask another question, or tap a card to make your final guess.' : 'The computer has picked a secret candidate. Ask a question to narrow them down.'

  return <div className="game-content wd-wide">
    <div className="wd-solo">
      <div className="wd-side">
        {!result && <div className="game-metrics">
          <Metric label="Questions asked" value={used} />
          <Metric label="Candidates left" value={remaining.length} />
          <Metric label="Best (fewest)" value={bests.whodunitSoloQuestions ?? '-'} />
        </div>}
        {result ? <div ref={finale} tabIndex={-1} className="wd-finale">
          <ResultCard title={result === 'win' ? 'You cracked the case!' : 'The computer wins this round'}
            detail={result === 'win' ? <><span className="wd-stars" aria-hidden="true">{'★'.repeat(stars)}{'☆'.repeat(3 - stars)}</span> {stars} of 3 stars</> : 'Better luck with the next suspect.'}
            stats={[{ label: 'Questions used', value: used }, { label: 'Par', value: PAR }, { label: 'Best before', value: previousBest ?? '-' }]}
            newBest={result === 'win' && (previousBest === undefined || used < previousBest)}
            onReplay={onReplay} onExit={onExit}>
            <RevealCard candidate={category.candidates.find(candidate => candidate.name === secret)!} photos={photos} label={<p><strong>{secret}</strong></p>} />
          </ResultCard>
        </div> : <>
          <p className="wd-odds">{remaining.length === 1 ? '1 candidate left. Make your guess.' : `${remaining.length} candidates left, 1 in ${remaining.length} chance`}<small>Par {PAR} questions</small></p>
          <div className={`game-bollywood-actions ${guessing ? 'wd-bar' : ''}`}>
            {guessing ? <>
              <button type="button" className="game-button" disabled={!guess} onClick={confirmGuess}>Confirm final guess</button>
              <button type="button" className="game-button game-button-quiet" onClick={() => { setGuessing(false); setGuess(null) }}>Cancel guess</button>
            </> : <button type="button" className="game-button" onClick={() => startGuess()}>Make a final guess</button>}
          </div>
        </>}
        <div className="wd-scroll">
          {!result && <div className="game-whosolo-menu" aria-label="Question menu">
            {groups.filter(group => group.list.length).map(group => <div key={group.label} role="group" aria-label={group.label}>
              <h4>{group.label}</h4>
              {group.list.map(question => {
                const spent = remaining.every(name => question.answer(name) === question.answer(remaining[0]))
                return <button key={question.id} type="button" className="game-button game-button-quiet"
                  disabled={guessing || spent} onClick={() => ask(question.id)}>{question.label}{spent && <small> No longer helps</small>}</button>
              })}
            </div>)}
          </div>}
          <h4>History</h4>
          {used === 0 ? <p className="game-hint">No questions asked yet.</p> :
            <ol className="game-whosolo-history" aria-label="Question history">
              {asked.map(item => <li key={item.id}>Q: {item.label} — <b className={`wd-badge ${item.answer ? 'wd-yes' : 'wd-no'}`}>{item.answer ? 'Yes' : 'No'}</b><small> · ruled out {item.ruled}</small></li>)}
            </ol>}
        </div>
      </div>
      <div className="wd-main">
        <h3 ref={heading} tabIndex={-1}>{result ? 'Case closed' : guessing ? 'Make your final guess' : 'Interrogate the board'}</h3>
        <p className="game-status" role="status">{status}
          {detail?.context && !result && <span className="game-candidate-detail"> {detail.context} · {photoDescription(detail)}.</span>}</p>
        <div className="game-bollywood-grid" aria-label={`${category.label} candidate board`}>
          {deck.map((candidate, i) => {
            const star = candidate.name
            const out = !remaining.includes(star)
            const revealed = !!result && star === secret
            const selected = guessing && guess === star
            return <StarCard key={star} candidate={candidate} color={i % 4} photos={photos}
              state={out ? 'out' : selected || revealed ? 'selected' : ''}
              label={guessing && !out ? `Guess ${star}` : `${star}${out ? ', ruled out' : revealed ? ', the secret candidate' : ''}`}
              pressed={guessing ? selected : undefined} disabled={!!result || out} onClick={() => guessing ? setGuess(star) : startGuess(star)} />
          })}
        </div>
      </div>
    </div>
    <HowToPlay>
      <p><strong>{category.label} · 40 candidates · vs computer.</strong> Ask yes/no questions to rule candidates out, then make a final guess. Answers are always true. Win in 5 questions or fewer for 3 stars, {PAR} or fewer for 2.</p>
      <p>{COMPANION_HINT}</p>
    </HowToPlay>
    <PhotoCredits category={category} />
  </div>
}
