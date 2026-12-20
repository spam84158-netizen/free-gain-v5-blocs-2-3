import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Loader2, RotateCw } from "lucide-react";
import { playerErrorMessage } from "@/lib/tv";

// Lecteur officiel YouTube IFrame Player, un seul exemplaire pour toute la rubrique : choisir un autre match
// charge la nouvelle vidéo dans CE lecteur (loadVideoById), sans recharger la page ni ouvrir YouTube.

type YTPlayer = {
  loadVideoById: (id: string) => void;
  cueVideoById: (id: string) => void;
  destroy: () => void;
};
type YTNamespace = {
  Player: new (el: HTMLElement, opts: Record<string, unknown>) => YTPlayer;
};
declare global { interface Window { YT?: YTNamespace; onYouTubeIframeAPIReady?: () => void } }

let apiPromise: Promise<YTNamespace> | null = null;
function loadYouTubeApi(): Promise<YTNamespace> {
  if (typeof window === "undefined") return Promise.reject(new Error("no window"));
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const timer = window.setTimeout(() => { apiPromise = null; reject(new Error("timeout")); }, 12_000);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { window.clearTimeout(timer); prev?.(); if (window.YT) resolve(window.YT); else reject(new Error("no YT")); };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.async = true;
    s.onerror = () => { window.clearTimeout(timer); apiPromise = null; reject(new Error("blocked")); };
    document.head.appendChild(s);
  });
  return apiPromise;
}

export function TvPlayer({ videoId, autoplay, title }: { videoId: string; autoplay: boolean; title: string }) {
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const current = useRef<string | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [message, setMessage] = useState("");
  const [attempt, setAttempt] = useState(0);
  const first = useRef(true);
  const latest = useRef({ videoId, autoplay });
  latest.current = { videoId, autoplay };

  // Création unique du lecteur.
  useEffect(() => {
    let dead = false;
    setState("loading");
    loadYouTubeApi().then((YT) => {
      if (dead || !host.current) return;
      const slot = document.createElement("div");
      host.current.innerHTML = "";
      host.current.appendChild(slot);
      const { videoId: id, autoplay: auto } = latest.current;
      current.current = id;
      player.current = new YT.Player(slot, {
        host: "https://www.youtube-nocookie.com",
        videoId: id,
        width: "100%",
        height: "100%",
        playerVars: { playsinline: 1, rel: 0, modestbranding: 1, fs: 1, autoplay: auto ? 1 : 0, origin: window.location.origin },
        events: {
          onReady: () => { if (!dead) setState("ready"); },
          onError: (e: { data: number }) => { if (!dead) { setMessage(playerErrorMessage(e.data)); setState("error"); } },
        },
      });
    }).catch(() => {
      if (dead) return;
      setMessage("Le lecteur vidéo n'a pas pu se charger (connexion lente ou bloqueur de contenu). Réessayez.");
      setState("error");
    });
    return () => { dead = true; try { player.current?.destroy(); } catch { /* déjà détruit */ } player.current = null; current.current = null; };
  }, [attempt]);

  // Changement de match : même lecteur, nouvelle vidéo. Lecture lancée seulement si l'utilisateur vient de toucher un match.
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const p = player.current;
    if (!p || current.current === videoId) return;
    current.current = videoId;
    setMessage("");
    setState((s) => (s === "error" ? "ready" : s));
    try { if (autoplay) p.loadVideoById(videoId); else p.cueVideoById(videoId); } catch { setMessage(playerErrorMessage(5)); setState("error"); }
  }, [videoId, autoplay]);

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-[18px] border-2 border-edge bg-ink" style={{ boxShadow: "0 4px 0 var(--edge-shadow)" }}>
      <div ref={host} className="absolute inset-0 [&>iframe]:size-full" role="region" aria-label={`Lecteur vidéo : ${title}`} />
      {state === "loading" && <div className="absolute inset-0 flex items-center justify-center bg-ink text-cream" role="status"><Loader2 className="size-7 animate-spin" aria-label="Chargement du lecteur" /></div>}
      {state === "error" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink p-5 text-center text-cream" role="alert">
          <AlertTriangle className="size-7 text-fg-yellow" />
          <p className="max-w-[320px] text-sm font-semibold leading-snug">{message}</p>
          <button type="button" onClick={() => { setMessage(""); setAttempt((n) => n + 1); }} className="press inline-flex h-10 items-center gap-2 rounded-full bg-fg-yellow px-4 text-sm font-bold text-ink"><RotateCw className="size-4" />Réessayer</button>
        </div>
      )}
    </div>
  );
}
