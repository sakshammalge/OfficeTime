// Plain TypeScript only: node loads this for server/*.ts, so no .tsx or .css imports here.
import type { Theme } from '../../lib/state.ts'
import { desmond } from './desmond/character.ts'
import { quip } from './quip/character.ts'
import { rukai } from './rukai/character.ts'

export const characters = { rukai, quip, desmond } as const
export type CharacterId = keyof typeof characters
export const themeCharacters: Record<Theme, CharacterId> = { anime: 'rukai', heroes: 'quip', office: 'desmond' }
