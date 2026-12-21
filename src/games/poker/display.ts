import { normalizeCode } from './protocol'

const ranks: Record<string, string> = { A: 'Ace', K: 'King', Q: 'Queen', J: 'Jack', T: 'Ten', '9': 'Nine', '8': 'Eight', '7': 'Seven', '6': 'Six', '5': 'Five', '4': 'Four', '3': 'Three', '2': 'Two' }
export const suits: Record<string, { name: string; symbol: string }> = { s: { name: 'spades', symbol: '♠' }, h: { name: 'hearts', symbol: '♥' }, d: { name: 'diamonds', symbol: '♦' }, c: { name: 'clubs', symbol: '♣' } }
export const cardName = (card: string) => `${ranks[card[0]]} of ${suits[card[1]].name}`
export const reducedMotion = () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
export const tableParam = () => { try { return normalizeCode(new URLSearchParams(window.location.search).get('table')) } catch { return null } }
export function clearTableParam() {
  try {
    const url = new URL(window.location.href)
    if (!url.searchParams.has('table')) return
    url.searchParams.delete('table')
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`)
  } catch { /* the address bar is cosmetic */ }
}
