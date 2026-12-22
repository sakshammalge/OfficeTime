import { C, E, G, O, P, R, grad, halftone, jag, n, rays, rng, star, svg } from './base'

const I = C.ink

type Look = { f: string; sh?: string; win?: string; lit?: string; sw?: number; cw?: number; ch?: number; gx?: number; gy?: number; seed?: number; litP?: number; roof?: number }
export function building(x: number, y: number, w: number, h: number, { f, sh, win, lit = C.yellow, sw = 3, cw = 12, ch = 16, gx = 10, gy = 12, seed = 1, litP = .3, roof = 0 }: Look) {
  const g = rng(seed * 97 + 13)
  let out = R(x, y, w, h, f, sw)
  if (sh) out += R(x + w * .68, y + sw / 2, w * .32 - sw / 2, h - sw, sh)
  if (win) {
    const cols = Math.max(1, Math.floor((w - gx) / (cw + gx))), ox = x + (w - cols * (cw + gx) + gx) / 2
    let dark = '', on = ''
    for (let j = y + gy + 6; j < y + h - ch; j += ch + gy) for (let i = 0; i < cols; i++) {
      const d = `M${n(ox + i * (cw + gx))} ${n(j)}h${cw}v${ch}h${-cw}Z`
      if (g() < litP) on += d
      else dark += d
    }
    out += P(dark, win) + P(on, lit)
  }
  if (roof === 1) out += R(x - 5, y - 9, w + 10, 11, f, sw)
  if (roof === 2) out += R(x + w * .18, y - 20, w * .64, 22, f, sw) + R(x + w * .34, y - 34, w * .32, 16, f, sw)
  if (roof === 3) out += P(`M${n(x + w * .5)} ${n(y)}v-46`, 'none', sw + 1) + O(x + w * .5, y - 48, 4, C.red, 2) + R(x + w * .3, y - 14, w * .4, 16, f, sw)
  return out
}
const waterTower = (x: number, y: number, s: number, f: string, sh: string) => G(`translate(${n(x)} ${n(y)}) scale(${n(s * 10) / 10})`,
  P('M-34 0L-44 62M34 0L44 62M-12 0L-14 62M12 0L14 62M-40 26L40 52M40 26L-40 52', 'none', 5) +
  R(-44, -68, 88, 70, f, 4) + R(14, -66, 28, 66, sh) + P('M-44 -48H44M-44 -20H44', 'none', 3) + P('M-24 -68V0M0 -68V0M24 -68V0', 'none', 2, I, 'opacity=".45"') +
  P('M-50 -68L0 -104L50 -68Z', f, 4) + P('M0 -104L50 -68H14Z', sh, 4) + P('M0 -104v-14', 'none', 4))

// Caped figure seen from behind, feet at 0,0, about 330 tall, cape blowing to the left.
export const caped = (x: number, y: number, s: number) => G(`translate(${n(x)} ${n(y)}) scale(${Math.round(s * 1000) / 1000})`,
  P('M-40 -140L-52 -52L-56 -8L-22 -8L-18 -60L-4 -128L6 -128L22 -60L28 -8L62 -8L54 -54L44 -140Z', '#24418a', 6) +
  P('M22 -126L44 -140L54 -54L62 -8H40L34 -60Z', '#152a63') +
  P('M-57 -46L-20 -46L-21 -6Q-20 4 -34 4H-70Q-72 -12 -55 -16Z', C.yellow, 6) +
  P('M26 -46L58 -46L61 -16Q80 -12 78 4H38Q26 4 28 -8Z', C.yellow, 6) + P('M48 -44L58 -46L61 -16Q80 -12 78 4H60Z', C.gold) +
  P('M-52 -252Q-80 -236 -84 -196L-88 -150L-66 -146L-58 -194L-40 -224Z', '#24418a', 6) +
  P('M54 -252Q84 -234 88 -194L96 -150L72 -146L62 -192L44 -222Z', '#24418a', 6) + P('M70 -228Q84 -212 88 -194L96 -150L84 -148L76 -196Z', '#152a63') +
  E(-78, -138, 15, 17, C.yellow, 6) + E(85, -138, 15, 17, C.yellow, 6) +
  P('M-16 -288V-262H20V-288Z', '#c98b62', 6) + E(-28, -298, 8, 11, '#c98b62', 5) + E(32, -298, 8, 11, '#c98b62', 5) +
  E(2, -304, 30, 33, '#c98b62', 6) +
  P('M-31 -298C-40 -350 30 -362 36 -318C42 -300 34 -282 24 -278L14 -288L4 -276L-8 -288L-22 -280C-30 -284 -30 -290 -31 -298Z', '#2a1a2e', 6) +
  P('M-18 -334Q2 -346 20 -336', 'none', 5, '#6b4a78') +
  P('M-42 -266C-18 -276 26 -276 50 -264C66 -224 70 -170 62 -118C52 -92 40 -82 22 -88C2 -60 -28 -58 -52 -76C-92 -44 -138 -60 -170 -40C-200 -30 -226 -36 -246 -58C-208 -70 -196 -92 -178 -114C-150 -150 -118 -148 -100 -178C-80 -212 -68 -246 -42 -266Z', C.red, 7) +
  P('M22 -88C2 -60 -28 -58 -52 -76C-92 -44 -138 -60 -170 -40C-200 -30 -226 -36 -246 -58C-190 -56 -172 -74 -130 -82C-86 -90 -70 -120 -40 -150C-24 -126 -6 -104 22 -88Z', C.red2) +
  P('M44 -258C56 -214 60 -168 62 -118C52 -92 40 -82 32 -86C44 -140 40 -200 24 -254Z', C.red2) +
  P('M-22 -250C-30 -200 -56 -156 -96 -112M14 -250C14 -196 0 -150 -30 -112', 'none', 5) +
  P('M-58 -232C-80 -186 -110 -164 -150 -140', 'none', 4, '#ff7a6b') +
  P('M-44 -266C-18 -252 26 -252 52 -264C44 -284 24 -282 18 -270H-14C-22 -284 -36 -282 -44 -266Z', C.yellow, 6))

const searchlight = (x: number, y: number, tx: number, ty: number, spread: number) =>
  P(`M${n(x - 7)} ${n(y)}L${n(tx - spread)} ${ty}L${n(tx + spread)} ${ty}L${n(x + 7)} ${n(y)}Z`, C.paper, 0, I, 'opacity=".2"') +
  P(`M${n(x - 22)} ${n(y + 4)}h44l-8 20h-28Z`, C.navy2, 4) + E(x, y + 3, 20, 7, C.paper, 4)

// Golden hour over the city, composed for whatever box it is given so nothing is stretched or cut.
export function city(w: number, h: number) {
  const narrow = w < 560
  const fig = Math.max(.5, Math.min(1, narrow ? w / 680 : Math.min(h / 640, w / 900)))
  const sunX = w - (narrow ? w * .27 : 202 * fig), sunY = narrow ? h * .57 : h - 340 * fig
  const horizon = h * .7, ledge = h - Math.max(22, 50 * fig), figX = w - (narrow ? w * .25 : 192 * fig)
  const sky = grad([[0, '#1b2a6b'], [.34, '#5b3a8e'], [.56, '#d9485b'], [.74, '#ff8a3d'], [1, '#ffd23f']])
  const sun = Math.min(h, w * .75)
  let out = sky.def + R(0, 0, w, h, sky.fill)
  out += rays(sunX, sunY, Math.max(w, h) * 1.4, 30, '#ffe58a', .16, .42, .05, 120)
  out += O(sunX, sunY, sun * .215, '#ffc23a', 0, I, 'opacity=".55"') + O(sunX, sunY, sun * .172, '#ffe27a', 4) + O(sunX, sunY, sun * .135, '#fff0b0')
  const cloud = (x: number, y: number, s: number, f: string, opacity: number) => G(`translate(${n(x)} ${n(y)}) scale(${Math.round(s * 100) / 100})`,
    P('M0 0H260C262 -18 236 -26 220 -20C214 -50 168 -54 152 -30C140 -58 84 -56 74 -24C54 -40 26 -28 30 -12C14 -14 2 -10 0 0Z', f, 0, I, `opacity="${opacity}"`))
  out += cloud(w * .02, h * .52, h / 640, '#ff9a68', .8) + cloud(w * .5, h * .23, h / 820, '#8a4a92', .7) + cloud(w * .82, h * .6, h / 700, '#ffb457', .9)
  out += searchlight(w * .6, horizon + 40, w * .52, -40, Math.min(70, w * .08))
  const g = rng(7)
  for (let x = -20; x < w;) {
    const bw = 34 + g() * 46, bh = h * (.06 + g() * .17)
    out += building(x, horizon - bh, bw, h - horizon + bh, { f: '#b4527a', win: '#c9657f', lit: '#ffce6a', sw: 0, cw: 5, ch: 7, gx: 7, gy: 9, seed: x | 0, litP: .15 })
    if (g() < .3) out += P(`M${n(x + bw / 2)} ${n(horizon - bh)}v-22`, 'none', 3, '#b4527a')
    x += bw + 2
  }
  for (let x = -10, i = 0; x < w; i++) {
    const bw = 70 + g() * 70, near = Math.abs(x + bw / 2 - sunX) < sun * .2
    const bh = h * (near ? .04 + g() * .05 : .1 + g() * .15)
    out += building(x, horizon + h * .07 - bh, bw, h, { f: '#5a2f6e', sh: '#432257', win: '#3a1d4c', lit: '#ffb23e', cw: 9, ch: 12, gx: 9, gy: 11, seed: i + 3, litP: .22, roof: near ? 1 : [1, 0, 2, 3, 0][i % 5] })
    x += bw + 8 + g() * 18
  }
  const front: [number, number, number, number][] = [[-30, .13, 170, 1], [150, .04, 130, 0], [w * .34, .02, 150, 2], [w * .5, .08, 120, 1], [w - 90, .2, 130, 1]]
  front.forEach(([x, hh, bw, roof], i) => {
    out += building(x, horizon + h * .16 - h * hh, bw, h, { f: '#1c2457', sh: '#121842', win: '#0d1233', sw: 4, cw: 14, ch: 18, gx: 13, gy: 14, seed: i + 11, litP: .24, roof })
  })
  if (!narrow) out += waterTower(215, horizon + h * .08 - 55, h / 640, '#8a3f52', '#62293f') + waterTower(w * .43, horizon + h * .12 - 52, h / 900, '#8a3f52', '#62293f')
  const s = fig
  out += P(`M${n(figX - 190 * s)} ${n(ledge)}H${w + 10}V${h + 10}H${n(figX - 235 * s)}Z`, '#2a2f5c', 5) + R(figX - 200 * s, ledge - 4, w - figX + 220 * s, 18, '#4a5390', 5)
  out += P(`M${n(figX - 200 * s)} ${n(ledge + 34)}H${w}M${n(figX - 140 * s)} ${n(ledge + 14)}v20M${n(figX - 20)} ${n(ledge + 14)}v20M${n(figX + 110 * s)} ${n(ledge + 14)}v20`, 'none', 3)
  return svg(w, h, out + caped(figX, ledge - 4, fig))
}

const roofline = (w: number, h: number, seed: number, colours: [string, string], tall = 46) => {
  const g = rng(seed)
  let out = ''
  for (let x = -10, i = 0; x < w; i++) {
    const bw = 50 + g() * 60, bh = 22 + g() * tall
    out += building(x, h - bh, bw, bh + 10, { f: colours[i % 2], win: '#0b1330', sw: 4, cw: 9, ch: 12, gx: 10, gy: 10, seed: i + 40, litP: .3, roof: i % 3 })
    x += bw + 4
  }
  return out
}

const confetti = (w: number, h: number, count: number, seed: number) => {
  const g = rng(seed)
  let out = ''
  for (let i = 0; i < count; i++) {
    const x = g() * w, y = g() * h, turn = Math.round(g() * 360), c = [C.yellow, C.red, C.paper, C.green][i % 4]
    out += G(`translate(${n(x)} ${n(y)}) rotate(${turn})`, i % 3 ? R(-9, -4, 18, 8, c, 2) : star(0, 0, 9, c, 2))
  }
  return out
}

// The result splash. A win gets the sky burst, a loss a rainy night, a draw a split page.
export function splash(w: number, h: number, outcome: 'win' | 'loss' | 'draw' | 'done') {
  const win = outcome === 'win' || outcome === 'done'
  const sky = grad(win ? [[0, '#1b2a6b'], [.5, '#2f6bff'], [1, '#7fb0ff']] : outcome === 'loss' ? [[0, '#0b1020'], [.6, '#1d2450'], [1, '#4a3a72']] : [[0, '#2a1f55'], [1, '#2a1f55']])
  let out = sky.def + R(0, 0, w, h, sky.fill)
  if (win) out += rays(w * .28, h * .28, Math.hypot(w, h), 34, '#fff', .14, .48) + halftone(0, 0, w * .34, h * .4, I, 15, 5, 0, 0, .3) + halftone(w * .66, h * .5, w * .34, h * .5, I, 15, 5, 1, 1, .3)
  if (outcome === 'win') out += confetti(w, h * .72, Math.round(w * h / 16000), 5)
  if (outcome === 'loss') {
    const g = rng(21)
    let rain = ''
    for (let i = 0; i < Math.min(220, w * h / 6500); i++) rain += `M${n(g() * w * 1.1)} ${n(g() * h)}l-9 26`
    out += O(w * .84, h * .16, 46, C.paper, 5) + O(w * .84 - 18, h * .16 - 10, 38, '#161c40') + P(rain, 'none', 3, '#8fb2ff', 'opacity=".4"') + halftone(0, h * .5, w * .4, h * .5, '#000', 15, 5, 0, 1, .35)
  }
  if (outcome === 'draw') out += P(`M0 0H${n(w * .56)}L${n(w * .4)} ${h}H0Z`, '#4a1c38') + P(`M${n(w * .56)} 0H${w}V${h}H${n(w * .4)}Z`, '#16306b') +
    rays(w / 2, h / 2, Math.hypot(w, h), 28, '#fff', .05, .45) + halftone(0, h * .45, w * .34, h * .55, C.red, 15, 5, 0, 1, .45) + halftone(w * .66, 0, w * .34, h * .55, C.cobalt, 15, 5, 1, 0, .6) +
    P(`M${n(w * .56)} 0L${n(w * .4)} ${h}`, 'none', 10)
  out += roofline(w, h, 12, win ? ['#142445', '#1f3663'] : ['#10183a', '#182250'])
  return svg(w, h, out, { fit: 'xMidYMax slice' })
}

export const burst = () => svg(600, 320, jag(300, 160, 296, 156, 19, C.yellow, 7, 8, .8, 'vector-effect="non-scaling-stroke"') + jag(300, 160, 248, 126, 19, C.paper, 0, 8, .86), { fit: 'none' })
