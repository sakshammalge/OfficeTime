import { shade, skin } from '../palette'
import './motion.css'

export function MichaelScott() {
  return <g className="companion-body">
    <path d="M94 129h15l-2 18H91Zm20 0h15l5 18h-16Z" fill="#333b43" />
    <path d="M91 140h17v12H81q1-8 10-9Zm26 0h16q9 2 9 9h-24Z" fill="#473d38" />
    <path d="M87 91q24-10 48 0 13 12 12 34-1 16-14 17H85q-12-2-13-17-1-22 15-34Z" fill="#333b43" />
    <path d="M96 91h29l-4 50h-22Z" fill="#f4f0e5" />
    <path d="m110 94-5 8 7 6-5 7 7 26h4l6-26-7-7 6-8Z" fill="#a9444b" />
    <path d="m112 106 5 3-4 4 5 4-3 10" fill="none" stroke="#e1b96a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <g className="companion-right-arm">
      <path d="m136 103 17 19" stroke="#333b43" strokeWidth="14" strokeLinecap="round" />
      <path d="m151 120 11 8" stroke={shade} strokeWidth="8" strokeLinecap="round" />
      <path d="m151 120 11 8" stroke={skin} strokeWidth="6" strokeLinecap="round" />
    </g>
    <g className="companion-head">
      <path d="M77 56q0-38 35-38t35 38q0 33-35 38T77 56Z" fill={skin} />
      <path d="M79 48q0-29 31-30 27-1 36 25-12-8-25-8-17-1-27 8l-2-9q-5 6-6 16Z" fill="#4c4037" />
      <path d="M87 57q8-6 17 0m17 0q8-6 17 0" stroke="#fff" strokeWidth="9" strokeLinecap="round" />
      <g className="companion-eyes" fill="#55758c"><circle cx="97" cy="58" r="2.5" /><circle cx="126" cy="58" r="2.5" /></g>
      <path className="companion-brow" d="M88 47q8-5 16-1m20 0q8-4 16 1" stroke="#473d38" strokeWidth="3" strokeLinecap="round" />
      <path d="M99 77q12 9 25 0" stroke="#a35454" strokeWidth="3" strokeLinecap="round" />
      <path d="M109 70q4-3 8 0" stroke="#cf8e72" strokeWidth="2" strokeLinecap="round" />
    </g>
    <g className="companion-left-arm">
      <path d="m87 103-18 22 10 7" stroke="#333b43" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" />
      <g className="companion-prop">
        <path d="M55 106h25v31H55q-4 0-4-4v-23q0-4 4-4Z" fill="#f5f2e9" stroke="#c5c6c1" strokeWidth="2" />
        <path d="M80 112h6q8 0 8 8v3q0 8-8 8h-6" fill="none" stroke="#d7d8d4" strokeWidth="4" />
        <ellipse cx="67.5" cy="109" rx="10.5" ry="2.5" fill="#5a4539" />
        <path d="M54 118h26" stroke="#47738a" strokeWidth="2" />
        <text x="65.5" y="125" textAnchor="middle" fill="#303840" fontFamily="Arial, sans-serif" fontSize="3.2" fontWeight="700">WORLD'S BEST</text>
        <text x="65.5" y="131" textAnchor="middle" fill="#303840" fontFamily="Arial, sans-serif" fontSize="4.5" fontWeight="700">BOSS</text>
      </g>
    </g>
  </g>
}