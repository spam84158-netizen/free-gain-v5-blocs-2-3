import { useEffect, useRef, useState } from "react";
import { Sparkles, RefreshCw } from "lucide-react";
import { notify } from "@/lib/notify";
import { sfx } from "@/lib/sfx";

/** Bandeau « Mise à jour disponible » (nouveau service worker ou version du serveur différente). */
export function UpdateNotifier() {
  const [hasUpdate, setHasUpdate] = useState(false);
  const [forced, setForced] = useState(false);
  // Mises à jour proposées pendant cette session ; marquées « faites » sur l'appareil quand le joueur met à jour.
  const targets = useRef(new Set<string>());
  useEffect(() => {
    if (typeof window === "undefined") return;
    const show = (e?: Event) => {
      const t = (e as CustomEvent<{ target?: string }> | undefined)?.detail?.target;
      if (t) targets.current.add(t);
      setHasUpdate((v) => { if (!v) sfx("notify"); if (!v) void notify("Free Gain — mise à jour", "Une nouvelle version est prête. Ouvrez l'application pour l'installer.", { tag: "fg-update", url: "/" }); return true; });
    };
    // Écran « Mise à jour » : le joueur peut passer. Une action refusée par le serveur (blocked) le réaffiche.
    const force = (e: Event) => {
      const blocked = Boolean((e as CustomEvent<{ blocked?: boolean }>).detail?.blocked);
      const t = (e as CustomEvent<{ target?: string }>).detail?.target;
      if (t) targets.current.add(t);
      if (!blocked && sessionStorage.getItem("fg-update-skip") === "1") return;
      setForced(true);
    };
    window.addEventListener("fg:update-available", show);
    window.addEventListener("fg:update-required", force);
    let cleanup = () => {};
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.getRegistration().then((reg) => {
        if (!reg) return;
        const onFound = () => {
          const nw = reg.installing;
          if (!nw) return;
          nw.addEventListener("statechange", () => { if (nw.state === "installed" && navigator.serviceWorker.controller) show(); });
        };
        reg.addEventListener("updatefound", onFound);
        cleanup = () => reg.removeEventListener("updatefound", onFound);
      });
    }
    return () => { window.removeEventListener("fg:update-available", show); window.removeEventListener("fg:update-required", force); cleanup(); };
  }, []);

  const update = async () => {
    try {
      const prev = JSON.parse(localStorage.getItem("fg-update-done") ?? "[]") as string[];
      localStorage.setItem("fg-update-done", JSON.stringify([...new Set([...prev, ...targets.current])].slice(-20)));
    } catch { /* stockage indisponible */ }
    try {
      // La connexion est mise à l'abri avant le rechargement : la mise à jour ne déconnecte plus personne.
      const { supabase, supabaseConfigured } = await import("@/lib/supabase/client");
      if (supabaseConfigured) {
        const { saveSessionBackup } = await import("@/lib/session-backup");
        const { data } = await Promise.race([supabase.auth.getSession(), new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timeout")), 3000))]);
        await Promise.race([saveSessionBackup(data.session?.refresh_token), new Promise<void>((r) => setTimeout(r, 2000))]);
      }
    } catch { /* on continue */ }
    try {
      const regs = (await navigator.serviceWorker?.getRegistrations?.()) ?? [];
      await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
      if ("caches" in window) { const ks = await caches.keys(); await Promise.all(ks.map((k) => caches.delete(k))); }
    } catch { /* ignore */ }
    window.location.replace(`${window.location.pathname}?_v=${Date.now()}`);
  };

  const later = () => { try { sessionStorage.setItem("fg-update-skip", "1"); } catch { /* ignore */ } setForced(false); };
  if (forced) return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background p-6 text-center">
      <div className="max-w-xs">
        <Sparkles className="mx-auto size-10 text-primary" />
        <h1 className="mt-3 font-display text-xl font-extrabold">Mise à jour disponible</h1>
        <p className="mt-2 text-sm text-muted-foreground">Mettez à jour pour garder toutes les fonctions (paris, dépôts, retraits, casino, assistance). Sans mise à jour, certaines ne marcheront plus. Votre solde ne change pas.</p>
        <button onClick={() => void update()} className="press mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-bold text-primary-foreground">
          <RefreshCw className="size-4" /> Mettre à jour
        </button>
        <button onClick={later} className="press mt-2 w-full rounded-xl px-4 py-2.5 text-sm font-semibold text-muted-foreground">Plus tard</button>
      </div>
    </div>
  );
  if (!hasUpdate) return null;
  return (
    <div className="fixed inset-x-3 top-2 z-[60] mx-auto max-w-md rounded-2xl border border-primary/50 bg-card p-3 shadow-2xl backdrop-blur-md pt-[max(0.75rem,env(safe-area-inset-top))]">
      <div className="flex items-center gap-3">
        <Sparkles className="size-5 shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <div className="text-xs font-bold">Mise à jour disponible</div>
          <p className="text-[11px] text-muted-foreground">Une nouvelle version de Free Gain est prête. Votre solde ne change pas.</p>
        </div>
        <button onClick={() => void update()} className="press flex items-center gap-1 rounded-xl bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground">
          <RefreshCw className="size-3.5" /> Mettre à jour
        </button>
      </div>
    </div>
  );
}
