import { useEffect, useState } from "react";
import { Sparkles, RefreshCw } from "lucide-react";
import { notify } from "@/lib/notify";

/** Bandeau « Mise à jour disponible » (nouveau service worker ou version du serveur différente). */
export function UpdateNotifier() {
  const [hasUpdate, setHasUpdate] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const show = () => {
      setHasUpdate((v) => { if (!v) void notify("Free Gain — mise à jour", "Une nouvelle version est prête. Ouvrez l'application pour l'installer.", { tag: "fg-update", url: "/" }); return true; });
    };
    window.addEventListener("fg:update-available", show);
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
    return () => { window.removeEventListener("fg:update-available", show); cleanup(); };
  }, []);

  const update = async () => {
    try {
      const regs = (await navigator.serviceWorker?.getRegistrations?.()) ?? [];
      await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
      if ("caches" in window) { const ks = await caches.keys(); await Promise.all(ks.map((k) => caches.delete(k))); }
    } catch { /* ignore */ }
    window.location.replace(`${window.location.pathname}?_v=${Date.now()}`);
  };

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
