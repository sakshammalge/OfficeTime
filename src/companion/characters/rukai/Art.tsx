import { skin, shade, ink } from '../palette'
import './motion.css'

/** Overconfident star mage: side ponytail, gold-trimmed plum coat, a star on call. */
export function Rukai() {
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
