// Per-address brakes shared by poker tables and game rooms: guessing codes, and opening new ones.
export function createThrottle(now: () => number, limit: number, windowMs: number) {
  const failures = new Map<string, { count: number; resetAt: number }>()
  return {
    throttled(ip: string) {
      const entry = failures.get(ip)
      if (!entry) return false
      if (now() >= entry.resetAt) { failures.delete(ip); return false }
      return entry.count >= limit
    },
    fail(ip: string) {
      const at = now()
      const entry = failures.get(ip)
      if (entry && at < entry.resetAt) entry.count++
      else {
        if (failures.size >= 5000) for (const [key, value] of failures) { if (at >= value.resetAt) failures.delete(key) }
        if (failures.size >= 5000) failures.delete(failures.keys().next().value as string)
        failures.set(ip, { count: 1, resetAt: at + windowMs })
      }
    },
  }
}
export function createHourlyLimit(now: () => number, limit: number) {
  const creates = new Map<string, number[]>()
  const recent = (ip: string) => (creates.get(ip) ?? []).filter(time => now() - time < 3_600_000)
  return {
    full: (ip: string) => recent(ip).length >= limit,
    add(ip: string) {
      creates.set(ip, [...recent(ip), now()])
      if (creates.size > 5000) for (const [key, times] of creates) { if (!times.some(time => now() - time < 3_600_000)) creates.delete(key) }
    },
  }
}
