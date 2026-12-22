// Every kit is registered up front, so tests render synchronously in any theme.
import anime from './themes/anime/index.ts'
import heroes from './themes/heroes/index.ts'
import office from './themes/office/index.ts'
import { registerKit } from './themes/kit.ts'

registerKit('anime', anime)
registerKit('heroes', heroes)
registerKit('office', office)
