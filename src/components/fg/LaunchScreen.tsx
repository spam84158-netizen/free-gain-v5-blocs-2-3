import { useEffect, useMemo, useRef, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import eagle from "@/assets/hero-fox.webp";
import { teams } from "@/lib/sports";
import { startIntroSound, type IntroPlayer } from "@/lib/intro-sound";
import { Snow, useFestive } from "./Festive";
import { SHOW_INTRO_EVENT } from "@/lib/welcome";

const LAST_ACTIVE_KEY = "fg-last-active-time";
/** Absent plus de 3 minutes: l'écran « Bon retour » s'affiche au retour (et à la toute première ouverture). */
const INACTIVE_THRESHOLD_MS = 3 * 60 * 1000;
/** Durée fixe de l'écran: 10 secondes, compte à rebours 10 → 1. */
const SHOW_SECS = 10;
const SHOW_MS = SHOW_SECS * 1000;
const R = 47;
const CIRC = 2 * Math.PI * R;

const markActive = () => {
  try { localStorage.setItem(LAST_ACTIVE_KEY, String(Date.now())); } catch { /* rien */ }
};

/** Logos de clubs affichés en bas: deux rangées qui défilent en sens inverse. */
const CLUBS = Object.values(teams).filter((t) => !/Côte d'Ivoire|Senegal|Morocco|Nigeria|Cameroon|Egypt/.test(t.name));

function ClubRow({ list, reverse }: { list: typeof CLUBS; reverse?: boolean }) {
  // Le contenu est doublé: la piste avance de -50 % puis reboucle sans saut visible.
  const row = (hidden: boolean) => (
    <div className="flex shrink-0 items-center gap-5 pr-5" aria-hidden={hidden || undefined}>
      {list.map((t) => <img key={t.name} src={t.logo} alt={hidden ? "" : t.name} width={40} height={40} loading="eager" decoding="async" referrerPolicy="no-referrer" onError={(e) => { (e.currentTarget as HTMLImageElement).style.visibility = "hidden"; }} />)}
    </div>
  );
  return <div className="fg-intro-clubrow"><div className={`fg-intro-clubtrack${reverse ? " rev" : ""}`}>{row(false)}{row(true)}</div></div>;
}

export function LaunchScreen() {
  const [visible, setVisible] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [progress, setProgress] = useState(0);
  const [secs, setSecs] = useState(SHOW_SECS);
  const [needTap, setNeedTap] = useState(false);
  const festive = useFestive();
  const tapRef = useRef<() => void>(() => {});
  const shownRef = useRef(false);
  const dismissRef = useRef<() => void>(() => {});
  const half = Math.ceil(CLUBS.length / 2);
  const rows = useMemo(() => [CLUBS.slice(0, half), CLUBS.slice(half)], [half]);

  useEffect(() => {
    let raf = 0;
    let endTimer: ReturnType<typeof setTimeout> | undefined;
    let runId = 0;
    let player: IntroPlayer | null = null;
    const stop = () => { cancelAnimationFrame(raf); if (endTimer) clearTimeout(endTimer); endTimer = undefined; runId++; };
    const leave = () => {
      stop();
      markActive();
      player?.stop(500); player = null;
      setLeaving(true);
      endTimer = setTimeout(() => { setVisible(false); setLeaving(false); shownRef.current = false;
        (window as unknown as { __fgIntroDone?: boolean }).__fgIntroDone = true;
        window.dispatchEvent(new Event("fg:intro-finished")); }, 480);
    };

    dismissRef.current = () => {
      stop();
      player?.stop(0); player = null;
      shownRef.current = false;
      setVisible(false); setLeaving(false);
      (window as unknown as { __fgIntroDone?: boolean }).__fgIntroDone = true;
      window.dispatchEvent(new Event("fg:intro-finished"));
    };

    const shouldShow = () => {
      try {
        const last = localStorage.getItem(LAST_ACTIVE_KEY);
        return !last || Date.now() - Number(last) > INACTIVE_THRESHOLD_MS;
      } catch { return false; }
    };
    const run = () => {
      // La page de connexion a sa propre intro : pas de second écran ni de musique par-dessus.
      if (window.location.pathname.startsWith("/login")) return;
      if (shownRef.current) return; // déjà à l'écran : pas de second départ
      shownRef.current = true;
      stop();
      const id = runId;
      setProgress(0); setLeaving(false); setSecs(SHOW_SECS); setNeedTap(false); setVisible(true);
      // Musique : un morceau différent à chaque ouverture. Bloquée par le navigateur ? un toucher la lance.
      void startIntroSound().then((p) => {
        if (id !== runId) { p.stop(0); return; }
        player = p;
        setNeedTap(p.blocked());
        tapRef.current = () => { p.retry(); window.setTimeout(() => setNeedTap(p.blocked()), 250); };
      });
      const t0 = performance.now();
      const tick = () => {
        if (id !== runId) return;
        const el = performance.now() - t0;
        setProgress(Math.min(1, el / SHOW_MS));
        setSecs(Math.max(1, Math.ceil((SHOW_MS - el) / 1000)));
        if (el >= SHOW_MS) { endTimer = setTimeout(leave, 150); return; }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") markActive();
      else if (shouldShow()) run();
    };

    if (shouldShow() && !window.location.pathname.startsWith("/login")) run(); else { markActive(); (window as unknown as { __fgIntroDone?: boolean }).__fgIntroDone = true; window.dispatchEvent(new Event("fg:intro-finished")); }
    // La page (ou l'intro) est prête dessous : on retire le rideau de démarrage.
    requestAnimationFrame(() => document.documentElement.setAttribute("data-booted", ""));
    const beat = setInterval(() => { if (document.visibilityState === "visible") markActive(); }, 15000);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", markActive);
    // Après la page de bienvenue d'un nouveau compte : l'intro (avec sa musique) démarre tout de suite.
    window.addEventListener(SHOW_INTRO_EVENT, run);
    return () => {
      window.removeEventListener(SHOW_INTRO_EVENT, run);
      stop();
      player?.stop(0);
      clearInterval(beat);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", markActive);
    };
  }, []);

  const onLogin = useRouterState({ select: (st) => st.location.pathname.startsWith("/login") });
  useEffect(() => { if (onLogin) dismissRef.current(); }, [onLogin]);

  if (!visible || onLogin) return null;

  return (
    <div className="fg-intro" data-leaving={leaving} role="status" aria-label="Bon retour sur Christmas Free Gain" onPointerDown={() => tapRef.current()}>
      <div className="fg-intro-rays" aria-hidden="true" />
      <div className="fg-intro-sweep" aria-hidden="true" />
      <div className="fg-intro-orbs" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div>
      {festive && <Snow count={22} />}
      <div className="fg-intro-stage">
        <p className="fg-intro-welcome">Bon retour</p>
        <div className="fg-intro-emblem">
          <svg className="fg-intro-ring" viewBox="0 0 100 100" aria-hidden="true">
            <defs>
              <linearGradient id="fg-intro-gold" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="oklch(0.6 0.22 26)" /><stop offset="0.5" stopColor="oklch(0.75 0.17 60)" /><stop offset="1" stopColor="oklch(0.9 0.15 92)" />
              </linearGradient>
            </defs>
            <circle className="track" cx="50" cy="50" r={R} />
            <circle className="bar" cx="50" cy="50" r={R} strokeDasharray={CIRC} strokeDashoffset={CIRC * (1 - progress)} />
          </svg>
          <img src={eagle} alt="Aigle Christmas Free Gain" width={176} height={176} fetchPriority="high" />
          <span className="fg-intro-count" aria-hidden="true"><span key={secs}>{secs}</span></span>
        </div>
        <div className="fg-intro-brand"><small className="fg-wm-top">CHRISTMAS</small>FREE<span>GAIN</span></div>
        <p className="fg-intro-tag">Jouez malin · Gagnez plus</p>
        {festive && <p className="fg-intro-xmas">Joyeux Noël et belles fêtes</p>}
        <div className="fg-intro-eq" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /></div>
        <p className="fg-intro-sr">Ouverture dans {secs} seconde{secs > 1 ? "s" : ""}</p>
      </div>
      <div className="fg-intro-clubs" aria-hidden="true">
        <ClubRow list={rows[0]!} />
        <ClubRow list={rows[1]!} reverse />
      </div>
      {needTap && <div className="fg-intro-tap">🔊 Touchez l'écran pour activer le son</div>}
    </div>
  );
}
