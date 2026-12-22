import { Art } from '../Art'

const rect = (x: number, y: number, w: number, h: number, fill: string, r = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`
const mark = `<svg viewBox="0 0 32 32">${rect(1, 4, 30, 26, '#245a8c', 5)}${rect(4, 8, 11, 18, '#fff', 2)}${rect(17, 8, 11, 18, '#fff', 2)}<path d="M4 17H28" stroke="#245a8c" stroke-width="1.6"/>${rect(8, 2, 3, 6, '#c0392b', 1)}${rect(21, 2, 3, 6, '#c0392b', 1)}</svg>`

export function Logo() {
  return <span className="logo"><Art className="logo-mark" svg={mark} /><span className="logo-word">Office Sidequests</span></span>
}
