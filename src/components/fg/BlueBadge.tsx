/** Badge bleu « certifié » (rosace bleue, coche blanche), comme sur les comptes vérifiés. */
export function BlueBadge({ size = 18, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} role="img" aria-label="Groupe certifié" className={className} style={{ flexShrink: 0 }}>
      <path fill="#1D9BF0" d="M22.5 12.5c0-1.58-.88-2.95-2.18-3.66.54-1.4.24-3.07-.87-4.18-1.11-1.1-2.78-1.4-4.18-.87C14.56 2.5 13.2 1.5 11.62 1.5S8.68 2.5 8 3.8c-1.4-.54-3.07-.24-4.18.87-1.1 1.11-1.4 2.78-.87 4.18C1.65 9.55.75 10.92.75 12.5s.9 2.95 2.2 3.66c-.54 1.4-.24 3.07.87 4.18 1.11 1.1 2.78 1.4 4.18.87.68 1.3 2.04 2.3 3.62 2.3s2.94-1 3.64-2.3c1.4.54 3.07.24 4.18-.87 1.1-1.11 1.4-2.78.87-4.18 1.3-.71 2.18-2.08 2.18-3.66z" />
      <path fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" d="M7.5 12.5l3 3 6-6.5" />
    </svg>
  );
}
