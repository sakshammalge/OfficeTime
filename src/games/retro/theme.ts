import { useSyncExternalStore } from 'react'

export type ThemeName = 'anime' | 'heroes' | 'office'
export type RetroPalette = {
  bg: string; grid: string; panel: string; text: string; muted: string; accent: string
  hues: readonly [string, string, string, string, string, string] // pink, amber, green, teal, blue, violet
  danger: string
  glow: boolean
}

// Canvas cannot read CSS variables cheaply, so these mirror index.css.
const palettes: Record<ThemeName, RetroPalette> = {
  anime: { bg: '#131019', grid: '#2a2537', panel: '#241f30', text: '#eeeaf5', muted: '#aaa4b9', accent: '#d3ec9f',
    hues: ['#ff7eb6', '#ffc85c', '#8ee67a', '#55dccd', '#7fa6ff', '#c596ff'], danger: '#ff5d6c', glow: true },
  heroes: { bg: '#0f1824', grid: '#23364b', panel: '#1b2b40', text: '#edf3fa', muted: '#a4b8ce', accent: '#ffd376',
    hues: ['#ff7a9c', '#ffb84d', '#6fe39a', '#4fd6f0', '#7ea8ff', '#dd8fff'], danger: '#ff5a4d', glow: true },
  office: { bg: '#fbf8f0', grid: '#e4e0d2', panel: '#ece8db', text: '#373b32', muted: '#6b7065', accent: '#456343',
    hues: ['#b4376b', '#a85a07', '#3d7a28', '#0d726c', '#2b5fb3', '#7445a8'], danger: '#b3261e', glow: false },
}
export const retroPalette = (theme: ThemeName): RetroPalette => palettes[theme]

function read(): ThemeName {
  const theme = document.documentElement.dataset.theme
  return theme === 'heroes' || theme === 'office' ? theme : 'anime'
}
function subscribe(changed: () => void) {
  if (typeof MutationObserver === 'undefined') return () => {}
  const observer = new MutationObserver(changed)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  return () => observer.disconnect()
}
export function useThemeName(): ThemeName {
  return useSyncExternalStore(subscribe, read, () => 'anime')
}
