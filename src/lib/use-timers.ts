import { useCallback, useEffect, useRef } from "react";
import { sfx } from "@/lib/sfx";

type SfxKind = Parameters<typeof sfx>[0];

/**
 * Minuteries et sons liés à un jeu : quand on quitte la page, les relances automatiques s'arrêtent
 * (plus aucune mise prélevée en arrière-plan) et plus aucun son ne part.
 */
export function useTimers() {
  const alive = useRef(true);
  const ids = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    alive.current = true;
    const set = ids.current;
    return () => { alive.current = false; set.forEach((i) => clearTimeout(i)); set.clear(); };
  }, []);
  const later = useCallback((fn: () => void, ms: number) => {
    const id = setTimeout(() => { ids.current.delete(id); if (alive.current) fn(); }, ms);
    ids.current.add(id);
    return id;
  }, []);
  const snd = useCallback((k: SfxKind) => { if (alive.current) sfx(k); }, []);
  return { alive, later, snd };
}

/** Exécute `fn` (avec les valeurs les plus récentes) au moment où le joueur quitte le jeu. */
export function useOnLeave(fn: () => void) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => () => ref.current(), []);
}
