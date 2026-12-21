export function Logo() {
  return <svg viewBox="0 0 40 40" fill="none" aria-hidden="true"><rect x="2" y="2" width="36" height="36" rx="12" fill="currentColor"/><path d="M13 11h14M13 29h14M15 12c0 5 2 6 5 8-3 2-5 3-5 8m10-16c0 5-2 6-5 8 3 2 5 3 5 8" stroke="#181522" strokeWidth="2.5" strokeLinecap="round"/></svg>
}

export function Scene({ theme }: { theme: string }) {
  if (theme === 'office') return <svg className="scene" viewBox="0 0 480 340" fill="none" aria-hidden="true">
    <rect x="187" y="33" width="216" height="197" rx="8" fill="#b9c9b0" stroke="#718267" strokeWidth="6"/>
    <path d="M296 36v190M190 134h210" stroke="#e8e8d6" strokeWidth="6"/>
    <circle cx="349" cy="82" r="25" fill="#f3d9a1"/>
    <path d="m193 187 49-33 47 28 46-24 65 34v34H193v-39Z" fill="#8ca184"/>
    <rect x="131" y="246" width="314" height="12" rx="5" fill="#927a5e"/>
    <path d="m156 258-8 65m264-65 8 65" stroke="#7f735d" strokeWidth="9"/>
    <rect x="219" y="177" width="103" height="64" rx="6" fill="#6c7d68"/><rect x="226" y="184" width="89" height="49" rx="3" fill="#d9e2c9"/>
    <path d="M210 242h120" stroke="#56694f" strokeWidth="6" strokeLinecap="round"/>
    <path d="M344 217h27v22a6 6 0 0 1-6 6h-15a6 6 0 0 1-6-6v-22Z" fill="#dcae84"/><path d="M371 221c17-3 15 18 0 14" stroke="#b18661" strokeWidth="5"/>
    <path d="M352 204c-8-10 10-10 3-20" stroke="#8f9c86" strokeWidth="3" strokeLinecap="round"/>
    <path d="M172 222v-46m1 22c-25-3-31-18-22-21 17-3 23 10 22 21Zm0-12c3-26 21-33 23-22 2 14-9 22-23 22Z" fill="#6f8d60" stroke="#6f8d60" strokeWidth="3"/>
    <path d="M154 220h36l-5 24h-26l-5-24Z" fill="#b98f73"/><path d="m107 117 3 6 6 3-6 3-3 6-3-6-6-3 6-3Z" fill="#78876b"/>
    <ellipse cx="288" cy="332" rx="145" ry="5" fill="#75816b" opacity=".17"/>
  </svg>
  if (theme === 'heroes') return <svg className="scene" viewBox="0 0 480 340" fill="none" aria-hidden="true">
    <circle cx="322" cy="108" r="74" fill="#f0c983" opacity=".85"/><circle cx="322" cy="108" r="88" stroke="#f0c983" strokeOpacity=".2"/>
    <path d="M115 291V180h34v-34h32v145m-3 0V119h45v172m0 0V203h34v-24h25v112m0 0V151h36v-28h14v168m0 0V197h38v-30h32v124m0 0V223h38v68" fill="#263e59" stroke="#4c6380" strokeWidth="2"/>
    <path d="M200 119V87m-8 17h17" stroke="#8292a5" strokeWidth="3"/><g fill="#e1c281" opacity=".7"><path d="M124 197h7v10h-7zm16 0h7v10h-7zm51-62h8v13h-8zm15 0h8v13h-8zm-15 26h8v13h-8zm15 0h8v13h-8zm88 11h7v12h-7zm16 0h7v12h-7zm44 42h7v11h-7zm16 0h7v11h-7zm-237 12h7v10h-7zm10 24h7v10h-7z"/></g>
    <path d="m309 59 44 14-7 52-37 34-37-34-7-52 44-14Z" fill="#ffd376" stroke="#fae6b3" strokeWidth="3"/>
    <path d="m317 78-29 34h22l-7 28 30-39h-22l6-23Z" fill="#2a405a"/>
    <path d="M104 299h338" stroke="#7d8a9b" strokeOpacity=".5" strokeWidth="3" strokeLinecap="round"/>
    <path d="m154 63 3 7 7 3-7 3-3 7-3-7-7-3 7-3Zm254 54 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="#f6db9c"/>
    <path d="m123 111 36-21m226 69 37-21" stroke="#8292a5" strokeOpacity=".3" strokeWidth="2"/>
  </svg>
  return <svg className="scene" viewBox="0 0 480 340" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="moon" x2="1" y2="1"><stop stopColor="#ffecc3"/><stop offset="1" stopColor="#f5a8bd"/></linearGradient>
      <linearGradient id="mount" x2="0" y2="1"><stop stopColor="#b697db"/><stop offset="1" stopColor="#49415e"/></linearGradient>
      <linearGradient id="island" x2="0" y2="1"><stop stopColor="#5c5773"/><stop offset="1" stopColor="#302943"/></linearGradient>
    </defs>
    <circle cx="314" cy="104" r="65" fill="url(#moon)"/>
    <circle cx="314" cy="104" r="81" stroke="#f6c3d6" strokeOpacity=".13"/>
    <circle cx="314" cy="104" r="98" stroke="#f6c3d6" strokeOpacity=".07"/>
    <g fill="#e1cbed"><circle cx="136" cy="55" r="2"/><circle cx="419" cy="48" r="2"/><circle cx="210" cy="35" r="1.5"/><circle cx="448" cy="154" r="2"/><circle cx="172" cy="123" r="1.5"/><circle cx="255" cy="76" r="1"/><circle cx="93" cy="105" r="1.5"/></g>
    <path d="m148 83 3 7 7 3-7 3-3 7-3-7-7-3 7-3ZM405 114l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="#eaccf1"/>
    <path d="m62 250 89-99 52 59 59-88 105 122 48-40 65 67H62Z" fill="#746185" opacity=".4"/>
    <path d="m181 192 81-70 77 94-59-33-19-24-24 23-19-2-37 12Z" fill="url(#mount)" opacity=".55"/>
    <path d="M113 257c83-33 203-31 305-5l-41 31-115 30-102-24-47-32Z" fill="url(#island)"/>
    <path d="m160 284 47 4 54 25-35-5-66-24Zm114 26 63-17-35 33-28-16Z" fill="#242034"/>
    <ellipse cx="265" cy="252" rx="152" ry="25" fill="#727779"/>
    <ellipse cx="265" cy="249" rx="145" ry="20" fill="#8d9390"/>
    <path d="M214 251c17-11 38-15 58-12l-8 9-28 11-22-8Z" fill="#c7b5af"/>
    <path d="M250 162v81m83-81v81" stroke="#493a48" strokeWidth="12"/>
    <path d="M250 165v77m83-77v77" stroke="#d1a09c" strokeWidth="8"/>
    <path d="M232 162h118v11H232zM228 153c38 7 87 7 126 0l-5 11H233l-5-11Z" fill="#e6b0a7"/>
    <path d="M240 191h102" stroke="#bc8186" strokeWidth="7"/>
    <path d="M278 172v19m26-19v19" stroke="#dab19e" strokeWidth="4"/>
    <path d="M291 177v26" stroke="#eacb9e" strokeWidth="2"/>
    <path d="m284 204 7-7 7 7-7 8-7-8Z" fill="#ead2b1"/>
    <path d="M163 240c-6-20-4-38 2-57m-1 35-17-15m17-1 15-15" stroke="#4a4155" strokeWidth="6" strokeLinecap="round"/>
    <g fill="#c3a7cb"><ellipse cx="148" cy="197" rx="20" ry="9"/><ellipse cx="176" cy="186" rx="23" ry="11"/><ellipse cx="160" cy="178" rx="20" ry="12"/><ellipse cx="143" cy="183" rx="16" ry="9"/></g>
    <path d="M372 237v-25m-7 3h14m-12-5h10" stroke="#d5b29f" strokeWidth="3"/>
    <path d="m355 261 36-4m-181 6-34-4m52 15 38 3" stroke="#d5c9b9" strokeOpacity=".5" strokeWidth="2" strokeLinecap="round"/>
    <path d="M48 291h69m284-102h43M75 143h44" stroke="#ddbfdd" strokeOpacity=".2" strokeWidth="2" strokeLinecap="round"/>
    <ellipse cx="282" cy="333" rx="100" ry="5" fill="#100f1c" opacity=".25"/>
  </svg>
}

export function GameArt({ kind }: { kind: string }) {
  if (kind === 'poker') return <svg viewBox="0 0 250 112" fill="none" aria-hidden="true"><g transform="translate(70 16) rotate(-10 28 40)"><rect width="56" height="78" rx="8" fill="#f4efe3" stroke="#8d8a9a"/><text x="10" y="24" fill="#1b1a22" fontSize="20" fontWeight="800">A</text><text x="28" y="60" textAnchor="middle" fill="#1b1a22" fontSize="34">{'\u2660'}</text></g><g transform="translate(116 12) rotate(9 28 40)"><rect width="56" height="78" rx="8" fill="#f4efe3" stroke="#8d8a9a"/><text x="10" y="24" fill="#b3261e" fontSize="20" fontWeight="800">K</text><text x="28" y="60" textAnchor="middle" fill="#b3261e" fontSize="34">{'\u2665'}</text></g><circle cx="60" cy="88" r="11" fill="#d5b565" stroke="#fff3c4" strokeWidth="2" strokeDasharray="5 4"/><circle cx="188" cy="84" r="11" fill="#8379a6" stroke="#e8e2f8" strokeWidth="2" strokeDasharray="5 4"/><circle cx="199" cy="90" r="11" fill="#688f9e" stroke="#e8e2f8" strokeWidth="2" strokeDasharray="5 4"/></svg>
  if (kind === 'hangman') return <svg viewBox="0 0 250 112" fill="none" aria-hidden="true"><path d="M56 92h66M73 92V18h57v14" stroke="#bea9e5" strokeWidth="4" strokeLinecap="round"/><circle cx="130" cy="43" r="10" stroke="#dcc9fa" strokeWidth="3"/><path d="M130 53v24m0-16-13 9m13-9 13 9m-13 7-11 13m11-13 11 13" stroke="#dcc9fa" strokeWidth="3" strokeLinecap="round"/><rect x="162" y="35" width="30" height="35" rx="5" fill="#8379a6"/><path d="m169 59 8-17 8 17m-13-6h10M158 82h36" stroke="#f3efff" strokeWidth="2" strokeLinecap="round"/></svg>
  if (kind === 'battleship') return <svg viewBox="0 0 250 112" fill="none" aria-hidden="true"><path d="m61 65 15 23h104l17-23H61Z" fill="#688f9e"/><path d="M95 65V49h53v16m-30-16V34h20v15" fill="#9abec8"/><path d="M128 34V19m0 1 30 9-30 6" stroke="#c3dce2" strokeWidth="3"/><path d="M48 94q15-9 30 0t30 0 30 0 30 0 30 0" stroke="#86b9c9" strokeWidth="3" strokeLinecap="round"/><circle cx="184" cy="32" r="12" stroke="#d8c8f5" strokeWidth="2"/><path d="M184 15v9m0 16v9m-17-17h9m16 0h9" stroke="#d8c8f5" strokeWidth="2"/></svg>
  if (kind === 'bollywood') return <svg viewBox="0 0 250 112" fill="none" aria-hidden="true"><rect x="61" y="24" width="57" height="73" rx="8" fill="#6a426d" transform="rotate(-8 61 24)"/><rect x="131" y="17" width="57" height="73" rx="8" fill="#c6a36d" transform="rotate(8 131 17)"/><text x="88" y="72" textAnchor="middle" fill="#f3d9fa" fontSize="39" fontFamily="Georgia">?</text><path d="m156 32 5 10 11 2-8 8 2 11-10-5-10 5 2-11-8-8 11-2 5-10Z" fill="#fff0bd"/><path d="m204 30 3 6 6 2-6 2-3 6-2-6-6-2 6-2 2-6Z" fill="#dac293"/></svg>
  if (kind === 'stopwatch') return <svg viewBox="0 0 250 112" fill="none" aria-hidden="true"><circle cx="125" cy="61" r="33" fill="#353047" stroke="#bea9e5" strokeWidth="3"/><path d="M118 16h14m-7 0v11m28 7 6-7m-34 11v23l15 9" stroke="#dcc9fa" strokeWidth="4" strokeLinecap="round"/><circle cx="125" cy="61" r="4" fill="#dcc9fa"/><path d="M125 86v-5m-24-20h5m38 0h5" stroke="#bea9e5" strokeWidth="2" strokeLinecap="round"/></svg>
  if (kind === 'memory') return <svg viewBox="0 0 250 112" aria-hidden="true"><g transform="translate(68 13) rotate(-12 35 42)"><rect width="57" height="78" rx="9" fill="#8b74bf"/><path d="m29 23 14 17-14 17-14-17Z" fill="#d8c8f5"/></g><g transform="translate(122 19) rotate(12 30 39)"><rect width="57" height="78" rx="9" fill="#bba3ed"/><path d="m29 23 14 17-14 17-14-17Z" fill="#5b428c"/></g><circle cx="58" cy="81" r="3" fill="#cabbdf"/></svg>
  if (kind === 'snake') return <svg viewBox="0 0 250 112" aria-hidden="true"><defs><pattern id="grid" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M16 0H0v16" fill="none" stroke="#99c6ad" strokeOpacity=".13"/></pattern></defs><rect x="41" y="8" width="168" height="96" fill="url(#grid)"/><path d="M75 79h42V47h47V30" fill="none" stroke="#9bd1aa" strokeWidth="15" strokeLinejoin="round" strokeLinecap="round"/><circle cx="161" cy="26" r="2" fill="#1e3d2c"/><circle cx="168" cy="26" r="2" fill="#1e3d2c"/><rect x="185" y="70" width="11" height="11" rx="3" fill="#eeb394"/></svg>
  if (kind === '2048') return <svg viewBox="0 0 250 112" aria-hidden="true"><g transform="translate(58 26) rotate(-7 28 28)"><rect width="55" height="55" rx="8" fill="#e7c39b"/><text x="27" y="35" textAnchor="middle" fill="#714c34" fontSize="25" fontWeight="700">2</text></g><g transform="translate(100 16)"><rect width="65" height="65" rx="9" fill="#e6a970"/><text x="32" y="42" textAnchor="middle" fill="#573926" fontSize="30" fontWeight="700">4</text></g><g transform="translate(154 38) rotate(9 26 26)"><rect width="52" height="52" rx="8" fill="#e9b38f"/><text x="26" y="34" textAnchor="middle" fill="#714c34" fontSize="25" fontWeight="700">8</text></g></svg>
  if (kind === 'reaction') return <svg viewBox="0 0 250 112" aria-hidden="true"><circle cx="125" cy="56" r="40" fill="none" stroke="#ded483" strokeOpacity=".14"/><circle cx="125" cy="56" r="29" fill="none" stroke="#ded483" strokeOpacity=".22"/><path d="m132 15-33 47h24l-7 36 36-50h-25l5-33Z" fill="#ddd38a"/><path d="m78 31-9-5m108 60 8 4m-4-61 8-5" stroke="#c6bd83" strokeWidth="3" strokeLinecap="round"/></svg>
  if (kind === 'typing') return <svg viewBox="0 0 250 112" aria-hidden="true"><g transform="translate(58 25) rotate(-4 67 34)"><rect width="136" height="66" rx="9" fill="#8379a6"/><rect x="7" y="7" width="122" height="51" rx="5" fill="#393449"/><text x="20" y="39" fill="#c6b8eb" fontSize="25" fontFamily="monospace">play_</text><path d="M18 48h68" stroke="#6b6284" strokeWidth="2"/></g><circle cx="206" cy="34" r="3" fill="#c1b1e6"/></svg>
  return <svg viewBox="0 0 250 112" fill="none" strokeLinecap="round" aria-hidden="true"><g stroke="#86b9c9" strokeWidth="3"><path d="M106 20v72m38-72v72M76 44h98M76 70h98" opacity=".35"/><path d="m83 24 14 12m0-12L83 36m68 42 14 12m0-12-14 12"/><circle cx="124" cy="57" r="8"/><circle cx="160" cy="30" r="8"/><path d="m84 50 13 13m0-13L84 63"/></g></svg>
}
