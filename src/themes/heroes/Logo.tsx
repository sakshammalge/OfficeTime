import { Art } from '../Art'

const mark = '<svg viewBox="0 0 44 44"><path d="M4 6L40 3L38 38L7 41Z" fill="#ffd23f" stroke="#0b1020" stroke-width="3" stroke-linejoin="round"/><path d="M25 7L13 24H21L17 37L31 19H23Z" fill="#e5383b" stroke="#0b1020" stroke-width="3" stroke-linejoin="round"/></svg>'

export function Logo() {
  return <span className="logo"><Art className="logo-mark" svg={mark} /><span className="logo-word">Office <b>Sidequests</b></span></span>
}
