import { useEffect, useMemo, useRef, useState } from 'react'
import { Metric, type GameProps } from './shared'
import { shuffled } from './rules'
import { whodunitCategories, type WhodunitCategory } from './whodunit-catalog'
import { questionsFor } from './whodunit-questions'
import type { WhodunitCategoryId } from '../companion/dialogue'

type Asked = { id: string; label: string; answer: boolean }

function photoDescription(candidate: WhodunitCategory['candidates'][number]) {
  return `${candidate.inCharacter ? 'In-character photo; played by' : 'Actor photo:'} ${candidate.subject.replace(' (actor)', '')}`
}

export function WhodunitSolo(props: GameProps) {
  const [category, setCategory] = useState<WhodunitCategory | null>(null)
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => { if (!category) title.current?.focus() }, [category])
  if (category) return <SoloRound {...props} category={category} />
  return <div className="game-content">
    <h3 ref={title} tabIndex={-1}>Choose a Whodunit category</h3>
    <p className="game-rules">Choose a category. The computer secretly picks one of its 40 candidates, then you ask yes/no questions from a menu to narrow the field. Every answer is true, and the board rules candidates out for you. Guess correctly to win; a wrong final guess loses.</p>
    <div className="game-category-grid" aria-label="Whodunit categories">
      {whodunitCategories.map(option => <button key={option.id} type="button" className="game-category" onClick={() => setCategory(option)}>
        <strong>{option.label}</strong><span>{option.description}</span><small>40 candidates · vs computer</small>
      </button>)}
    </div>
    <p className="game-hint">Sitcom cards use in-character photographs from TVmaze. Superhero and Harry Potter cards currently use actor portraits, not movie stills. Hover a card for the performer and film/show. Missing photos are explicitly marked with initials. Your desk companion roots for the computer when connected to the AI.</p>
  </div>
}

function SoloRound({ onActive, onComplete, onRecord, onMoment, bests, category }: GameProps & { category: WhodunitCategory }) {
  const categoryId = category.id as WhodunitCategoryId
  const questions = useMemo(() => questionsFor(categoryId), [categoryId])
  const [secret] = useState(() => category.candidates[Math.floor(Math.random() * category.candidates.length)].name)
  const [deck] = useState(() => shuffled(category.candidates))
  const [asked, setAsked] = useState<Asked[]>([])
  const [guessing, setGuessing] = useState(false)
  const [guess, setGuess] = useState<string | null>(null)
  const [result, setResult] = useState<'win' | 'loss' | null>(null)
  const [unavailablePhotos, setUnavailablePhotos] = useState<string[]>([])
  const heading = useRef<HTMLHeadingElement>(null)
  const started = useRef(false)
  const fewSent = useRef(false)
  const reported = useRef(false)

  const remaining = useMemo(() => category.candidates.filter(candidate =>
    asked.every(item => questions.find(question => question.id === item.id)!.answer(candidate.name) === item.answer)).map(candidate => candidate.name), [asked, category, questions])
  const photoCredits = category.candidates.filter(candidate => candidate.photo)
  const detail = category.candidates.find(candidate => candidate.name === guess)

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

  function ask(id: string) {
    if (result || asked.some(item => item.id === id)) return
    const question = questions.find(item => item.id === id)!
    const answer = question.answer(secret)
    const after = remaining.filter(name => question.answer(name) === answer).length
    const before = remaining.length
    setAsked(current => [...current, { id, label: question.label, answer }])
    if (before >= 4 && (before - after) * 2 >= before) {
      onMoment?.({ game: 'bollywood', event: 'big-elimination', category: categoryId, question: id, answer, remaining: after })
    }
    if (after <= 3 && !fewSent.current) {
      fewSent.current = true
      onMoment?.({ game: 'bollywood', event: 'few-left', category: categoryId, question: id, answer, remaining: after })
    }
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

  const status = result === 'win' ? `Correct! The secret candidate was ${secret}. You needed ${asked.length} ${asked.length === 1 ? 'question' : 'questions'}.`
    : result === 'loss' ? `Not quite. You guessed ${guess}, but the secret candidate was ${secret}.`
    : guessing ? guess ? `Guess ${guess}? A wrong final guess loses the round. Confirm below or cancel.` : 'Select a remaining candidate. A wrong final guess loses the round.'
    : asked.length ? 'Ask another question from the menu, or make a final guess when you are ready.' : 'The computer has picked a secret candidate. Ask a question to start narrowing them down.'

  return <div className="game-content">
    <div className="game-metrics">
      <Metric label="Questions asked" value={asked.length} />
      <Metric label="Candidates left" value={remaining.length} />
      <Metric label="Best (fewest)" value={bests.whodunitSoloQuestions ?? '-'} />
    </div>
    <p className="game-rules"><strong>{category.label} · 40 candidates · vs computer.</strong> Ask yes/no questions to rule candidates out, then make a final guess. Answers are always true and cards are eliminated for you.</p>
    <p className="game-hint">Your desk companion roots for the computer when connected to the AI.</p>
    <h3 ref={heading} tabIndex={-1}>{result ? (result === 'win' ? 'You cracked the case!' : 'The computer wins this round') : guessing ? 'Make your final guess' : 'Interrogate the board'}</h3>
    <p className="game-status" role="status">{status}
      {detail?.context && !result && <span className="game-candidate-detail"> {detail.context} · {photoDescription(detail)}.</span>}</p>
    <div className="game-whosolo-layout">
      <div className="game-whosolo-panel">
        <h4>Questions</h4>
        <div className="game-whosolo-menu" aria-label="Question menu">
          {questions.map(question => <button key={question.id} type="button" className="game-button game-button-quiet"
            disabled={!!result || guessing || asked.some(item => item.id === question.id)} onClick={() => ask(question.id)}>{question.label}</button>)}
        </div>
        <h4>History</h4>
        {asked.length === 0 ? <p className="game-hint">No questions asked yet.</p> :
          <ol className="game-whosolo-history" aria-label="Question history">
            {asked.map(item => <li key={item.id}>Q: {item.label} — {item.answer ? 'Yes' : 'No'}</li>)}
          </ol>}
        <div className="game-bollywood-actions">
          {result ? <p className="game-hint">Use Restart above for a fresh round.</p> : guessing ? <>
            <button type="button" className="game-button" disabled={!guess} onClick={confirmGuess}>Confirm final guess</button>
            <button type="button" className="game-button game-button-quiet" onClick={() => { setGuessing(false); setGuess(null) }}>Cancel guess</button>
          </> : <button type="button" className="game-button game-button-quiet" onClick={() => setGuessing(true)}>Make a final guess</button>}
        </div>
      </div>
      <div className="game-whosolo-board">
        <div className="game-bollywood-grid" aria-label={`${category.label} candidate board`}>
          {deck.map((candidate, i) => {
            const star = candidate.name
            const photo = candidate.photo
            const out = !remaining.includes(star)
            const revealed = !!result && star === secret
            const selected = guessing && guess === star
            return <button key={star} type="button"
              className={`game-star ${out ? 'game-star-eliminated' : ''} ${(selected || revealed) && !out ? 'game-star-selected' : ''}`}
              title={candidate.context ? `${star} - ${candidate.context}. ${photoDescription(candidate)}` : star}
              aria-label={guessing && !out ? `Guess ${star}` : `${star}${out ? ', ruled out' : revealed ? ', the secret candidate' : ''}`}
              aria-pressed={guessing ? selected : undefined} disabled={!guessing || out} onClick={() => setGuess(star)}>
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
      </div>
    </div>
    {photoCredits.length > 0 && <details className="game-photo-credits">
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
        </li>
      })}</ul>
    </details>}
  </div>
}
