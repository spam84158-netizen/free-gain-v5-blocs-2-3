// Pixel-style FG monogram drawn on a 10x7 grid.
const F = ["1111", "1000", "1110", "1000", "1000"];
const G = ["0111", "1000", "1011", "1001", "0111"];
export function Logo({ size = 28 }: { size?: number }) {
  const px = size / 7;
  const cells: { x: number; y: number; c: string }[] = [];
  F.forEach((row, y) => [...row].forEach((v, x) => v === "1" && cells.push({ x, y: y + 1, c: y < 2 ? "var(--color-amber)" : "var(--color-flame)" })));
  G.forEach((row, y) => [...row].forEach((v, x) => v === "1" && cells.push({ x: x + 5, y: y + 1, c: y < 2 ? "var(--color-amber)" : "var(--color-primary)" })));
  return (
    <svg width={px * 10} height={size} viewBox={`0 0 ${10 * px} ${7 * px}`} aria-label="Free Gain" role="img" shapeRendering="crispEdges">
      {cells.map((c, i) => <rect key={i} x={c.x * px} y={c.y * px} width={px} height={px} fill={c.c} />)}
    </svg>
  );
}
