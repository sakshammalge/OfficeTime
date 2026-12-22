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

describe('visitor address behind Render', () => {
  const from = (headers: Record<string, string>) => ({ headers, socket: { remoteAddress: '10.0.0.1' } }) as unknown as IncomingMessage
  const options = { access: 'public', allowedHosts: ['a.test'] } as const
  const render = createAccess({ ...options, clientIpHeader: 'cf-connecting-ip' })

  it('uses the configured header when it holds a valid address', () => {
    expect(render.clientIp(from({ 'cf-connecting-ip': '1.2.3.4', 'x-forwarded-for': '6.6.6.6, 172.16.0.9' }))).toBe('1.2.3.4')
    expect(render.clientIp(from({ 'cf-connecting-ip': '::ffff:1.2.3.4' }))).toBe('1.2.3.4')
  })

  it('falls back to X-Forwarded-For, then the peer, when the header is missing or invalid', () => {
    for (const value of [undefined, '', 'nonsense', '1.2.3.4, 5.6.7.8']) {
      const headers: Record<string, string> = value === undefined ? {} : { 'cf-connecting-ip': value }
      expect(render.clientIp(from({ ...headers, 'x-forwarded-for': '6.6.6.6, 172.16.0.9' })), value).toBe('172.16.0.9')
      expect(render.clientIp(from(headers)), value).toBe('10.0.0.1')
    }
  })

  it('ignores a spoofed header when not configured, and every header in loopback mode', () => {
    const headers = { 'cf-connecting-ip': '1.2.3.4', 'x-forwarded-for': '172.16.0.9' }
    expect(createAccess(options).clientIp(from(headers))).toBe('172.16.0.9')
    expect(createAccess({ clientIpHeader: 'cf-connecting-ip' }).clientIp(from(headers))).toBe('10.0.0.1')
  })

  it('groups IPv6 header addresses by /64', () => {
    const ip = (address: string) => render.clientIp(from({ 'cf-connecting-ip': address }))
    expect(ip('2001:db8:1:2:aaaa:bbbb:cccc:dddd')).toBe('2001:0db8:0001:0002::/64')
    expect(ip('2001:db8:1:2::1')).toBe(ip('2001:db8:1:2:aaaa:bbbb:cccc:dddd'))
    expect(ip('2001:db8:1:3::1')).not.toBe(ip('2001:db8:1:2::1'))
  })

  it('is switched on by default on Render only, and off by an explicit hop count', () => {
    const env = { RENDER: 'true', RENDER_EXTERNAL_HOSTNAME: 'a.onrender.com' }
    expect(readSettings(env).clientIpHeader).toBe('cf-connecting-ip')
    expect(readSettings({ ...env, TRUSTED_PROXY_HOPS: '  ' }).clientIpHeader).toBe('cf-connecting-ip')
    expect(readSettings({ ...env, TRUSTED_PROXY_HOPS: '2' })).toMatchObject({ clientIpHeader: undefined, trustProxyHops: 2 })
    expect(readSettings({ ...env, TRUSTED_PROXY_HOPS: '1' }).clientIpHeader).toBeUndefined()
    expect(readSettings({ PUBLIC_HOST: 'x.example.com' }).clientIpHeader).toBeUndefined()
    expect(readSettings({}).clientIpHeader).toBeUndefined()
  })
})
