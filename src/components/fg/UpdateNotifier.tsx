import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, RefreshCw } from "lucide-react";
import { notify } from "@/lib/notify";
import { sfx } from "@/lib/sfx";
import { UpdateProgress } from "./UpdateProgress";

type Notice = { title?: string; message?: string; image_url?: string };
const DEFAULT_NOTICE: Required<Pick<Notice, "title" | "message">> = {
  title: "Mise à jour disponible",
  message: "Une nouvelle version de Free Gain est prête. Mettez à jour pour garder toutes les fonctions. Votre compte reste connecté et votre solde ne change pas.",
};

/**
 * Mise à jour : à l'ouverture de l'application (une fois l'écran d'accueil terminé), une notification de l'administrateur
 * (photo + message réglés dans l'administration) propose « Faire la mise à jour ». Le bouton ouvre la page de mise à jour
 * (nuages, décompte de 0 à 100 %) puis recharge l'application ; la connexion est sauvegardée avant, personne n'est déconnecté.
 */
export function UpdateNotifier() {
  const [pending, setPending] = useState(false);
  const [forced, setForced] = useState(false);
  const [running, setRunning] = useState(false);
  const [intro, setIntro] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  // Mises à jour proposées pendant cette session ; marquées « faites » sur l'appareil quand le joueur met à jour.
  const targets = useRef(new Set<string>());

  useEffect(() => {
    if (typeof window === "undefined") return;
    const done = () => setIntro(true);
    window.addEventListener("fg:intro-finished", done);
    const fallback = window.setTimeout(done, 6000); // si l'écran d'accueil ne signale rien
    const show = (e?: Event) => {
      const t = (e as CustomEvent<{ target?: string }> | undefined)?.detail?.target;
      if (t) targets.current.add(t);
      setPending((v) => { if (!v) { sfx("notify"); void notify("Free Gain — mise à jour", "Une nouvelle version est prête. Ouvrez l'application pour l'installer.", { tag: "fg-update", url: "/" }); } return true; });
    };
    // Mise à jour demandée par le serveur : le joueur peut passer (« Plus tard »), sauf si une action a été refusée (blocked).
    const force = (e: Event) => {
      const blocked = Boolean((e as CustomEvent<{ blocked?: boolean }>).detail?.blocked);
      const t = (e as CustomEvent<{ target?: string }>).detail?.target;
      if (t) targets.current.add(t);
      if (!blocked && sessionStorage.getItem("fg-update-skip") === "1") return;
      if (blocked) setForced(true);
      show();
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
    return () => { window.removeEventListener("fg:intro-finished", done); window.clearTimeout(fallback); window.removeEventListener("fg:update-available", show); window.removeEventListener("fg:update-required", force); cleanup(); };
  }, []);

  // Photo et message réglés par l'administrateur (lus seulement quand une mise à jour existe).
  useEffect(() => {
    if (!pending || notice) return;
    void (async () => {
      try {
        const { db } = await import("@/lib/db");
        const { data } = await Promise.race([db.rpc("get_update_notice"), new Promise<{ data: null }>((r) => setTimeout(() => r({ data: null }), 3000))]);
        setNotice((data as Notice | null) ?? {});
      } catch { setNotice({}); }
    })();
  }, [pending, notice]);

  /** 1re moitié : la connexion est mise à l'abri avant le rechargement (la mise à jour ne déconnecte plus personne). */
  const prepare = useCallback(async () => {
    try {
      const prev = JSON.parse(localStorage.getItem("fg-update-done") ?? "[]") as string[];
      localStorage.setItem("fg-update-done", JSON.stringify([...new Set([...prev, ...targets.current])].slice(-20)));
    } catch { /* stockage indisponible */ }
    try {
      const { supabase, supabaseConfigured } = await import("@/lib/supabase/client");
      if (supabaseConfigured) {
        const { saveSessionBackup } = await import("@/lib/session-backup");
        const { data } = await Promise.race([supabase.auth.getSession(), new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timeout")), 3000))]);
        await Promise.race([saveSessionBackup(data.session?.refresh_token), new Promise<void>((r) => setTimeout(r, 2000))]);
      }
    } catch { /* on continue */ }
  }, []);
  /** 2e moitié, à 100 % : on vide les anciens fichiers et on recharge la nouvelle version. */
  const finish = useCallback(async () => {
    try {
      const regs = (await navigator.serviceWorker?.getRegistrations?.()) ?? [];
      await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
      if ("caches" in window) { const ks = await caches.keys(); await Promise.all(ks.map((k) => caches.delete(k))); }
    } catch { /* ignore */ }
    window.location.replace(`${window.location.pathname}?_v=${Date.now()}`);
  }, []);

  const later = () => { try { sessionStorage.setItem("fg-update-skip", "1"); } catch { /* ignore */ } setPending(false); };

  if (running) return <UpdateProgress prepare={prepare} finish={finish} />;
  if (!pending || !intro || notice === null) return null;
  const title = notice.title?.trim() || DEFAULT_NOTICE.title;
  const message = notice.message?.trim() || DEFAULT_NOTICE.message;
  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/85 p-4">
      <article className="w-full max-w-md overflow-hidden rounded-2xl border-2 border-edge bg-background shadow-2xl">
        <div className="flex items-center gap-2 bg-fg-yellow p-3 text-ink">
          <Bell size={16} /><span className="text-xs font-extrabold uppercase">Annonce importante</span>
        </div>
        {notice.image_url && <img src={notice.image_url} alt="" className="max-h-52 w-full object-cover" />}
        <div className="space-y-4 p-5">
          <h2 className="text-xl font-extrabold">{title}</h2>
          <p className="whitespace-pre-wrap text-sm leading-relaxed">{message}</p>
          <button onClick={() => setRunning(true)} className="ink-btn flex min-h-12 w-full items-center justify-center gap-2 bg-fg-red font-bold text-white"><RefreshCw className="size-4" />Faire la mise à jour</button>
          {!forced && <button onClick={later} className="press w-full rounded-xl px-4 py-2 text-sm font-semibold text-muted-foreground">Plus tard</button>}
        </div>
      </article>
    </div>
  );
}
