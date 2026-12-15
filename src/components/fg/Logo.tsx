// Logo Free Gain : l'aigle couronné (public/logo.webp, 256 px, réduit pour un chargement instantané).
export function Logo({ size = 28 }: { size?: number }) {
  return <img src="/logo.webp" width={size} height={size} alt="Logo" decoding="async" className="shrink-0 rounded-lg object-cover" style={{ width: size, height: size }} />;
}
