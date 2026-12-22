import { useCallback, useEffect, useRef, useState } from 'react'
import { useBarSound } from '../../shell/gameBar'
import { createSynth } from '../synth'
import type { Tone } from '../synth'

export type RetroCue = 'hit' | 'break' | 'power' | 'shoot' | 'boom' | 'eat' | 'hurt' | 'level' | 'win' | 'over'
export const SOUND_KEY = 'office-sidequests:arcade-sound:v1'

const note = (at: number, freq: number, dur: number, type: OscillatorType = 'triangle', to?: number): Tone => ({ at, freq, dur, gain: 0.09, type, to })
const noise = (at: number, freq: number, dur: number): Tone => ({ at, freq, dur, gain: 0.09, noise: true })
const CUES: Record<RetroCue, Tone[]> = {
  hit: [note(0, 330, 0.05, 'square')],
  break: [noise(0, 1700, 0.07), note(0, 520, 0.07, 'square', 780)],
  power: [note(0, 392, 0.18, 'triangle', 1175)],
  shoot: [note(0, 900, 0.09, 'square', 280)],
  boom: [noise(0, 260, 0.24), note(0, 150, 0.22, 'sawtooth', 50)],
  eat: [note(0, 620, 0.05, 'triangle', 940)],
  hurt: [note(0, 300, 0.24, 'sawtooth', 110)],
  level: [note(0, 494, 0.1), note(0.1, 587, 0.1), note(0.2, 880, 0.2)],
  win: [note(0, 587, 0.12), note(0.12, 740, 0.12), note(0.24, 988, 0.12), note(0.36, 1175, 0.3)],
  over: [note(0, 392, 0.18), note(0.18, 294, 0.18), note(0.36, 196, 0.34)],
}

function remembered() {
  try { return localStorage.getItem(SOUND_KEY) === 'on' } catch { return false }
}

// Off until asked for: this is an office site.
export function useRetroSound() {
  const [on, setOn] = useState(remembered)
  const enabled = useRef(on)
  const synth = useRef<ReturnType<typeof createSynth<RetroCue>> | null>(null)
  const played = useRef<Partial<Record<RetroCue, number>>>({})
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false; synth.current?.close(); synth.current = null }
  }, [])
  const play = useCallback((cue: RetroCue) => {
    if (!enabled.current || !mounted.current) return
    const now = Date.now()
    if (now - (played.current[cue] ?? -Infinity) < 40) return
    played.current[cue] = now
    synth.current ??= createSynth(CUES)
    synth.current.play(cue)
  }, [])
  const toggle = useCallback(() => {
    const next = !enabled.current
    enabled.current = next
    setOn(next)
    try { localStorage.setItem(SOUND_KEY, next ? 'on' : 'off') } catch { /* the choice lasts for this visit */ }
    if (next) { synth.current ??= createSynth(CUES); synth.current.unlock() }
  }, [])
  useBarSound(on, toggle)
  return { on, toggle, play }
}
