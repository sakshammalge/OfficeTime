import { useCallback, useState } from 'react'

export type Prefs = { sound: boolean; fourColor: boolean; bigBlinds: boolean; muteReactions: boolean }
export const DEFAULT_PREFS: Prefs = { sound: false, fourColor: false, bigBlinds: false, muteReactions: false }
const KEY = 'office-sidequests:poker:prefs'

export function readPrefs(): Prefs {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (typeof value !== 'object' || value === null) return DEFAULT_PREFS
    const raw = value as Record<string, unknown>
    return Object.fromEntries(Object.keys(DEFAULT_PREFS).map(key => [key, typeof raw[key] === 'boolean' ? raw[key] : DEFAULT_PREFS[key as keyof Prefs]])) as Prefs
  } catch { return DEFAULT_PREFS }
}
function writePrefs(prefs: Prefs) { try { localStorage.setItem(KEY, JSON.stringify(prefs)) } catch { /* the choice then lasts until the page closes */ } }

export function usePrefs() {
  const [prefs, setPrefs] = useState(readPrefs)
  const set = useCallback(<K extends keyof Prefs>(key: K, value: Prefs[K]) => setPrefs(current => { const next = { ...current, [key]: value }; writePrefs(next); return next }), [])
  return [prefs, set] as const
}

// Chips as written, or as big blinds when that setting is on.
export function formatAmount(amount: number, bigBlind: number, asBlinds: boolean): string {
  if (!asBlinds || bigBlind <= 0) return amount.toLocaleString()
  const value = amount / bigBlind
  return `${Number.isInteger(value) ? value : value.toFixed(1)} BB`
}
