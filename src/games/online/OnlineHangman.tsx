import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { HangmanBoard, SecretWordFields } from '../Hangman'
import { normalizeHangmanWord } from '../rules'
import { Metric } from '../shared'
import { useStageFocus, type BoardProps } from './board-helpers'
import type { HangmanStatus, HangmanView } from './protocol'
import './online-boards.css'

type Props = BoardProps<HangmanView>
type Part = Props & { headingRef: RefObject<HTMLHeadingElement | null> }

const statusText: Record<HangmanStatus, string> = { playing: 'playing', solved: 'solved', out: 'out', waiting: 'joining next word' }

export function OnlineHangman(props: Props) {
  const { room, view, busy, live, send } = props
  const heading = useRef<HTMLHeadingElement>(null)
  const word = `${room.code}:${room.match}:${view.turn}`
  useStageFocus(heading, view.stage === 'over' ? null : `${word}:${view.stage}`)
  const setter = view.setter === room.you

  return <div className="game-content game-duo">
    <div className="game-metrics room-scores" aria-label="Scores">
      {view.stage !== 'over' && <Metric label="Word" value={`${view.turn} / ${view.turns}`} />}
      {view.scores.map(score => <Metric key={score.seat} label={score.seat === room.you ? `${score.name} (you)` : score.name}
        value={`${score.points} ${score.points === 1 ? 'point' : 'points'}`} />)}
    </div>
    {view.stage === 'over' ? <Recap view={view} /> :
      view.stage === 'reveal' ? <Reveal key={word} {...props} headingRef={heading} /> : <>
        {setter ? view.stage === 'setting' ? <SecretForm key={word} {...props} headingRef={heading} /> : <>
          <h3 ref={heading} tabIndex={-1}>They are guessing your word</h3>
          <p className="game-status" role="status">Your word: <strong className="hangman-answer">{view.word}</strong></p>
          <Progress {...props} />
        </> : view.stage === 'setting' ? <>
          <h3 ref={heading} tabIndex={-1}>{view.setterName} is setting a word</h3>
          <p className="game-status" role="status">Waiting for {view.setterName} to lock in a secret.</p>
        </> : <Guesser key={word} {...props} headingRef={heading} />}
        {room.isHost && <Skip key={`${word}:${view.stage}`} disabled={busy || !live}
          onSkip={() => send({ type: 'skip', match: room.match, seq: view.seq })} />}
      </>}
  </div>
}

function SecretForm({ room, view, busy, live, send, headingRef }: Part) {
  const [input, setInput] = useState('')
  const [revealed, setRevealed] = useState(false)
  const [error, setError] = useState('')
  return <>
    <h3 ref={headingRef} tabIndex={-1}>Set a secret for everyone else</h3>
    <form className="game-duo-form" onSubmit={event => {
      event.preventDefault()
      if (busy || !live) return
      const result = normalizeHangmanWord(input)
      if (result.error !== undefined) { setError(result.error); return }
      setError('')
      // The text stays until the server moves on, so a refused send loses nothing.
      send({ type: 'word', match: room.match, seq: view.seq, word: result.word })
    }}>
      <SecretWordFields value={input} revealed={revealed} error={error}
        onChange={value => { setInput(value); setError('') }} onReveal={() => setRevealed(value => !value)} />
      <button type="submit" className="game-button" disabled={busy || !live}>Lock in secret</button>
    </form>
  </>
}

function Progress({ room, view }: Props) {
  return <ul className="room-progress" aria-label="Guesser progress">{view.progress.map(item => {
    const name = view.scores.find(score => score.seat === item.seat)?.name ?? room.players.find(player => player.seat === item.seat)?.name ?? 'A player'
    return <li key={item.seat}><strong>{name}</strong><span>{item.status === 'waiting' ? '' : `${item.wrong} of 6 wrong, `}{statusText[item.status]}</span></li>
  })}</ul>
}

function Guesser({ room, view, busy, live, send, headingRef }: Part) {
  // One component per word, so a new word starts with an empty queue.
  const [queue, setQueue] = useState<string[]>([])
  const sent = useRef<{ letter: string; sawBusy: boolean; view: HangmanView } | null>(null)
  const status = view.progress.find(item => item.seat === room.you)?.status ?? 'waiting'
  const playing = status === 'playing'
  const pending = queue.filter(letter => !view.guesses.includes(letter))

  // `send` refuses while an answer is pending, so letters go out one at a time, in the order picked.
  useEffect(() => {
    const flight = sent.current
    if (flight) {
      if (!view.guesses.includes(flight.letter)) {
        // Give the letter back instead of sending it again.
        const release = () => {
          if (sent.current !== flight) return
          sent.current = null
          setQueue(current => current.filter(letter => letter !== flight.letter))
        }
        if (busy) flight.sawBusy = true
        else if (!live) release()
        else if (flight.sawBusy) {
          // An error leaves the view as it was. A new view is somebody else's move, so ours is still coming.
          if (view === flight.view) release()
          else { flight.sawBusy = false; window.setTimeout(release, 5000) }
        }
        return
      }
      sent.current = null
    }
    const letter = queue.find(item => !view.guesses.includes(item))
    if (!letter || !playing || busy || !live) return
    if (send({ type: 'letter', match: room.match, turn: view.turn, letter })) sent.current = { letter, sawBusy: false, view }
  }, [queue, view, busy, live, playing, room.match, send])

  if (status === 'waiting') {
    return <>
      <h3 ref={headingRef} tabIndex={-1}>You joined mid-word</h3>
      <p className="game-status" role="status">You will guess from the next word.</p>
    </>
  }
  return <>
    <HangmanBoard title={status === 'solved' ? 'Word solved!' : status === 'out' ? 'Out of guesses' : `Guess ${view.setterName}'s word`}
      headingRef={headingRef} mask={view.mask} wrong={view.wrong} outcome={status === 'out' ? 'lost' : status} word={view.word}
      guesses={view.guesses} pending={pending} disabled={!live} guessing={playing}
      resultNote={status === 'solved' ? 'You earn one point. Waiting for the others.' : 'Waiting for the others to finish.'}
      onGuess={letter => {
        if (!live || !playing || view.guesses.includes(letter)) return
        setQueue(current => current.includes(letter) ? current : [...current, letter])
      }} />
    <Progress room={room} view={view} busy={busy} live={live} send={send} />
  </>
}

function Reveal({ room, view, headingRef }: Part) {
  const [seconds, setSeconds] = useState(() => Math.ceil((view.nextMs ?? 0) / 1000))
  useEffect(() => {
    const end = Date.now() + (view.nextMs ?? 0)
    const tick = () => setSeconds(Math.max(0, Math.ceil((end - Date.now()) / 1000)))
    tick()
    const timer = window.setInterval(tick, 250)
    return () => window.clearInterval(timer)
  }, [view.nextMs, view.seq])
  const solvers = view.progress.filter(item => item.status === 'solved').map(item =>
    item.seat === room.you ? 'you' : view.scores.find(score => score.seat === item.seat)?.name ?? 'a player')
  return <div className="room-reveal">
    <h3 ref={headingRef} tabIndex={-1}>The word was</h3>
    <p className="room-word">{view.word}</p>
    <p className="game-status" role="status">{solvers.length ? `Solved by ${solvers.join(', ')}.` : 'Nobody solved it.'}</p>
    <p className="game-hint">{view.turn >= view.turns ? 'Final scores' : 'Next word'} in {seconds} s</p>
  </div>
}

function Skip({ disabled, onSkip }: { disabled: boolean; onSkip: () => void }) {
  const [asking, setAsking] = useState(false)
  return <div className="game-duo-actions room-skip">
    {asking ? <>
      <span>Skip this word for everyone?</span>
      <button type="button" className="game-button" disabled={disabled} onClick={onSkip}>Yes, skip it</button>
      <button type="button" className="game-button game-button-quiet" onClick={() => setAsking(false)}>Keep playing</button>
    </> : <button type="button" className="game-button game-button-quiet" disabled={disabled} onClick={() => setAsking(true)}>Skip this word</button>}
  </div>
}

function Recap({ view }: { view: HangmanView }) {
  if (!view.recap.length) return <p className="game-hint">No words were finished.</p>
  return <>
    <h3>Words played</h3>
    <ul className="hangman-recap">{view.recap.map((item, i) =>
      <li key={i} className={item.solvedBy.length ? 'is-solved' : 'is-missed'}>
        <span>{item.word}<small className="room-recap-by">set by {item.setterName}</small></span>
        <small>{item.solvedBy.length ? `solved by ${item.solvedBy.join(', ')}` : 'not solved'}</small>
      </li>)}</ul>
  </>
}
