import { createSynth } from '../synth'
import type { Tone } from '../synth'

export type Cue = 'turn' | 'card' | 'chips' | 'win'
const CUES: Record<Cue, Tone[]> = {
  turn: [{ at: 0, freq: 660, dur: 0.12, gain: 0.12 }, { at: 0.13, freq: 880, dur: 0.18, gain: 0.12 }],
  card: [{ at: 0, freq: 1800, dur: 0.05, gain: 0.08, noise: true }],
  chips: [{ at: 0, freq: 2400, dur: 0.03, gain: 0.07, noise: true }, { at: 0.05, freq: 2900, dur: 0.03, gain: 0.07, noise: true }, { at: 0.1, freq: 2600, dur: 0.04, gain: 0.07, noise: true }],
  win: [{ at: 0, freq: 523, dur: 0.14, gain: 0.12, type: 'triangle' }, { at: 0.14, freq: 659, dur: 0.14, gain: 0.12, type: 'triangle' }, { at: 0.28, freq: 784, dur: 0.28, gain: 0.12, type: 'triangle' }],
}

export const createSound = () => createSynth(CUES)
export type Sound = ReturnType<typeof createSound>
