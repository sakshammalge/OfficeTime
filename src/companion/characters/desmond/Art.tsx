import { skin, shade, ink } from '../palette'
import './motion.css'

/** Needy, well-meaning boss: cardigan, tropical bow tie, a gold star he awarded himself. */
export function Desmond() {
  return <g className="companion-body">
    <path d="M91 132h17l-2 16H92Zm23 0h17l-1 16h-14Z" fill="#6d5752" />
    <path d="M93 142h13v10H83q0-8 10-10Zm23 0h13q10 2 10 10h-23Z" fill="#9a5b36" />
    <path d="M89 87q22-8 45 0 17 17 15 40-2 15-13 16H87q-11-1-13-16-2-23 15-40Z" fill="#d49a2a" />
    <path d="M97 85h29q2 30-7 57h-15q-10-27-7-57Z" fill="#e3f1ea" />
    <path d="M97 87q1 27 12 39l-3 17m20-56q-1 27-12 39" stroke="#aa761b" strokeWidth="4" strokeLinecap="round" />
    <g fill="#7a5214"><circle cx="112" cy="132" r="3" /><circle cx="111" cy="141" r="3" /></g>
    <path d="m81 126 13 3m35 0 13-3" stroke="#aa761b" strokeWidth="4" strokeLinecap="round" />
    <g className="companion-right-arm">
      <path d="m136 101 17 22" stroke="#e2ab3b" strokeWidth="14" strokeLinecap="round" />
      <path d="m147 123 12-9" stroke="#aa761b" strokeWidth="4" strokeLinecap="round" />
      <path d="m159 130 13 6" stroke={shade} strokeWidth="8.500" strokeLinecap="round" />
      <path d="m159 130 13 6" stroke={skin} strokeWidth="6" strokeLinecap="round" />
      <circle cx="156" cy="128" r="8" fill={skin} stroke={shade} strokeWidth="1.500" />
      <path d="m155 123 9 1" stroke={shade} strokeWidth="2.500" strokeLinecap="round" />
    </g>
    <g className="companion-head">
      <g fill="#d96f2b">
        <circle cx="78" cy="49" r="11" /><circle cx="73" cy="62" r="11" /><circle cx="78" cy="74" r="8" />
        <circle cx="144" cy="49" r="11" /><circle cx="149" cy="62" r="11" /><circle cx="144" cy="74" r="8" />
      </g>
      <path d="M75 56c0-25 16-39 36-39s36 14 36 39c0 24-17 38-36 38S75 80 75 56Z" fill={skin} />
      <path d="M101 20c-6-8 4-14 7-7 1-9 13-7 9 1 7-4 12 4 4 8" stroke="#d96f2b" strokeWidth="4.500" strokeLinecap="round" />
      <g fill="#d96f2b"><circle cx="83" cy="36" r="8" /><circle cx="78" cy="45" r="7" /><circle cx="139" cy="36" r="8" /><circle cx="144" cy="45" r="7" /></g>
      <path d="M95 26q7-5 14-5" stroke="#fde6d0" strokeWidth="4" strokeLinecap="round" />
      <path className="companion-brow" d="M89 41q8-7 15-2m15 0q8-5 15 2" stroke="#b9551b" strokeWidth="4.500" strokeLinecap="round" />
      <g fill="#fff" fillOpacity=".45" stroke="#57352a" strokeWidth="3.500">
        <circle cx="96" cy="57" r="12" /><circle cx="126" cy="57" r="12" />
        <path d="M108 55q3-4 6 0M84 55l-8-3m62 3 8-3" fill="none" strokeLinecap="round" />
      </g>
      <g className="companion-eyes" fill={ink}>
        <circle cx="97" cy="58" r="4" /><circle cx="125" cy="58" r="4" />
        <g fill="#fff"><circle cx="98.500" cy="56.500" r="1.500" /><circle cx="126.500" cy="56.500" r="1.500" /></g>
      </g>
      <path className="companion-glint" d="m91 54 6-6m24 6 6-6" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      <path d="M99 77h24q-2 13-12 13t-12-13Z" fill="#83343c" />
      <path d="M103 78h16v4h-16Z" fill="#fff8ea" />
      <path d="M111 70q10-7 18 1 5 6 11 1-3 13-15 11-9-1-14-5-5 4-14 5-12 2-15-11 6 5 11-1 8-8 18-1Z" fill="#c45d1f" />
      <ellipse cx="111" cy="69" rx="6.500" ry="5" fill="#eeac8e" />
      <ellipse cx="85" cy="72" rx="5" ry="3" fill="#ea9a8c" opacity=".7" /><ellipse cx="138" cy="72" rx="5" ry="3" fill="#ea9a8c" opacity=".7" />
    </g>
    <g className="companion-bowtie">
      <path d="M111 99 88 89q-5 11 0 21Zm0 0 23-10q5 11 0 21Z" fill="#12a5a0" stroke="#12a5a0" strokeWidth="3" strokeLinejoin="round" />
      <g fill="#ff5d8f"><circle cx="93" cy="96" r="4" /><circle cx="128" cy="103" r="4" /></g>
      <g fill="#ffd84d"><circle cx="100" cy="103" r="3" /><circle cx="122" cy="95" r="3" /><circle cx="93" cy="96" r="1.500" /><circle cx="128" cy="103" r="1.500" /></g>
      <rect x="105" y="93" width="12" height="13" rx="4" fill="#ff5d8f" />
    </g>
    <g className="companion-left-arm">
      <path d="m87 102-18 22 13 8" stroke="#e2ab3b" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" />
      <g className="companion-prop">
        <path d="m51 101 37-5 6 43-37 5Z" fill="#a8683d" stroke="#a8683d" strokeWidth="4" strokeLinejoin="round" />
        <path d="m55 106 30-4 5 35-30 4Z" fill="#fffaf0" />
        <path d="m63 101-1-6 14-2 1 6Z" fill="#aab4bd" stroke="#aab4bd" strokeWidth="3" strokeLinejoin="round" />
        <path d="m62 126 18-2.500m-17 9 12-1.700" stroke="#8795a5" strokeWidth="2.500" strokeLinecap="round" />
        <path d="m70 106 2.700 5.300 5.800.400-4.400 3.900 1.400 5.700-5-3.100-5 3.100 1.400-5.700-4.400-3.900 5.800-.400Z" fill="#f4b81f" stroke="#c98a08" strokeWidth="1.500" strokeLinejoin="round" />
      </g>
      <circle cx="87" cy="134" r="8" fill={skin} stroke={shade} strokeWidth="1.500" />
    </g>
  </g>
}
