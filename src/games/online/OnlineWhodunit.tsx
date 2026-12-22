import { useMemo, useRef, useState } from 'react'
import { shuffled } from '../rules'
import { photoDescription, usePhotoFallback, whodunitCategories } from '../whodunit-catalog'
import { PhotoCredits, Portrait, RevealCard, StarCard } from '../whodunit-cards'
import { questionsFor } from '../whodunit-questions'
import { Button, TextInput } from '../../ui'
import { Stage } from '../frame/Stage'
import { opponentName, useStageFocus, type BoardProps } from './board-helpers'
import { QUESTION_MAX, type Answer, type WhodunitView } from './protocol'
import '../versus.css'
import './online-boards.css'

type Props = BoardProps<WhodunitView>
type Marks = { game: string; out: string[]; last: string | null }

const MARKS_KEY = 'office-sidequests:room:whodunit:marks'
const answers: Record<Answer, string> = { yes: 'Yes', no: 'No', unsure: "Can't say" }

// Both browsers draw the same numbers from the seed, so their boards match (mulberry32).
function seeded(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let value = Math.imul(state ^ (state >>> 15), state | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 2 ** 32
  }
}

// Storage can be blocked or full; the marks then just do not survive a refresh.
function loadMarks(game: string): Marks {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(MARKS_KEY) ?? 'null') as Partial<Marks> | null
    if (saved?.game === game && Array.isArray(saved.out)) return { game, out: saved.out, last: saved.last ?? null }
  } catch { /* start clean */ }
  return { game, out: [], last: null }
}
function saveMarks(marks: Marks) {
  try { window.sessionStorage.setItem(MARKS_KEY, JSON.stringify(marks)) } catch { /* kept in memory only */ }
}

export function OnlineWhodunit(props: Props) {
  const game = `${props.room.code}:${props.room.match}`
  return <Match key={game} game={game} {...props} />
}

function Match({ room, view, busy, live, send, notes, tools, game }: Props & { game: string }) {
  const category = whodunitCategories.find(item => item.id === view.category)!
  const deck = useMemo(() => shuffled(category.candidates, seeded(view.seed)), [category, view.seed])
  const questions = useMemo(() => questionsFor(view.category), [view.category])
  const [selection, setSelection] = useState<string | null>(null)
  const [question, setQuestion] = useState('')
  // Tied to the seq it began on, so it ends with the turn.
  const [guessing, setGuessing] = useState<{ seq: number; star: string | null } | null>(null)
  const [marks, setMarks] = useState(() => loadMarks(game))
  const photos = usePhotoFallback()
  const heading = useRef<HTMLHeadingElement>(null)
  useStageFocus(heading, view.stage === 'over' ? null : `${view.stage}:${view.turn}:${!view.yourSecret}`)

  const name = opponentName(room)
  const them = opponentName(room, 'your opponent')
  const myTurn = view.turn === room.you
  const picking = view.stage === 'picking' && !view.yourSecret
  const asking = view.stage === 'asking' && myTurn
  const answering = view.stage === 'answering' && !myTurn
  const finalGuess = asking && guessing?.seq === view.seq ? guessing : null
  const disabled = busy || !live
  const find = (star: string | null) => category.candidates.find(candidate => candidate.name === star)
  const secret = find(view.yourSecret)
  const detail = find(finalGuess ? finalGuess.star : picking ? selection : null)

  // Once the server has the question, the draft has done its job.
  if (question && view.stage === 'answering' && myTurn) setQuestion('')

  function mark(next: Marks) {
    setMarks(next)
    saveMarks(next)
  }
  function toggle(star: string, last: string | null = star) {
    mark({ game, last, out: marks.out.includes(star) ? marks.out.filter(item => item !== star) : [...marks.out, star] })
  }

  const history = view.history.length > 0 && <>
    <h4>Questions so far</h4>
    <ol className="game-whosolo-history" aria-label="Question history">{view.history.map((item, i) =>
      <li key={i}>{item.seat === room.you ? 'You' : name}: {item.question} <b className={`wd-badge ${item.answer === 'yes' ? 'wd-yes' : 'wd-no'}`}>{answers[item.answer]}</b></li>)}</ol>
  </>

  if (view.stage === 'over') {
    const guess = view.guess
    return <div className="room-wd-final">
      {guess && <p className="game-status" role="status">{guess.seat === room.you ? 'You' : name} made a final guess: <strong>{guess.candidate}</strong>. {guess.correct ? 'Correct!' : 'Wrong.'}</p>}
      <div className="game-bollywood-reveal wd-reveals">{view.secrets?.map(item => {
        const candidate = find(item.candidate)
        return candidate && <RevealCard key={item.seat} candidate={candidate} photos={photos}
          label={<p>{item.seat === room.you ? 'You' : name} chose <strong>{item.candidate}</strong></p>} />
      })}</div>
      {history}
      <PhotoCredits category={category} />
    </div>
  }

  const title = picking ? 'Choose your secret star' : view.stage === 'picking' ? 'Secret locked' :
    finalGuess ? 'Make your final guess' : asking ? 'Your turn to ask' : view.stage === 'asking' ? `${name}'s turn to ask` :
      answering ? `${name} asks` : 'You asked'
  const status = picking ? selection ? `${selection} selected. Lock it in to keep it secret.` : 'Pick one star to keep secret.' :
    view.stage === 'picking' ? `Waiting for ${them} to pick.` :
      finalGuess ? finalGuess.star ? `Guess ${finalGuess.star}? A wrong final guess loses. Confirm or cancel.` : 'Select a remaining card. A wrong final guess loses.' :
        asking ? 'Ask one yes/no question, or make a final guess.' : view.stage === 'asking' ? `${name} is thinking of a question.` :
          answering ? 'Answer truthfully about your secret.' : `Waiting for ${them} to answer.`

  return <><Stage game="bollywood" className="game-content wd-stage wd-solo room-wd vs-two"
    status={<div className="vs-turn">
      {notes}
      <h3 ref={heading} tabIndex={-1}>{title}</h3>
      <p className="game-status" role="status">{status}
        {detail?.context && <span className="game-candidate-detail"> {detail.context} · {photoDescription(detail)}.</span>}</p>
      {view.question && <p className="room-question">{view.question}</p>}
    </div>}
    left={<div className="wd-side">
      <div className="room-turn">
        {secret && <div className="room-secret">
          <Portrait candidate={secret} color={0} photos={photos} />
          <span>Your secret <strong>{secret.name}</strong></span>
        </div>}
        <span className="wd-count">{deck.length - marks.out.length} candidates left</span>
      </div>
      {answering && <div className="room-answers" role="group" aria-label="Your answer">
        {(Object.keys(answers) as Answer[]).map(answer => <Button variant="primary" key={answer} disabled={disabled}
          onClick={() => send({ type: 'answer', match: room.match, seq: view.seq, answer })}>{answers[answer]}</Button>)}
      </div>}
      {asking && !finalGuess && <form className="room-ask" onSubmit={event => {
        event.preventDefault()
        const text = question.trim()
        if (text && !disabled) send({ type: 'ask', match: room.match, seq: view.seq, question: text })
      }}>
        <label className="or-field">Your question
          <TextInput value={question} maxLength={QUESTION_MAX} autoComplete="off" onChange={event => setQuestion(event.target.value)} />
        </label>
        <p>{question.length} / {QUESTION_MAX}</p>
        <details className="room-ideas">
          <summary>Question ideas</summary>
          <div role="group" aria-label="Question ideas">{questions.map(item => <button type="button" key={item.id}
            onClick={() => setQuestion(item.label.slice(0, QUESTION_MAX))}>{item.label}</button>)}</div>
        </details>
        <Button type="submit" variant="primary" disabled={disabled || !question.trim()}>Ask {them}</Button>
      </form>}
      <div className={`game-bollywood-actions ${finalGuess || picking && selection ? 'wd-bar' : ''}`}>
        {picking ? <Button variant="primary" disabled={disabled || !selection}
          onClick={() => { if (selection) send({ type: 'pick', match: room.match, candidate: selection }) }}>Lock in my secret star</Button> :
          finalGuess ? <>
            <Button variant="primary" disabled={disabled || !finalGuess.star}
              onClick={() => { if (finalGuess.star) send({ type: 'guess', match: room.match, seq: view.seq, candidate: finalGuess.star }) }}>Confirm final guess</Button>
            <Button onClick={() => setGuessing(null)}>Cancel guess</Button>
          </> : <>
            {asking && <Button disabled={disabled} onClick={() => setGuessing({ seq: view.seq, star: null })}>Make a final guess</Button>}
            <Button size="s" disabled={!marks.last} onClick={() => { if (marks.last) toggle(marks.last, null) }}>Undo last</Button>
            <Button size="s" disabled={!marks.out.length} onClick={() => mark({ game, out: [], last: null })}>Restore all cards</Button>
          </>}
      </div>
      {history && <div className="wd-scroll">{history}</div>}
      {tools}
    </div>}
    board={<div className="game-bollywood-grid wd-wall" aria-label={picking ? 'Choose a secret star' : `${category.label} candidate board`}>
      {deck.map((candidate, i) => {
        const star = candidate.name
        const out = !picking && marks.out.includes(star)
        const chosen = picking ? selection === star : finalGuess ? finalGuess.star === star : out
        return <StarCard key={star} candidate={candidate} color={i % 4} photos={photos}
          state={out ? 'out' : chosen ? 'selected' : ''}
          label={`${picking ? 'Select' : finalGuess ? 'Guess' : out ? 'Restore' : 'Eliminate'} ${star}`}
          pressed={chosen} disabled={!!finalGuess && out}
          onClick={() => picking ? setSelection(star) : finalGuess ? setGuessing({ ...finalGuess, star }) : toggle(star)} />
      })}
    </div>}
    footer={<PhotoCredits category={category} />} />
  </>
}
