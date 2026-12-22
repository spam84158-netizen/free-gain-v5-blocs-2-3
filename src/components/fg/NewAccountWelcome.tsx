import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { Volume2, VolumeX } from "lucide-react";
import { Logo } from "./Logo";
import { XmasScene } from "./XmasScene";
import { Snow } from "./Festive";
import { useAuth } from "@/lib/auth";
import { friendlyName, isNewAccount, markWelcomed, SHOW_INTRO_EVENT, useIdentityDone } from "@/lib/welcome";
import { setVoiceWanted, speak, stopSpeaking, voiceAvailable, voiceWanted } from "@/lib/voice-guide";

const LAST_ACTIVE_KEY = "fg-last-active-time";
const SPARKS = Array.from({ length: 12 }, (_, n) => ({ n, c: ["var(--fg-yellow)", "var(--fg-red)", "var(--fg-green)", "var(--fg-blue)"][n % 4]! }));
const COINS = Array.from({ length: 12 }, (_, i) => ({
  x: `${(i * 37 + 6) % 96}%`, s: `${16 + ((i * 7) % 14)}px`, d: `${9 + ((i * 5) % 8)}s`, w: `${-((i * 3) % 11)}s`, dx: `${((i % 2 ? 1 : -1) * (14 + ((i * 9) % 40)))}px`,
}));

/** Écrit le texte lettre par lettre. */
function useTyped(text: string) {
  const [shown, setShown] = useState("");
  useEffect(() => {
    setShown("");
    let i = 0;
    const t = window.setInterval(() => { i += 2; setShown(text.slice(0, i)); if (i >= text.length) window.clearInterval(t); }, 24);
    return () => window.clearInterval(t);
  }, [text]);
  return shown;
}

/**
 * Page de bienvenue d'un compte qui vient d'être créé : le guide dit « Bienvenue » avec le prénom, de façon amicale,
 * puis le joueur touche « Commencer » (ou l'écran continue tout seul après la voix) et l'écran d'intro avec sa musique démarre.
 */
export function NewAccountWelcome() {
  const { session, profile } = useAuth();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const uid = session?.user.id;
  const identity = useIdentityDone();
  const ready = !!uid && identity?.uid === uid;
  const [open, setOpen] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [canTalk, setCanTalk] = useState(false);
  const [finished, setFinished] = useState(false);
  const startedRef = useRef(false);
  const doneRef = useRef(false);

  // On ne l'affiche pas sur /login : la page de connexion finit d'abord (rattachement du numéro), puis la bienvenue arrive.
  useEffect(() => {
    if (open || !session || !ready || path.startsWith("/login")) return;
    if (isNewAccount(session)) setOpen(true);
  }, [session, ready, path, open]);

  const meta = session?.user.user_metadata as { full_name?: string; name?: string; user_name?: string } | undefined;
  const name = friendlyName(identity?.name, profile?.display_name, meta?.full_name, meta?.name, meta?.user_name);
  const text = useMemo(
    () => `Bienvenue ${name} ! Nous sommes vraiment très heureux de vous accueillir sur Christmas Free Gain. Votre compte est prêt. Prenez votre temps pour découvrir les paris, le casino et les bonus du jour. Et surtout, amusez-vous, en jouant toujours avec mesure. ${name}, vous êtes ici chez vous !`,
    [name],
  );
  const typed = useTyped(open ? text : "");

  const talk = useCallback(() => {
    if (!voiceWanted()) { setFinished(true); return; }
    void speak(text, (on) => { if (on) startedRef.current = true; setSpeaking(on); }).then(() => { if (startedRef.current) setFinished(true); });
  }, [text]);

  useEffect(() => {
    if (!open) return;
    setVoiceOn(voiceWanted());
    setCanTalk(voiceAvailable());
    startedRef.current = false;
    doneRef.current = false;
    setFinished(false);
    const t = window.setTimeout(talk, 600);
    // Après une redirection Google/GitHub le téléphone refuse la voix tant que le joueur n'a rien touché : le premier toucher la lance.
    const first = () => { if (!startedRef.current) talk(); };
    window.addEventListener("pointerdown", first, { once: true, passive: true });
    return () => { window.clearTimeout(t); window.removeEventListener("pointerdown", first); stopSpeaking(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, name]);

  const start = useCallback(() => {
    if (doneRef.current || !uid) return;
    doneRef.current = true;
    markWelcomed(uid);
    stopSpeaking();
    setOpen(false);
    // L'écran « Bon retour » (compte à rebours + musique) prend la suite, déclenché par ce toucher : le son est autorisé.
    try { localStorage.setItem(LAST_ACTIVE_KEY, String(Date.now())); } catch { /* ignore */ }
    window.setTimeout(() => window.dispatchEvent(new Event(SHOW_INTRO_EVENT)), 250);
  }, [uid]);

  // Quand la voix a fini, on laisse 3 secondes puis on enchaîne tout seul.
  useEffect(() => {
    if (!open || !finished) return;
    const t = window.setTimeout(start, 3000);
    return () => window.clearTimeout(t);
  }, [open, finished, start]);

  const toggleVoice = () => {
    const next = !voiceOn;
    setVoiceOn(next);
    setVoiceWanted(next);
    if (next) { startedRef.current = false; setFinished(false); talk(); } else { setSpeaking(false); setFinished(true); }
  };

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] overflow-y-auto bg-background" role="dialog" aria-modal="true" aria-label={`Bienvenue ${name}`}>
    <XmasScene />
    <Snow count={26} />
    <div className="fg-lg" style={{ background: "transparent", zIndex: 2 }}>
      <div className="fg-lg-bg" aria-hidden="true">
        <span className="fg-lg-orb a" /><span className="fg-lg-orb b" /><span className="fg-lg-orb c" />
        <span className="fg-lg-grid" />
        {COINS.map((c, i) => <span key={i} className="fg-lg-coin" style={{ "--x": c.x, "--s": c.s, "--d": c.d, "--w": c.w, "--dx": c.dx } as React.CSSProperties} />)}
      </div>

      <div className="fg-lg-done" role="status">
        <div className="relative grid place-items-center">
          {SPARKS.map((s) => <span key={s.n} className="fg-lg-spark" style={{ "--n": s.n, "--c": s.c } as React.CSSProperties} aria-hidden="true" />)}
          <div className="fg-lg-avatar" data-speaking={speaking} style={{ width: 92, height: 92 }}>
            <Logo size={56} />
            <span className="fg-lg-wave" aria-hidden="true"><i /><i /><i /><i /></span>
          </div>
        </div>
        <p className="fg-lg-sub" style={{ marginTop: 14 }}>Votre compte est ouvert · Bienvenue</p>
        <h1 className="fg-lg-title fg-lg-shine" style={{ fontSize: "2.2rem" }}>{name} !</h1>
      </div>

      <div className="fg-lg-card" style={{ maxWidth: 400 }}>
        <p className="text-center text-[15px] font-semibold leading-relaxed" style={{ minHeight: "9.5em" }}>{typed}</p>
        <button type="button" onClick={start} className="fg-lg-go mt-3">Commencer</button>
        {canTalk && (
          <button type="button" onClick={toggleVoice} aria-pressed={voiceOn} className="fg-lg-back mx-auto mt-2 flex items-center gap-1.5">
            {voiceOn ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />} {voiceOn ? "Couper la voix" : "Activer la voix"}
          </button>
        )}
      </div>
    </div>
    </div>
  );
}
