export type Tone = { at: number; freq: number; dur: number; gain: number; to?: number; type?: OscillatorType; noise?: boolean }

// Small synthesized cues. Nothing here ever throws: a browser that blocks audio just stays quiet.
export function createSynth<Cue extends string>(cues: Record<Cue, Tone[]>) {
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
        for (const tone of cues[cue]) {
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
            if (tone.to) {
              osc.frequency.setValueAtTime(tone.freq, start + tone.at)
              osc.frequency.exponentialRampToValueAtTime(tone.to, start + tone.at + tone.dur)
            }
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
