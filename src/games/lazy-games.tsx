import { lazy } from 'react'
import type { ComponentType } from 'react'

// Poker, online rooms, Whodunit (with its photo data) and the newer games load on demand so the arcade's main bundle stays small.
function onDemand<P extends object>(load: () => Promise<ComponentType<P>>) {
  let ready: ComponentType<P> | null = null
  const fetchIt = () => load().then(component => (ready = component))
  const Lazy = lazy(() => fetchIt().then(component => ({ default: component })))
  const Game = (props: P) => { const Ready = ready; return Ready ? <Ready {...props} /> : <Lazy {...props} /> }
  return Object.assign(Game, { preload: fetchIt })
}
export const Bollywood = onDemand(() => import('./Bollywood').then(module => module.Bollywood))
export const Poker = onDemand(() => import('./Poker').then(module => module.Poker))
export const OnlineGame = onDemand(() => import('./online/OnlineGame').then(module => module.OnlineGame))
export const Bricks = onDemand(() => import('./bricks/Bricks').then(module => module.Bricks))
export const Aliens = onDemand(() => import('./aliens/Aliens').then(module => module.Aliens))
export const Maze = onDemand(() => import('./maze/Maze').then(module => module.Maze))
export const FourRow = onDemand(() => import('./fourrow/FourRow').then(module => module.FourRow))
export const Dots = onDemand(() => import('./dots/Dots').then(module => module.Dots))
