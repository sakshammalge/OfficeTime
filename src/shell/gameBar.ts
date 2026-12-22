// What a game can ask of the bar above it. Without a bar (tests, or a game drawn on its own) every hook does nothing.
import { createContext, useContext, useEffect } from 'react'
import type { ReactNode } from 'react'

export type BarSound = { on: boolean; toggle: () => void }
export type GameBarApi = {
  helpHost: HTMLElement | null   // the help dialog's body
  addHelp: () => () => void
  addSound: (sound: BarSound) => () => void
  addLobby: () => () => void     // room lobbies wear the site's own bars instead
}
export const GameBarContext = createContext<GameBarApi | null>(null)
// Given by the app: the top bar and tab bar a room lobby wears.
export const SiteBarsContext = createContext<ReactNode>(null)
export const useGameBar = () => useContext(GameBarContext)

export function useBarSound(on: boolean, toggle: () => void) {
  const add = useContext(GameBarContext)?.addSound
  useEffect(() => add?.({ on, toggle }), [add, on, toggle])
}
export function useSiteBars(active: boolean) {
  const add = useContext(GameBarContext)?.addLobby
  useEffect(() => active ? add?.() : undefined, [add, active])
}
