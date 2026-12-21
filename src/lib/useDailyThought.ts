import { useEffect, useState } from 'react'
import { activeModel, companionConfig as config } from '../../companion.config'

export const thoughtKey = 'office-sidequests:thought:v1'
type Thought = { date: string; text: string }

export function localDate(now: number) {
  const date = new Date(now)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
function valid(text: unknown): text is string {
  return typeof text === 'string' && text.trim() === text && text.length > 0 && text.length <= config.thoughtChars && [...text].every(char => char.charCodeAt(0) > 31 && char.charCodeAt(0) !== 127)
}
// Corrupt or unavailable storage simply means there is no cached thought.
function readCache(date: string): Thought | null {
  try {
    const raw = localStorage.getItem(thoughtKey)
    const value: unknown = raw === null ? null : JSON.parse(raw)
    if (typeof value === 'object' && value !== null && 'date' in value && 'text' in value && value.date === date && valid(value.text)) return { date, text: value.text }
  } catch { /* ignore */ }
  return null
}
function writeCache(thought: Thought) {
  try { localStorage.setItem(thoughtKey, JSON.stringify(thought)) } catch { /* the thought still shows this session */ }
}

// One AI-written thought per local calendar day. The caller shows its own fallback while this is null.
export function useDailyThought(now: number, enabled: boolean) {
  const date = localDate(now)
  const [thought, setThought] = useState<Thought | null>(() => readCache(date))
  const [attempt, setAttempt] = useState(0)
  const current = thought?.date === date ? thought : null
  const have = current !== null
  useEffect(() => {
    if (!enabled || have) return
    const cached = readCache(date)
    if (cached) {
      // oxlint-disable-next-line react/set-state-in-effect -- Adopt the stored thought for a new local day.
      setThought(cached)
      return
    }
    const controller = new AbortController()
    let retry: ReturnType<typeof setTimeout> | undefined
    void (async () => {
      try {
        const response = await fetch(`/api/companion/thought?date=${date}`, { signal: controller.signal })
        const data: unknown = response.ok && response.headers.get('content-type')?.includes('application/json') ? await response.json() : null
        if (typeof data !== 'object' || data === null || !('text' in data) || !('date' in data) || !('model' in data) ||
          data.date !== date || data.model !== activeModel || !valid(data.text)) throw new Error('Unusable thought')
        if (controller.signal.aborted) return
        const next = { date, text: data.text }
        writeCache(next)
        setThought(next)
      } catch {
        // Keep the bundled thought; try again after a long delay or on the next page load.
        if (!controller.signal.aborted) retry = setTimeout(() => setAttempt(count => count + 1), config.thoughtRetryMs)
      }
    })()
    return () => { controller.abort(); clearTimeout(retry) }
  }, [date, enabled, have, attempt])
  return current?.text ?? null
}
