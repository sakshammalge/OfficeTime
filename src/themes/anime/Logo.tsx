import { Art } from '../Art'

const petal = 'M0 0 C-7 -4 -8 -12 -3.5 -14 L0 -11.5 L3.5 -14 C8 -12 7 -4 0 0 Z'
const flower = [0, 72, 144, 216, 288].map(angle => `<path transform="rotate(${angle})" d="${petal}" fill="#ff9dc6"/>`).join('')
const mark = `<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="16" fill="#2c2654"/><path d="M20 6 A11 11 0 1 0 27 21 A9 9 0 0 1 20 6Z" fill="#ffd58a"/><g transform="translate(21.5 12) scale(.42)">${flower}<circle r="3.2" fill="#ffd58a"/><circle r="1.4" fill="#c4487a"/></g></svg>`

export function Logo() {
  return <span className="logo"><Art className="logo-mark" svg={mark} /><span className="logo-word">Office Sidequests</span></span>
}
