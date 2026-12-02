import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { fmtF } from "@/lib/format";
import { cn } from "@/lib/utils";

/** An amount that always stays on one line: the font shrinks to fit its box, and changes count up or down. */
export function Amount({ value, className, animate = true }: { value: number; className?: string; animate?: boolean }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (!animate || from.current === value) { setShown(value); from.current = value; return; }
    const a = from.current, b = value, t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 700);
      setShown(Math.round(a + (b - a) * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(step); else from.current = b;
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); from.current = b; };
  }, [value, animate]);
  const box = useRef<HTMLSpanElement>(null);
  const txt = useRef<HTMLSpanElement>(null);
  const [scale, setScale] = useState(1);
  const text = fmtF(shown);
  useLayoutEffect(() => {
    const fit = () => { const b = box.current, t = txt.current; if (!b || !t) return; const w = t.scrollWidth; setScale(w > b.clientWidth && w > 0 ? b.clientWidth / w : 1); };
    fit();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(fit) : null;
    if (ro && box.current) ro.observe(box.current);
    return () => ro?.disconnect();
  }, [text]);
  return (
    <span ref={box} className={cn("num block min-w-0 max-w-full overflow-hidden whitespace-nowrap", className)} title={fmtF(value)}>
      <span ref={txt} className="inline-block origin-left whitespace-nowrap" style={{ transform: `scale(${scale})` }}>{text}</span>
    </span>
  );
}
