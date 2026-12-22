import { useSyncExternalStore } from 'react'

export type ThemeName = 'anime' | 'heroes' | 'office'
export type RetroPalette = {
  bg: string; grid: string; panel: string; text: string; muted: string; accent: string
  hues: readonly [string, string, string, string, string, string] // pink, amber, green, teal, blue, violet
  danger: string
  glow: boolean
  font: (size: number) => string // the theme's display face, for words drawn on the canvas
}

// Canvas cannot read CSS variables cheaply, so these follow tokens.css. The office board is a monitor screen, so it is dark.
const palettes: Record<ThemeName, RetroPalette> = {
  anime: { bg: '#15122b', grid: '#40376c', panel: '#211c40', text: '#f6f1ff', muted: '#b9b0d8', accent: '#ff9dc6',
    hues: ['#ff9dc6', '#ffd58a', '#8fe0c0', '#6fd3e0', '#9fb4ff', '#b9a4ff'], danger: '#ff8d8d', glow: true,
    font: size => `900 ${size}px 'Zen Maru Gothic', 'Figtree Variable', sans-serif` },
  heroes: { bg: '#0b1020', grid: '#2b4a86', panel: '#142445', text: '#f5f8ff', muted: '#afc0de', accent: '#ffd23f',
    hues: ['#e5383b', '#f4742e', '#4bbf6b', '#2bb59b', '#2f6bff', '#a06cf0'], danger: '#ff5a4d', glow: true,
    font: size => `italic 900 ${size + 2}px 'Barlow Condensed', 'Arial Narrow', sans-serif` },
  office: { bg: '#18324a', grid: '#2b4a66', panel: '#0f2436', text: '#f4f7fa', muted: '#a9bccd', accent: '#f6d860',
    hues: ['#d8584a', '#f1dda8', '#69a079', '#5fb3a8', '#4a86bd', '#9b7bc4'], danger: '#ff7a68', glow: false,
    font: size => `700 ${size}px 'Zilla Slab', Georgia, serif` },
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
