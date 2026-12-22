import { retroPalette, useThemeName } from '../retro/theme'

// Colour is never the only cue: each slot also has its own shape.
export const SHAPES = [
  { name: 'circle', d: 'M0-1a1 1 0 1 1 0 2a1 1 0 1 1 0-2Z' },
  { name: 'triangle', d: 'M0-1.15L1.1.8H-1.1Z' },
  { name: 'square', d: 'M-.9-.9H.9V.9H-.9Z' },
  { name: 'star', d: 'M0-1.2L.32-.4L1.15-.37L.5.16L.72.98L0 .5L-.72.98L-.5.16L-1.15-.37L-.32-.4Z' },
  { name: 'diamond', d: 'M0-1.2L.95 0L0 1.2L-.95 0Z' },
  { name: 'cross', d: 'M-.55-1L0-.45L.55-1L1-.55L.45 0L1 .55L.55 1L0 .45L-.55 1L-1 .55L-.45 0L-1-.55Z' },
] as const

// Blue, pink, green, amber, violet, teal: neighbours in turn order stay far apart.
export function usePlayerColors() {
  const { hues } = retroPalette(useThemeName())
  return [hues[4], hues[0], hues[2], hues[1], hues[5], hues[3]]
}
