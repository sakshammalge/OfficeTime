import type { IncomingMessage } from 'node:http'
import { isIP } from 'node:net'

export type AccessMode = 'loopback' | 'public'
export type AccessOptions = { access?: AccessMode; allowedHosts?: readonly string[]; trustProxyHops?: number }
const loopbackNames = ['127.0.0.1', 'localhost', '[::1]']
// Private (LAN) IPv4 literals may be served over plain http; public host names never are.
export function isPrivateIpv4(hostname: string) {
  const parts = hostname.split('.').map(Number)
  if (parts.length !== 4 || isIP(hostname) !== 4) return false
  const [a, b] = parts
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)
}

function expandV6(address: string) {
  const [head, tail = ''] = address.toLowerCase().split('::')
  const left = head ? head.split(':') : []
  const right = tail ? tail.split(':') : []
  return [...left, ...(address.includes('::') ? Array<string>(8 - left.length - right.length).fill('0') : []), ...right]
}
// IPv6 visitors are grouped by /64 so rotating addresses inside one network does not mint new identities.
export function normalizeIp(raw: string) {
  const plain = raw.replace(/^::ffff:/i, '')
  if (isIP(plain) === 4) return plain
  if (isIP(plain) === 6) return `${expandV6(plain).slice(0, 4).map(part => part.padStart(4, '0')).join(':')}::/64`
  return ''
}

export function createAccess(options: AccessOptions = {}) {
  const isPublic = options.access === 'public'
  const allowed = new Set((options.allowedHosts ?? []).map(host => host.trim().toLowerCase()).filter(Boolean))
  const hops = Math.max(1, Math.floor(options.trustProxyHops ?? 1))
  // Returns a refusal reason, or null when the request may use the companion API.
  function check(req: IncomingMessage, requireOrigin = false): string | null {
    let host: URL
    try { host = new URL(`http://${req.headers.host ?? ''}`) } catch { return 'Companion requests must come from this site.' }
    if (host.username || host.password || host.pathname !== '/' || host.search || host.hash) return 'Companion requests must come from this site.'
    const origin = req.headers.origin
    if (!isPublic) {
      return !loopbackNames.includes(host.hostname) || Number(host.port) !== req.socket.localPort || (origin ? origin !== host.origin : requireOrigin) ?
        'Companion requests must come from this loopback site.' : null
    }
    if (!allowed.has(host.host) && !allowed.has(host.hostname)) return 'Companion requests must come from this site.'
    if (req.headers['sec-fetch-site'] === 'cross-site') return 'Cross-site companion requests are not allowed.'
    const post = req.method !== 'GET' && req.method !== 'HEAD'
    if (origin === undefined) return post || requireOrigin ? 'Companion requests must include this site as their origin.' : null
    const same = origin === `https://${host.host}` || ((loopbackNames.includes(host.hostname) || isPrivateIpv4(host.hostname)) && origin === `http://${host.host}`)
    return same ? null : 'Companion requests must come from this site.'
  }
  // The visitor address. Only public mode reads X-Forwarded-For, and then only the entry the nearest trusted proxy appended
  // (the rightmost, or `hops` from the right): anything a client sends sits to its left and is never used.
  function clientIp(req: IncomingMessage) {
    const peer = normalizeIp(req.socket.remoteAddress ?? '') || 'unknown'
    if (!isPublic) return peer
    const entries = String(req.headers['x-forwarded-for'] ?? '').split(',').map(entry => entry.trim()).filter(Boolean)
    return normalizeIp(entries[entries.length - hops] ?? '') || peer
  }
  return { isPublic, check, clientIp }
}
export type Access = ReturnType<typeof createAccess>
