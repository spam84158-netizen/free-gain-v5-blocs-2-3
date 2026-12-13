// Logo Free Gain : aigle avec bonnet de Noël, dessiné en SVG (aucune image externe, aucun texte).
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-label="Logo" role="img">
      <defs>
        <linearGradient id="fg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7a4d24" /><stop offset="1" stopColor="#2d1a0b" /></linearGradient>
        <linearGradient id="fg2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7a4d24" /><stop offset="1" stopColor="#2d1a0b" /></linearGradient>
        <linearGradient id="fg3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c98a3c" /><stop offset="1" stopColor="#6e4320" /></linearGradient>
        <linearGradient id="fg4" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c98a3c" /><stop offset="1" stopColor="#6e4320" /></linearGradient>
        <linearGradient id="fg5" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8a5a2b" /><stop offset="1" stopColor="#4a2c12" /></linearGradient>
        <linearGradient id="fg6" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f0c060" /><stop offset="1" stopColor="#c98a3c" /></linearGradient>
        <linearGradient id="fg7" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffd34d" /><stop offset="1" stopColor="#f08a00" /></linearGradient>
        <linearGradient id="fg8" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ff3b3b" /><stop offset="1" stopColor="#b3121a" /></linearGradient>
      </defs>
      <polygon points="44,42 40,35 31,26 17,17 3,9 8,22 0,25 7,32 1,40 10,43 5,52 15,52 12,61 24,56 28,63 37,54 44,50" fill="url(#fg1)" stroke="#f0b23a" strokeWidth=".9" strokeLinejoin="round" />
      <polygon points="56,42 60,35 69,26 83,17 97,9 92,22 100,25 93,32 99,40 90,43 95,52 85,52 88,61 76,56 72,63 63,54 56,50" fill="url(#fg2)" stroke="#f0b23a" strokeWidth=".9" strokeLinejoin="round" />
      <polygon points="44,40 31,30 19,24 13,31 23,37 15,44 27,46 37,51 44,48" fill="url(#fg3)" stroke="#2d1a0b" strokeWidth=".9" strokeLinejoin="round" />
      <polygon points="56,40 69,30 81,24 87,31 77,37 85,44 73,46 63,51 56,48" fill="url(#fg4)" stroke="#2d1a0b" strokeWidth=".9" strokeLinejoin="round" />
      <polygon points="44,42 33,36 24,41 31,47 44,49" fill="#e3b565" stroke="#2d1a0b" strokeWidth=".9" strokeLinejoin="round" />
      <polygon points="56,42 67,36 76,41 69,47 56,49" fill="#e3b565" stroke="#2d1a0b" strokeWidth=".9" strokeLinejoin="round" />
      <polygon points="41,64 59,64 66,88 57,83 50,93 43,83 34,88" fill="#f6efdc" stroke="#a07b3a" strokeWidth=".9" strokeLinejoin="round" />
      <polygon points="41,38 59,38 62,50 58,66 50,74 42,66 38,50" fill="url(#fg5)" stroke="#2d1a0b" strokeWidth=".9" strokeLinejoin="round" />
      <polygon points="44,46 56,46 55,58 50,66 45,58" fill="url(#fg6)" stroke="#8a5a2b" strokeWidth=".9" strokeLinejoin="round" />
      <polygon points="40,34 39,24 44,17 52,15 58,19 60,24 58,30 54,34 52,40 46,40" fill="#ffffff" stroke="#bdb6a4" strokeWidth=".9" strokeLinejoin="round" />
      <polygon points="57,22 67,25 70,32 66,31 63,36 59,33 57,29" fill="url(#fg7)" stroke="#8a4a00" strokeWidth=".9" strokeLinejoin="round" />
      <polygon points="39,21 41,12 49,5 59,4 68,9 72,18 64,13 57,13 61,21 48,23" fill="url(#fg8)" stroke="#6e0a10" strokeWidth=".9" strokeLinejoin="round" />
      <polygon points="38,20 61,20 61,25 38,25" fill="#ffffff" stroke="#cfd6dd" strokeWidth=".9" strokeLinejoin="round" />
      <circle cx="73" cy="17" r="4.2" fill="#ffffff" stroke="#cfd6dd" strokeWidth=".9" />
      <circle cx="53.5" cy="24" r="2.6" fill="#ffc828" /><circle cx="54" cy="24" r="1.5" fill="#0a0a0a" /><path d="M49.5 20.2 L58 23" stroke="#281909" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
