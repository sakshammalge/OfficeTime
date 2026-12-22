import { useSyncExternalStore } from 'react'

const NARROW = '(max-width: 640px)'
function watch(change: () => void) {
  const query = window.matchMedia?.(NARROW)
  query?.addEventListener('change', change)
  return () => query?.removeEventListener('change', change)
}
// Phones get their own, taller compositions.
export const useNarrow = () => useSyncExternalStore(watch, () => window.matchMedia?.(NARROW).matches ?? false)
