const Deer = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`} fill="#a8713d" stroke="#a8713d" strokeWidth="3" strokeLinecap="round">
    <ellipse cx="0" cy="0" rx="17" ry="9" />
    <path d="M11-3 L20-18" strokeWidth="8" /><ellipse cx="24" cy="-20" rx="9" ry="6" />
    <path d="M19-25 l-5-14 m2 6 l-8-3 M24-26 l5-14 m-2 6 l8-4 M-11 6 l-9 17 M-5 8 l-1 17 M8 8 l10 14 M13 5 l15 9" fill="none" />
    <circle cx="33" cy="-19" r="3" fill="#e23b3b" stroke="none" />
  </g>
);

/** Décor de Noël au fond de l'écran : sapin, Père Noël et son traîneau tiré par des rennes. Ne bloque aucun toucher. */
export function XmasScene() {
  return (
    <div aria-hidden="true" className="fg-xmas">
      <svg className="fg-xmas-sleigh" viewBox="0 0 300 100">
        <path d="M70 52 Q150 30 245 42" fill="none" stroke="#ffd447" strokeWidth="1.5" />
        <Deer x={140} y={58} /><Deer x={195} y={50} /><Deer x={250} y={44} />
        <circle cx="28" cy="42" r="15" fill="#2f7d4f" />
        <path d="M34 62 q-2-24 14-24 q16 2 14 24z" fill="#d62828" />
        <circle cx="49" cy="31" r="9" fill="#f2c4a0" /><path d="M40 33 q9 22 19 0 q-9 6-19 0z" fill="#fff" />
        <path d="M39 27 q8-20 24-6 l-4 7z" fill="#d62828" /><circle cx="64" cy="22" r="4" fill="#fff" /><path d="M39 27 h20" stroke="#fff" strokeWidth="4" />
        <path d="M8 46 q8 30 30 22 h32 q14-2 10-20 q-6 12-20 10 h-28 q-14 0-24-12z" fill="#b51f1f" stroke="#ffd447" strokeWidth="2" />
        <path d="M12 82 h68 q14-2 12-14 M28 68 v14 M62 68 v14" fill="none" stroke="#ffd447" strokeWidth="3.5" strokeLinecap="round" />
      </svg>
      <svg className="fg-xmas-tree" viewBox="0 0 120 170">
        <rect x="52" y="142" width="16" height="24" fill="#6b4226" />
        <path d="M60 18 L90 62 H76 L102 100 H85 L114 146 H6 L35 100 H18 L44 62 H30Z" fill="#1f7a4a" />
        <path d="M38 62 Q65 76 84 58 M28 100 Q68 120 96 92 M18 140 Q70 156 100 126" fill="none" stroke="#ffd447" strokeWidth="2.5" />
        {[[60,48],[48,82],[74,88],[36,122],[64,118],[88,132]].map(([x, y], i) => <circle key={i} className="fg-xmas-ball" cx={x} cy={y} r="5" fill={["#e23b3b","#ffd447","#4aa8ff"][i % 3]} style={{ animationDelay: `${i * 0.3}s` }} />)}
        <path d="M60 2 l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z" fill="#ffd447" />
      </svg>
    </div>
  );
}
