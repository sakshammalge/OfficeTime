import { disc, portrait } from './art/discs'

const url = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`

// Shared game cards pass no artwork, so frame.css draws it from these. A string only: importing this touches nothing.
export const portraitCss = `[data-theme='heroes'] .fr-game { ${[
  ...(['you', 'robot', 'rival'] as const).map(who => `--h-${who}: ${url(portrait(who))};`),
  ...[0, 1].map(player => `--h-disc-${player}: ${url(disc(player))};`),
].join(' ')} }`
