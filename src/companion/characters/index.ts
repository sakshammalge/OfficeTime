// Plain TypeScript only: node loads this for server/*.ts, so no .tsx or .css imports here.
import type { Theme } from '../../lib/state.ts'
import { deadpool } from './deadpool/character.ts'
import { desmond } from './desmond/character.ts'
import { michaelScott } from './michael-scott/character.ts'
import { quip } from './quip/character.ts'
import { rukai } from './rukai/character.ts'
import { satoruGojo } from './satoru-gojo/character.ts'

export const characters = { rukai, quip, desmond, 'satoru-gojo': satoruGojo, deadpool, 'michael-scott': michaelScott } as const
export type CharacterId = keyof typeof characters
export const themeCharacters: Record<Theme, CharacterId> = { anime: 'satoru-gojo', heroes: 'deadpool', office: 'michael-scott' }
