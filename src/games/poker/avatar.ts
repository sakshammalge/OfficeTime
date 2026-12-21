export type AvatarSpec = { initials: string; hue: number; pattern: 0 | 1 | 2 | 3; bot: boolean }

// A stable look from the name alone: initials on a colour with one of four patterns. Bots get a robot face instead.
export function avatarFor(name: string, isBot: boolean): AvatarSpec {
  const clean = name.replace(/^Bot\s+/i, '').trim() || name
  const words = [...clean.matchAll(/[\p{L}\p{N}]+/gu)].map(match => match[0])
  const letters = words.length > 1 ? [words[0], words[1]].map(word => [...word][0]).join('') : [...(words[0] ?? '?')].slice(0, 2).join('')
  let hash = 2166136261
  for (const char of name) hash = Math.imul(hash ^ char.codePointAt(0)!, 16777619) >>> 0
  return { initials: letters.toUpperCase(), hue: hash % 360, pattern: (hash >>> 9) % 4 as AvatarSpec['pattern'], bot: isBot }
}
