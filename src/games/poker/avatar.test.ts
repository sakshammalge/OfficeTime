import { expect, it } from 'vitest'
import { avatarFor } from './avatar'

it('is stable for a name and differs between names', () => {
  expect(avatarFor('Saksham Malge', false)).toEqual(avatarFor('Saksham Malge', false))
  expect(avatarFor('Ann', false).hue).not.toBe(avatarFor('Bea', false).hue)
})
it('takes initials from one or two words, ignoring the Bot prefix, and flags bots', () => {
  expect(avatarFor('Saksham Malge', false).initials).toBe('SM')
  expect(avatarFor('ann', false).initials).toBe('AN')
  expect(avatarFor('Bot Linus', true)).toMatchObject({ initials: 'LI', bot: true })
  expect(avatarFor('😀😀', false).initials.length).toBeGreaterThan(0)
  expect(avatarFor('Ünal Çelik', false).initials).toBe('ÜÇ')
})
it('keeps hue and pattern in range', () => {
  for (const name of ['a', 'bb', 'Sixteen Chars Nam', '日本語']) {
    const { hue, pattern } = avatarFor(name, false)
    expect(hue).toBeGreaterThanOrEqual(0); expect(hue).toBeLessThan(360)
    expect([0, 1, 2, 3]).toContain(pattern)
  }
})
