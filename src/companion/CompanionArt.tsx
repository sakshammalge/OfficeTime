import type { CharacterId, TimerStage } from './dialogue'

export function CompanionArt({ character, stage }: { character: CharacterId; stage: TimerStage }) {
  const bookworm = character === 'mira'
  const trickster = character === 'pip'
  return <svg className={`companion-art companion-${character} pose-${stage}`} viewBox="0 0 220 180" fill="none" aria-hidden="true">
    <ellipse cx="110" cy="166" rx="70" ry="7" fill="currentColor" opacity=".1" />
    <path d="M25 151h172" stroke="currentColor" strokeWidth="4" strokeLinecap="round" opacity=".3" />
    <g className="companion-body">
      {!bookworm && !trickster && <path className="companion-cape" d="M86 89 55 146l56-10 48 10-25-57" fill="#d97876" />}
      <path d="m88 133-3 23h21l4-21 7 21h22l-9-24" fill="#55516c" />
      <path d="M84 91q26-16 51 0l6 45q-33 10-65-1Z" fill="var(--companion-color)" />
      <path d="m90 91 19 14 19-14" stroke="#fff9e9" strokeWidth="7" strokeLinejoin="round" />
      <g className="companion-left-arm"><path d="m83 98-16 25 19 5" stroke="var(--companion-color)" strokeWidth="14" strokeLinecap="round" /><circle cx="87" cy="128" r="7" fill="#f3ceb6" /></g>
      <g className="companion-right-arm"><path d="m134 98 18 24-19 6" stroke="var(--companion-color)" strokeWidth="14" strokeLinecap="round" /><circle cx="132" cy="128" r="7" fill="#f3ceb6" /></g>
      <g className="companion-head">
        <path d={trickster ? 'm72 62-8-29 21 5 13-21 18 17 26-9 5 24 11 15-12 26H77Z' : bookworm ? 'M73 80V52q0-34 37-34 39 0 39 36v40l-17-6-10-47-39 49Z' : 'M73 70q-10-36 19-46l14-11 13 13 23-5 12 20-7 39Z'} fill={bookworm ? '#626080' : trickster ? '#bd795c' : '#456776'} />
        {bookworm && <path d="M79 72q-17 19-10 38l15-9m53-29q22 17 14 39l-15-9" fill="#626080" />}
        <ellipse cx="110" cy="61" rx="33" ry="35" fill="#f3ceb6" />
        <path d={bookworm ? 'M76 58q-3-38 34-37 34 1 36 34l-22-17-10 18-7-21-19 22Z' : trickster ? 'm77 53 7-25 23-4 30 9 10 24-25-12 5 14-24-20-10 17Z' : 'm77 51 10-24 34-4 22 17 3 14-29-16-3 13-11-16-7 16Z'} fill={bookworm ? '#626080' : trickster ? '#bd795c' : '#456776'} />
        <g className="companion-eyes" stroke="#39394d" strokeWidth="3" strokeLinecap="round">
          <path d="M96 62v5m28-5v5" />
        </g>
        <g className="companion-sleep-eyes" stroke="#39394d" strokeWidth="2" strokeLinecap="round"><path d="m92 65 7 2 5-3m14 0 6 3 6-2" /></g>
        {bookworm && <g stroke="#4d4a65" strokeWidth="2"><rect x="87" y="58" width="18" height="16" rx="6" /><rect x="116" y="58" width="18" height="16" rx="6" /><path d="M105 64h11" /></g>}
        <path d="M104 79q6 5 12-1" stroke="#a76564" strokeWidth="2" strokeLinecap="round" />
        <ellipse cx="87" cy="76" rx="6" ry="3" fill="#eaa497" opacity=".6" /><ellipse cx="134" cy="76" rx="6" ry="3" fill="#eaa497" opacity=".6" />
        {trickster && <><path d="m132 32 19 9-16 4" stroke="#e9b46b" strokeWidth="5" strokeLinejoin="round" /><path d="m76 56-13 9 15 4" fill="#bd795c" /></>}
        {!bookworm && !trickster && <><path d="M77 50q31-10 66 0" stroke="#f0cf84" strokeWidth="5" /><path d="m110 39 3 7 8 1-6 5 1 8-6-4-7 4 2-8-6-5 8-1Z" fill="#f0cf84" /></>}
      </g>
      <g className="companion-prop">
        {bookworm ? <><path d="m81 113 29 6 28-6v29l-28 6-29-6Z" fill="#7c739d" stroke="#eee1c5" strokeWidth="2" /><path d="M110 119v28m-21-25 14 3m14 0 13-3m-41 8 14 3m14 0 13-3" stroke="#eee1c5" strokeWidth="2" /></> :
          trickster ? <><path d="m79 121 50-7 8 30-50 7Z" fill="#f6e5c4" /><path d="m95 133 5-7 5 7 8-5 6 9" stroke="#b48bba" strokeWidth="2" /><path d="m135 106-11 30" stroke="#f0cf84" strokeWidth="5" strokeLinecap="round" /></> :
            <path d="m111 114 4 8 10 1-7 7 1 9-8-4-8 4 2-9-7-7 10-1Z" fill="#f6dc94" />}
      </g>
    </g>
    <g className="companion-bag"><rect x="155" y="116" width="36" height="36" rx="7" fill="#ab856e" /><path d="M166 116v-9h13v9m-18 17h23" stroke="#f5d6b3" strokeWidth="3" /></g>
    <g className="companion-cheer" stroke="var(--companion-color)" strokeWidth="3" strokeLinecap="round"><path d="m45 71-9-5m13-8-2-10m119 18 9-5m-10-7 3-10m-9 36 10 2" /></g>
    <g className="companion-nap" fill="var(--companion-color)" fontFamily="Georgia, serif"><text x="153" y="48" fontSize="16">z</text><text x="168" y="34" fontSize="21">z</text></g>
  </svg>
}
