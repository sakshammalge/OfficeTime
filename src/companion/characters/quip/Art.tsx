import { ink } from '../palette'
import './motion.css'

/** Freelance hero with a lot to say: scooter helmet, endless scarf, emergency duck. */
export function Quip() {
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
