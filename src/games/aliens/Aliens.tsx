import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent, ReactNode } from 'react'
import { HowToPlay } from '../shared'
import type { GameProps } from '../shared'
import { Icon } from '../../ui'
import { ResultScreen } from '../frame/ResultScreen'
import { HoldButton } from '../retro/HoldButton'
import { Keys } from '../retro/Keys'
import { arrowKeys } from '../retro/keyHints'
import { Lives } from '../retro/Lives'
import { RetroGame } from '../retro/RetroGame'
import { touch } from '../retro/touch'
import type { RetroPhase } from '../retro/RetroGame'
import { useRetroSound } from '../retro/sound'
import type { RetroCue } from '../retro/sound'
import { useThemeName } from '../retro/theme'
import { useCanvasLoop } from '../retro/useCanvasLoop'
import { usePauseWhenAway } from '../retro/usePauseWhenAway'
import { CAST, draw } from './draw'
import { HEIGHT, WIDTH, accuracy, newGame, step } from './engine'
import type { GameEvent } from './engine'

const RECORD = 'aliensScore'
const CUES: Record<GameEvent, RetroCue> = {
  shoot: 'shoot', kill: 'break', bosshit: 'hit', bossdown: 'boom', courier: 'eat', power: 'power',
  shieldlost: 'hit', hurt: 'hurt', wave: 'level', extra: 'win', over: 'over',
}
type Side = 'left' | 'right' | 'fire'
const keySide = (key: string): Side | null => {
  const k = key.toLowerCase()
  return k === 'arrowleft' || k === 'a' ? 'left' : k === 'arrowright' || k === 'd' ? 'right' : k === ' ' || k === 'arrowup' ? 'fire' : null
}

export function Aliens({ bests, onRecord, onActive, onComplete, onActivity, onReplay, onExit }: GameProps) {
  const [initial] = useState(newGame)
  const game = useRef(initial)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [phase, setPhase] = useState<RetroPhase>('ready')
  const phaseRef = useRef<RetroPhase>('ready')
  const [hud, setHud] = useState({ score: 0, wave: 1, lives: 3 })
  const [notice, setNotice] = useState('')
  const [result, setResult] = useState<{ score: number; wave: number; accuracy: number; best: number; newBest: boolean; landed: boolean } | null>(null)
  const keys = useRef({ left: false, right: false, fire: false })
  const pad = useRef({ left: false, right: false, fire: false })
  const drag = useRef<{ id: number; x: number; touch: boolean } | null>(null)
  const tapped = useRef(false) // a quick tap on fire still shoots, even between two steps
  const sound = useRetroSound()
  const theme = useThemeName()
  const cast = CAST[theme]

  useEffect(() => () => onActive(false), [onActive])

  function release() {
    keys.current = { left: false, right: false, fire: false }
    pad.current = { left: false, right: false, fire: false }
    drag.current = null
    tapped.current = false
  }
  function change(next: RetroPhase) {
    phaseRef.current = next
    setPhase(next)
  }
  function activity(action: 'start' | 'pause' | 'resume' | 'match', wave = game.current.wave) {
    onActivity?.({ kind: 'game', game: 'aliens', action, metrics: { score: game.current.score, level: wave, lives: game.current.lives } })
  }
  function pause(why = '') {
    if (phaseRef.current !== 'running') return
    release()
    setNotice(why)
    activity('pause')
    change('paused')
  }
  function toggle() {
    const now = phaseRef.current
    if (now === 'over') return
    if (now === 'running') { pause(); return }
    release()
    setNotice('')
    onActive(true)
    activity(now === 'ready' ? 'start' : 'resume')
    change('running')
  }
  usePauseWhenAway(() => pause('Paused while you were away.'))

  function finish() {
    const { score, wave, over } = game.current
    const previous = bests[RECORD] ?? 0
    change('over')
    release()
    setResult({ score, wave, accuracy: accuracy(game.current), best: Math.max(previous, score), newBest: score > previous, landed: over === 'landed' })
    onActive(false)
    onRecord(RECORD, score, 'max')
    onComplete?.('loss')
  }

  function tick(dt: number) {
    if (phaseRef.current !== 'running') return
    const k = keys.current
    const b = pad.current
    const dragged = drag.current
    const events = step(game.current, {
      left: k.left || b.left, right: k.right || b.right,
      fire: k.fire || b.fire || tapped.current || !!dragged?.touch,
      target: dragged?.x ?? null,
    }, dt, Math.random)
    const { score, wave, lives } = game.current
    if (score !== hud.score || wave !== hud.wave || lives !== hud.lives) setHud({ score, wave, lives })
    for (const event of events) {
      sound.play(CUES[event])
      if (event === 'shoot') tapped.current = false
      if (event === 'hurt' && lives > 0) setNotice(`Hit! ${lives} ${lives === 1 ? 'life' : 'lives'} left.`)
      if (event === 'shieldlost') setNotice('Your shield took that one.')
      if (event === 'power') setNotice('Power-up collected. The timer is under your ship.')
      if (event === 'extra') setNotice('Extra life!')
      if (event === 'bossdown') setNotice(`You beat ${cast.boss}!`)
      if (event === 'wave') { setNotice(''); activity('match', wave - 1) }
      if (event === 'over') finish()
    }
  }

  useCanvasLoop(canvas, {
    width: WIDTH, height: HEIGHT, running: phase === 'running', step: tick,
    draw: (ctx, time) => draw(ctx, game.current, theme, time, !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches),
  })

  function hold(side: Side, down: boolean, byKey = false) {
    if (down && phaseRef.current !== 'running') return
    if (byKey) keys.current[side] = down
    else pad.current[side] = down
    if (down && side === 'fire') tapped.current = true
  }
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const side = keySide(event.key)
    const space = event.key === ' '
    const enter = event.key === 'Enter'
    if (phaseRef.current === 'over') {
      if (space || enter) { event.preventDefault(); if (!event.repeat) onReplay?.() }
      return
    }
    if (event.key.toLowerCase() === 'p' || enter) {
      event.preventDefault()
      if (!event.repeat && !(enter && phaseRef.current === 'running')) toggle()
      return
    }
    if (!side) return
    event.preventDefault()
    if (phaseRef.current !== 'running') {
      if (space && !event.repeat) toggle()
      return
    }
    if (!event.repeat) hold(side, true, true)
  }
  const logicalX = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    return box.width ? (event.clientX - box.left) / box.width * WIDTH : WIDTH / 2
  }
  const lift = (event: PointerEvent<HTMLDivElement>) => { if (drag.current?.id === event.pointerId) drag.current = null }
  const stage = {
    onKeyDown,
    onKeyUp(event: KeyboardEvent<HTMLDivElement>) {
      const side = keySide(event.key)
      if (side) keys.current[side] = false
    },
    onBlur: release,
    onPointerDown(event: PointerEvent<HTMLDivElement>) {
      if (phaseRef.current !== 'running' || event.button > 0) return
      try { event.currentTarget.setPointerCapture?.(event.pointerId) } catch { /* pointer already gone */ }
      drag.current = { id: event.pointerId, x: logicalX(event), touch: event.pointerType === 'touch' }
    },
    onPointerMove(event: PointerEvent<HTMLDivElement>) {
      if (drag.current?.id === event.pointerId) drag.current.x = logicalX(event)
    },
    onPointerUp: lift,
    onPointerCancel: lift,
  }

  const button = (side: Side, label: string, mark: ReactNode, className = '') =>
    <HoldButton label={label} className={className} onPress={() => hold(side, true)} onRelease={() => hold(side, false)}>{mark}</HoldButton>
  const status = phase === 'ready' ? `The ${cast.foes} are on their way. ${touch() ? 'Press Start.' : 'Press Space or Start.'}`
    : phase === 'over' ? `Game over. You scored ${result?.score ?? hud.score} points.`
    : phase === 'paused' ? notice || `Paused. The ${cast.foes} are waiting.`
    : notice || `Wave ${hud.wave}. Hold the line.`
  const number = (value: number) => value.toLocaleString('en-US')
  const help = <HowToPlay>
    <p>Clear each wave before the {cast.foes} reach {cast.ground}. Higher rows score more, divers score double, and every 4th wave brings {cast.boss}.</p>
    <p>Move with arrow keys or A and D, fire with Space or Up, pause with P. You can also drag on the board; on touch screens dragging fires for you.</p>
    <p>Catch falling badges: 3 is triple shot, R is rapid fire, S is a one-hit shield. You get one extra life at 5,000 points.</p>
  </HowToPlay>

  return <RetroGame game="aliens"
    metrics={[{ label: 'Score', value: number(hud.score) }, { label: 'Best', value: number(Math.max(bests[RECORD] ?? 0, hud.score)) }, { label: 'Wave', value: hud.wave }, { label: 'Lives', value: <Lives theme={theme} lives={hud.lives} /> }]}
    status={status} phase={phase} onReplay={onReplay}
    overlay={phase === 'ready' ? { title: 'Alien Waves', hint: touch() ? 'Tap to start' : 'Tap or press Space to start' }
      : phase === 'paused' ? { title: 'Paused', hint: touch() ? 'Tap to resume' : 'Tap or press Space to resume' } : { title: 'Overrun', hint: '' }}
    canvas={{ width: WIDTH, height: HEIGHT, ref: canvas, label: 'Alien Waves playfield. Arrow keys or A and D to move, Space to fire, P to pause.' }}
    sound={sound} onToggle={toggle} stage={stage}
    controls={<div className="retro-pad">
      {button('left', 'Move left', <Icon name="arrow-left" size={30} />)}
      {button('right', 'Move right', <Icon name="arrow-right" size={30} />)}
      {button('fire', 'Fire', 'Fire', 'aliens-fire')}
    </div>}
    keys={<Keys rows={[[arrowKeys, 'to move'], [<kbd key="space">Space</kbd>, 'to fire'], [<kbd key="p">P</kbd>, 'to pause']]} />}
    result={result && <ResultScreen game="aliens" outcome="done" status={status} title={result.landed ? `They reached ${cast.ground}` : 'Out of lives'} newBest={result.newBest}
      detail={`You held on until wave ${result.wave}.`}
      stats={[{ label: 'Score', value: number(result.score) }, { label: 'Wave', value: result.wave }, { label: 'Accuracy', value: `${result.accuracy}%` }, { label: 'Best', value: number(result.best) }]}
      primary={{ label: 'Play again', icon: 'restart', onClick: () => onReplay?.() }}
      actions={onExit ? [{ label: 'Back to arcade', icon: 'grid', onClick: onExit }] : []} />}
    help={help} />
}
