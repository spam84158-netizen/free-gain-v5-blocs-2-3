type Props = {
  size?: number;
  className?: string;
};

/** Petit nuage doux et animé, décoratif (avatar de l'assistant). Aucune dépendance, couleurs réglables par variables CSS. */
export default function AnimatedCloud({ size = 120, className = "" }: Props) {
  return (
    <div
      className={`fg-cloud ${className}`}
      style={{ width: size, height: size * 0.7 }}
      aria-hidden="true"
    >
      <span className="fg-cloud__glow" />
      <svg viewBox="0 0 120 84" role="presentation" focusable="false">
        <defs>
          <linearGradient id="fgCloudGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--fg-cloud-top, #eef5ff)" />
            <stop offset="100%" stopColor="var(--fg-cloud-bottom, #b9d4f5)" />
          </linearGradient>
          <filter id="fgCloudBlur" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="3" />
          </filter>
        </defs>
        <g filter="url(#fgCloudBlur)">
          <ellipse cx="42" cy="52" rx="30" ry="20" fill="url(#fgCloudGrad)" />
          <ellipse cx="72" cy="46" rx="26" ry="22" fill="url(#fgCloudGrad)" />
          <ellipse cx="58" cy="34" rx="22" ry="18" fill="url(#fgCloudGrad)" />
        </g>
      </svg>
    </div>
  );
}
