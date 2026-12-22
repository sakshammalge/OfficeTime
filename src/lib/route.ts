// Hash routes, so every page works from any static host and Back and Forward just work.
import { useSyncExternalStore } from 'react'
import { isGameId } from '../games/ids'
import type { GameId } from '../games/ids'

export type Route = { page: 'home' | 'arcade' | 'together' } | { page: 'play'; game: GameId }
const CHANGED = 'sidequests:route'

export function parseRoute(hash: string): Route {
  const [page, id] = hash.replace(/^#\/?/, '').split('/')
  if (page === 'play' && isGameId(id)) return { page, game: id }
  return { page: page === 'arcade' || page === 'together' ? page : 'home' }
}
export const routeHash = (route: Route) => route.page === 'play' ? `#/play/${route.game}` : route.page === 'home' ? '#/' : `#/${route.page}`
export const currentRoute = () => parseRoute(window.location.hash)

export function navigate(route: Route, { replace = false, search = window.location.search } = {}) {
  const hash = routeHash(route)
  const url = `${window.location.pathname}${search}${hash}`
  if (!replace && window.location.hash === hash && window.location.search === search) return
  window.history[replace ? 'replaceState' : 'pushState'](window.history.state, '', url)
  window.dispatchEvent(new Event(CHANGED))
}

export function onRoute(listener: () => void) {
  const events = [CHANGED, 'popstate', 'hashchange']
  for (const name of events) window.addEventListener(name, listener)
  return () => { for (const name of events) window.removeEventListener(name, listener) }
}

export function useRoute(): Route {
  return parseRoute(useSyncExternalStore(onRoute, () => window.location.hash))
}
