import type { CharacterId, TimerStage } from './dialogue'

const skin = '#f6cfae'
const shade = '#cf9275'
const ink = '#33263f'

/** Overconfident star mage: side ponytail, gold-trimmed plum coat, a star on call. */
function Rukai() {
  return <g className="companion-body">
    <g className="companion-hair">
      <path d="M130 25c22-14 46-3 47 20 1 17-10 27-7 42 2 10 8 14 14 14-7 12-28 11-35-3-9-17 4-30-1-43-3-10-9-13-19-12Z" fill="#1d6a70" />
      <path d="M141 27c17-4 27 7 26 21-1 15-10 24-6 40 2 8 7 12 12 14-12 1-20-8-21-20-1-15 8-24 5-37-2-9-8-15-16-18Z" fill="#f2c14e" />
      <path d="M170 41c5 18-11 31-6 48" stroke="#35999a" strokeWidth="4" strokeLinecap="round" />
    </g>
    <path d="M75 61c-4-30 12-47 36-47s39 16 35 49l-3 32c-8 5-15 4-19 1H92c-6 5-14 3-20-2 6-9 5-20 3-33Z" fill="#1d6a70" />
    <path d="M97 128h11l-2 20H94Zm18 0h11l4 20h-12Z" fill="#3d2d52" />
    <path d="M94 140h13l-1 12H87q0-7 7-8Zm23 0h13l1 4q7 1 7 8h-20Z" fill="#8d5a86" />
    <path d="M92 90h39q6 22 9 32l11 22q-18 4-30-5l-9-16-9 16q-13 9-30 4l11-21q3-11 8-32Z" fill="#8a3f7d" />
    <path d="M112 118 100 140q-4 3-8 4l10-28Zm0 0 12 22q4 3 8 3l-10-27Z" fill="#6b2d63" />
    <path d="m101 92 11 26 11-26Z" fill="#f7e9d2" />
    <path d="M91 115q21 6 42 0" stroke="#f2c14e" strokeWidth="5" />
    <path d="m73 144q14 3 28-4m22-1q12 8 27 4" stroke="#f2c14e" strokeWidth="3" strokeLinecap="round" />
    <g className="companion-right-arm">
      <path d="m129 98 24 15-19 12" stroke="#a04c91" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />
      <path d="m140 116-3 11" stroke="#f2c14e" strokeWidth="4" strokeLinecap="round" />
      <circle cx="132" cy="124" r="7" fill={skin} stroke={shade} strokeWidth="1.500" />
    </g>
    <path d="m99 88-27-4 10 27 30 8-9-24Zm26 0 27-4-10 27-30 8 9-24Z" fill="#a04c91" stroke="#f2c14e" strokeWidth="3.5" strokeLinejoin="round" />
    <g className="companion-left-arm">
      <path d="m89 101-19 16-18-15" stroke="#a04c91" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />
      <path d="m62 104-9 10" stroke="#f2c14e" strokeWidth="4" strokeLinecap="round" />
      <path d="M38 93q3 12 14 10 9-1 10-9l-6 2q-8 2-18-3Z" fill={skin} stroke={shade} strokeWidth="2" strokeLinejoin="round" />
    </g>
    <g className="companion-head">
      <path d="M78 55c0-22 14-34 32-34s33 12 33 34c0 24-19 37-33 37S78 79 78 55Z" fill={skin} />
      <path d="M75 70c-7-34 8-57 36-57 24 0 38 16 35 44-12-4-20-12-24-23-7 14-22 23-37 23-1 6-4 11-10 13Z" fill="#1d6a70" />
      <path d="M122 34q-9 17-33 22 20-12 24-33Z" fill="#f2c14e" />
      <path d="M87 30q8-10 20-11" stroke="#35999a" strokeWidth="4" strokeLinecap="round" />
      <path d="m133 18 14 6-6 14-13-9Z" fill="#f2c14e" stroke="#f2c14e" strokeWidth="3" strokeLinejoin="round" />
      <path d="m89 55 15 2m16-4q8-7 15-2" stroke="#174f57" strokeWidth="3.5" strokeLinecap="round" />
      <g className="companion-eyes">
        <g>
          <path d="M91 65h13q0 9-6.500 9T91 65Z" fill="#e59a1f" />
          <circle cx="98.500" cy="68" r="2.800" fill={ink} />
          <path d="M87 63q9 2 19 1.500" stroke={ink} strokeWidth="4" strokeLinecap="round" />
        </g>
        <g className="companion-open-eye">
          <path d="M119 65h13q0 9-6.500 9t-6.500-9Z" fill="#e59a1f" />
          <circle cx="126.500" cy="68" r="2.800" fill={ink} />
          <path d="M117 64.500q10 .500 19-2.500" stroke={ink} strokeWidth="4" strokeLinecap="round" />
        </g>
        <path className="companion-wink" d="M118 68q8-8 16-1" stroke={ink} strokeWidth="4" strokeLinecap="round" />
      </g>
      <path d="M100 79q13 2 25-6-4 13-14 12-8-1-11-6Z" fill="#fff8ea" stroke="#8f3f4e" strokeWidth="2.500" strokeLinejoin="round" />
      <ellipse cx="88" cy="75" rx="5" ry="3" fill="#ea9a8c" opacity=".6" /><ellipse cx="135" cy="73" rx="5" ry="3" fill="#ea9a8c" opacity=".6" />
    </g>
    <g className="companion-prop">
      <g className="companion-star">
        <circle cx="49" cy="70" r="18" fill="#f2c14e" opacity=".2" />
        <path d="m49 55 4.400 9.400 10.300 1.300-7.600 7 2 10.200-9.100-5.100-9.100 5.100 2-10.200-7.600-7 10.300-1.300Z" fill="#ffd35a" stroke="#d99418" strokeWidth="2.500" strokeLinejoin="round" />
        <circle cx="47" cy="68" r="2.500" fill="#fff8dc" />
      </g>
    </g>
  </g>
}

/** Freelance hero with a lot to say: scooter helmet, endless scarf, emergency duck. */
function Quip() {
  return <g className="companion-body">
    <path d="M95 126h14l-3 20H91Zm19 0h14l5 20h-15Z" fill="#17666a" />
    <path d="M91 139h16v13H82q0-9 9-10Zm26 0h16v3q9 1 9 10h-25Z" fill="#e8762f" />
    <path d="M82 151h25m10 0h25" stroke="#fbeed2" strokeWidth="3" strokeLinecap="round" />
    <path d="M94 89h35q9 7 8 25l-4 18q-21 9-43 0l-4-18q-1-18 8-25Z" fill="#228c87" />
    <path d="m93 105 19 13 19-13" stroke="#fbeed2" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M91 128q21 6 42 0" stroke="#145256" strokeWidth="5" />
    <g className="companion-scarf">
      <path d="M97 89C78 80 67 97 45 84l-8 17c24 15 39-4 62 6Z" fill="#e4568a" />
      <path d="m78 89-5 17m-14-15-9 14" stroke="#fbeed2" strokeWidth="6" />
      <path d="m38 99-7 3m10-10-8 1m11-9-6-2" stroke="#e4568a" strokeWidth="3" strokeLinecap="round" />
    </g>
    <path d="M90 87q22 9 44 0 8 8 1 14-23 10-46 0-7-6 1-14Z" fill="#e4568a" />
    <path d="m105 93-3 13m21-14 2 13" stroke="#fbeed2" strokeWidth="5" />
    <g className="companion-head">
      <g className="companion-antenna">
        <path d="M127 24q2-10 12-14" stroke="#a9bfc0" strokeWidth="4" strokeLinecap="round" />
        <circle cx="142" cy="10" r="7" fill="#ffd35a" />
      </g>
      <path d="M71 61c0-27 16-43 40-43s41 16 41 43c0 19-8 32-20 35H91c-12-3-20-16-20-35Z" fill="#f28a35" />
      <path d="M97 21q9-4 19-2l-2 25H95Z" fill="#fbeed2" />
      <path d="M82 36q6-9 13-12" stroke="#ffb66b" strokeWidth="4" strokeLinecap="round" />
      <rect x="75" y="43" width="73" height="35" rx="16" fill="#103a43" stroke="#c85a1f" strokeWidth="3.500" />
      <path d="M82 55q2-6 9-7" stroke="#6fb2b4" strokeWidth="3" strokeLinecap="round" />
      <g className="companion-eyes">
        <g className="companion-open-eye" fill="#fff4d6">
          <rect x="92" y="52" width="12" height="17" rx="6" />
          <path d="M119 64q0-9 7-9t7 9q-7 4-14 0Z" />
        </g>
        <path className="companion-wink" d="M91 64q7-13 14 0m14 0q7-13 14 0" stroke="#fff4d6" strokeWidth="5" strokeLinecap="round" />
      </g>
      <path d="M101 85q12 6 23-3" stroke="#a84a18" strokeWidth="4" strokeLinecap="round" />
      <circle cx="73.500" cy="65" r="7" fill="#228c87" /><circle cx="149.500" cy="65" r="7" fill="#228c87" />
    </g>
    <g className="companion-right-arm">
      <path d="m131 100 24 18" stroke="#2aa09a" strokeWidth="13" strokeLinecap="round" />
      <path d="m148 107-7 11" stroke="#fbeed2" strokeWidth="4" strokeLinecap="round" />
      <path d="M154 112q8-5 13 1l5-1q5 4-1 8 3 11-8 13-12 1-13-10Z" fill="#e8762f" stroke="#e8762f" strokeWidth="3" strokeLinejoin="round" />
    </g>
    <g className="companion-left-arm">
      <path d="m91 101-19 23 6 4" stroke="#2aa09a" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />
      <g className="companion-prop">
        <path d="M55 120q-2-16 12-16t11 14q14 1 21-7 5 24-17 25-25 2-27-16Z" fill="#ffd84d" stroke="#c99212" strokeWidth="2.500" strokeLinejoin="round" />
        <path d="m57 112-12 2q3 9 13 5Z" fill="#ee7a2b" />
        <circle cx="65" cy="112" r="2.600" fill={ink} />
        <path d="M75 126q8 4 15-2" stroke="#c99212" strokeWidth="2.500" strokeLinecap="round" />
      </g>
      <path d="M68 133q2-9 12-9t12 8q-1 9-12 9t-12-8Z" fill="#e8762f" />
      <path d="M76 132v7m8-7v7" stroke="#b8541c" strokeWidth="2" strokeLinecap="round" />
    </g>
  </g>
}

/** Needy, well-meaning boss: cardigan, tropical bow tie, a gold star he awarded himself. */
function Desmond() {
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

const characterArt = { rukai: Rukai, quip: Quip, desmond: Desmond }

export function CompanionArt({ character, stage }: { character: CharacterId; stage: TimerStage }) {
  const Character = characterArt[character]
  return <svg className={`companion-art companion-${character} pose-${stage}`} viewBox="0 0 220 180" fill="none" aria-hidden="true">
    <ellipse className="companion-shadow" cx="110" cy="164" rx="70" ry="7" fill="currentColor" opacity=".14" />
    <path d="M25 154h175" stroke="currentColor" strokeWidth="4" strokeLinecap="round" opacity=".3" />
    <Character />
    <g className="companion-bag">
      <path d="M175 126v-8q0-4 4-4h8q4 0 4 4v8" stroke="#c99a72" strokeWidth="4" />
      <rect x="164" y="123" width="38" height="30" rx="8" fill="#a9765a" />
      <path d="M164 135h38" stroke="#f5d6b3" strokeWidth="3" /><rect x="178" y="131" width="10" height="9" rx="3" fill="#f5d6b3" />
    </g>
    <g className="companion-cheer" stroke="var(--companion-color)" strokeWidth="4" strokeLinecap="round">
      <path d="m52 39-11-7m21-6-4-12M28 57l-11-2m168-28 10-10m-4 27 13-3m-15 17 12 5" />
    </g>
  </svg>
}
