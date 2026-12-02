import { useEffect, useState } from "react";
import { Sparkles, RefreshCw } from "lucide-react";

export function UpdateNotifier() {
  const [hasUpdate, setHasUpdate] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.getRegistration().then((reg) => {
      if (!reg) return;
      reg.addEventListener("updatefound", () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener("statechange", () => {
          if (nw.state === "installed" && navigator.serviceWorker.controller) setHasUpdate(true);
        });
      });
    });
  }, []);
  if (!hasUpdate) return null;
  return (
    <div className="fixed top-2 inset-x-3 z-50 mx-auto max-w-md rounded-2xl border border-primary/50 bg-card p-3 shadow-2xl backdrop-blur-md">
      <div className="flex items-center gap-3">
        <Sparkles className="size-5 text-primary shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="text-xs font-bold">Mise à jour disponible</div>
          <p className="text-[11px] text-muted-foreground">Actualisez pour garder l'accès complet aux nouveaux jeux.</p>
        </div>
        <button onClick={() => window.location.reload()} className="press flex items-center gap-1 rounded-xl bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground">
          <RefreshCw className="size-3.5" /> Mettre à jour
        </button>
      </div>
    </div>
  );
}
