export type Cue = 'turn' | 'card' | 'chips' | 'win'
type Tone = { at: number; freq: number; dur: number; gain: number; type?: OscillatorType; noise?: boolean }
const CUES: Record<Cue, Tone[]> = {
  turn: [{ at: 0, freq: 660, dur: 0.12, gain: 0.12 }, { at: 0.13, freq: 880, dur: 0.18, gain: 0.12 }],
  card: [{ at: 0, freq: 1800, dur: 0.05, gain: 0.08, noise: true }],
  chips: [{ at: 0, freq: 2400, dur: 0.03, gain: 0.07, noise: true }, { at: 0.05, freq: 2900, dur: 0.03, gain: 0.07, noise: true }, { at: 0.1, freq: 2600, dur: 0.04, gain: 0.07, noise: true }],
  win: [{ at: 0, freq: 523, dur: 0.14, gain: 0.12, type: 'triangle' }, { at: 0.14, freq: 659, dur: 0.14, gain: 0.12, type: 'triangle' }, { at: 0.28, freq: 784, dur: 0.28, gain: 0.12, type: 'triangle' }],
}

// Small synthesized cues. Nothing here ever throws: a browser that blocks audio just stays quiet.
export function createSound() {
  let ctx: AudioContext | null = null
  const context = () => {
    if (ctx) return ctx
    const Ctor = typeof window === 'undefined' ? undefined : window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    try { ctx = new Ctor() } catch { ctx = null }
    return ctx
  }
  return {
    // Call from a click so the browser allows audio.
    unlock() { try { void context()?.resume().catch(() => {}) } catch { /* blocked */ } },
    play(cue: Cue) {
      try {
        const audio = context()
        if (!audio || audio.state === 'closed') return
        if (audio.state === 'suspended') { void audio.resume().catch(() => {}); return }
        const start = audio.currentTime
        for (const tone of CUES[cue]) {
          const gain = audio.createGain()
          gain.gain.setValueAtTime(tone.gain, start + tone.at)
          gain.gain.exponentialRampToValueAtTime(0.0001, start + tone.at + tone.dur)
          gain.connect(audio.destination)
          if (tone.noise) {
            const length = Math.max(1, Math.floor(audio.sampleRate * tone.dur))
            const buffer = audio.createBuffer(1, length, audio.sampleRate)
            const data = buffer.getChannelData(0)
            for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1
            const source = audio.createBufferSource()
            source.buffer = buffer
            const filter = audio.createBiquadFilter()
            filter.type = 'bandpass'
            filter.frequency.value = tone.freq
            source.connect(filter)
            filter.connect(gain)
            source.start(start + tone.at)
          } else {
            const osc = audio.createOscillator()
            osc.type = tone.type ?? 'sine'
            osc.frequency.value = tone.freq
            osc.connect(gain)
            osc.start(start + tone.at)
            osc.stop(start + tone.at + tone.dur + 0.02)
          }
        }
      } catch { /* audio is a nicety */ }
    },
    close() { try { void ctx?.close().catch(() => {}) } catch { /* already closed */ } ctx = null },
  }
}
export type Sound = ReturnType<typeof createSound>
