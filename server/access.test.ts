import type { IncomingMessage } from 'node:http'
import { describe, expect, it } from 'vitest'
import { createAccess, isPrivateIpv4 } from './access.ts'
import { readSettings } from './index.ts'

const request = (host: string, origin?: string, localPort = 5188) =>
  ({ headers: { host, ...(origin ? { origin } : {}) }, socket: { localPort, remoteAddress: '192.168.1.20' }, method: 'GET' }) as unknown as IncomingMessage

describe('LAN access', () => {
  it('recognises private IPv4 literals only', () => {
    for (const ip of ['10.0.0.5', '172.16.0.1', '172.31.255.255', '192.168.1.5']) expect(isPrivateIpv4(ip), ip).toBe(true)
    for (const ip of ['8.8.8.8', '172.32.0.1', '172.15.0.1', '192.169.1.1', '11.0.0.1', 'example.com', '192.168.1', '192.168.1.5.example.com', '::1', '']) expect(isPrivateIpv4(ip), ip).toBe(false)
  })

  it('accepts http origins for a configured private address and nothing else', () => {
    const access = createAccess({ access: 'public', allowedHosts: ['192.168.1.5:5188', 'chat.example.com', '8.8.8.8:5188'] })
    expect(access.check(request('192.168.1.5:5188', 'http://192.168.1.5:5188'), true)).toBeNull()
    expect(access.check(request('192.168.1.5:5188', 'http://evil.example'), true)).not.toBeNull()
    expect(access.check(request('192.168.1.5:5188'), true)).not.toBeNull()
    expect(access.check(request('192.168.1.9:5188', 'http://192.168.1.9:5188'), true)).not.toBeNull()
    expect(access.check(request('chat.example.com', 'http://chat.example.com'), true)).not.toBeNull()
    expect(access.check(request('chat.example.com', 'https://chat.example.com'), true)).toBeNull()
    expect(access.check(request('8.8.8.8:5188', 'http://8.8.8.8:5188'), true)).not.toBeNull()
  })

  it('stays loopback-only by default, even when HOST opens the port to the network', () => {
    const settings = readSettings({ HOST: '0.0.0.0', PORT: '5188' })
    expect(settings).toMatchObject({ access: 'loopback', host: '0.0.0.0' })
    const access = createAccess(settings)
    expect(access.check(request('192.168.1.5:5188', 'http://192.168.1.5:5188'), true)).not.toBeNull()
    expect(access.check(request('127.0.0.1:5188', 'http://127.0.0.1:5188'), true)).toBeNull()
  })

  it('PUBLIC_HOST with a LAN address enables public mode for that address', () => {
    const settings = readSettings({ HOST: '0.0.0.0', PORT: '5188', PUBLIC_HOST: '192.168.1.5:5188' })
    expect(settings).toMatchObject({ access: 'public', allowedHosts: ['192.168.1.5:5188'] })
    expect(createAccess(settings).check(request('192.168.1.5:5188', 'http://192.168.1.5:5188'), true)).toBeNull()
  })
})
