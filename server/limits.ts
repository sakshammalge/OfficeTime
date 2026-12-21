export type Kind = 'chat' | 'review' | 'commentary'
export type LimitOptions = { total: number; visitor: number; ipFactor?: number; maxEntries?: number; idleMs?: number }
export const restingMessage = 'The companion is resting until tomorrow.'
const dayMs = 86_400_000
export const utcDay = (now: number) => Math.floor(now / dayMs)
export const nextUtcMidnight = (now: number) => (utcDay(now) + 1) * dayMs

type Counts = { day: number; used: number; auto: number; seen: number }
export type Visitor = Counts & {
  ip: Counts; lastManual: number; lastReview: number; lastCommentary: number; lastSpoken: number; generating: boolean
}
const counts = (): Counts => ({ day: utcDay(Date.now()), used: 0, auto: 0, seen: Date.now() })
export function newVisitor(ip: Counts = counts()): Visitor {
  return { ...counts(), ip, lastManual: -Infinity, lastReview: -Infinity, lastCommentary: -Infinity, lastSpoken: -Infinity, generating: false }
}
function roll(entry: Counts) {
  const day = utcDay(Date.now())
  if (entry.day !== day) { entry.day = day; entry.used = 0; entry.auto = 0 }
  entry.seen = Date.now()
}

// Daily request budgets (UTC day) with bounded, recency-ordered maps of visitors and addresses.
export function createLimits({ total, visitor: perVisitor, ipFactor = 4, maxEntries = 2000, idleMs = 3_600_000 }: LimitOptions) {
  const all = counts()
  const visitors = new Map<string, Visitor>()
  const addresses = new Map<string, Counts>()
  const perIp = perVisitor * ipFactor
  // A few requests stay available to the shared daily thought even when chat has used the rest.
  const reserve = Math.min(4, Math.floor(total / 10))
  function admit<T extends Counts>(map: Map<string, T>, key: string, make: () => T) {
    const found = map.get(key)
    if (found) { map.delete(key); map.set(key, found); return found }
    if (map.size >= maxEntries) {
      const now = Date.now()
      const busy = (entry: Counts) => 'generating' in entry && entry.generating === true
      // Entries are kept in recency order: drop idle ones from the front, then the oldest idle-or-not one that is not generating.
      for (const [name, entry] of map) { if (now - entry.seen < idleMs) break; if (!busy(entry)) map.delete(name) }
      if (map.size >= maxEntries) for (const [name, entry] of map) { if (!busy(entry)) { map.delete(name); break } }
    }
    const created = make()
    map.set(key, created)
    return created
  }
  function visitor(ip: string, cookie: string) {
    roll(all)
    const address = admit(addresses, ip, counts)
    roll(address)
    const entry = admit(visitors, `${ip}|${cookie}`, () => newVisitor(address))
    entry.ip = address
    roll(entry)
    return entry
  }
  // True when the request may go upstream; every call that returns true is one counted generation.
  function spend(who: Visitor, kind: Kind) {
    roll(all); roll(who); roll(who.ip)
    const auto = kind !== 'chat'
    const half = (n: number) => Math.floor(n / 2)
    if (all.used >= total - reserve || who.used >= perVisitor || who.ip.used >= perIp) return false
    if (auto && (all.auto >= half(total) || who.auto >= half(perVisitor) || who.ip.auto >= half(perIp))) return false
    for (const entry of [all, who, who.ip]) { entry.used++; if (auto) entry.auto++ }
    return true
  }
  function spendThought() {
    roll(all)
    if (all.used >= total) return false
    all.used++
    return true
  }
  return { visitor, spend, spendThought, sizes: () => ({ visitors: visitors.size, addresses: addresses.size }) }
}
