import { useEffect, useState } from "react";
import { Download, Share, MoreVertical, PlusSquare, Smartphone, CheckCircle2, ArrowDown, ArrowUp, Copy, ExternalLink } from "lucide-react";
import fox from "@/assets/hero-fox.webp";

type BIP = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
const SKIP = "freegain:install-skip";
const LATER = "freegain:install-later";

// Chrome peut envoyer l'événement avant que l'écran soit monté : on le garde dès le chargement du fichier.
let saved: BIP | null = null;
const listeners = new Set<(e: BIP | null) => void>();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); saved = e as BIP; listeners.forEach((f) => f(saved)); });
  if ("serviceWorker" in navigator) {
    const reg = () => {
      void navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).then((r) => {
        void r.update().catch(() => undefined);
        document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") void r.update().catch(() => undefined); });
      }).catch(() => undefined);
    };
    if (document.readyState === "complete") reg(); else window.addEventListener("load", reg, { once: true });
  }
}

type Kind = "android" | "ios" | "desktop";

/** Écran plein écran affiché dans le navigateur tant que l'application n'est pas installée. */
export function InstallGate() {
  const [show, setShow] = useState(false);
  const [kind, setKind] = useState<Kind>("desktop");
  const [inApp, setInApp] = useState(false);
  const [iosOther, setIosOther] = useState(false);
  const [evt, setEvt] = useState<BIP | null>(saved);
  const [done, setDone] = useState(false);
  const [waited, setWaited] = useState(false);
  const [canSkip, setCanSkip] = useState(false);
  const [copied, setCopied] = useState(false);
  const [banner, setBanner] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
    const framed = window.self !== window.top;
    if (standalone || framed || sessionStorage.getItem(SKIP)) return;
    const ua = navigator.userAgent;
    const k: Kind = /iphone|ipad|ipod/i.test(ua) ? "ios" : /android/i.test(ua) ? "android" : "desktop";
    setKind(k);
    setInApp(/FBAN|FBAV|FB_IAB|Instagram|WhatsApp|Line\/|TikTok|musical_ly|Snapchat|Telegram|; wv\)/i.test(ua));
    setIosOther(k === "ios" && /CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua));
    // navigation web libre
    const onSaved = (e: BIP | null) => setEvt(e);
    listeners.add(onSaved);
    const onInstalled = () => { setDone(true); };
    window.addEventListener("appinstalled", onInstalled);
    const onRequire = () => setShow(true);
    window.addEventListener("fg:require-install", onRequire);
    const t1 = setTimeout(() => setWaited(true), 3500);
    const t2 = setTimeout(() => setCanSkip(true), k === "desktop" ? 0 : 25000);
    // Proposition d'installation visible dès l'arrivée (Android et iPhone), sans attendre un clic sur Déposer.
    let later = 0;
    try { later = Number(localStorage.getItem(LATER) ?? 0); } catch { /* ignore */ }
    const t3 = k !== "desktop" && Date.now() - later > 6 * 3600_000 ? setTimeout(() => setBanner(true), 2500) : undefined;
    return () => { listeners.delete(onSaved); window.removeEventListener("appinstalled", onInstalled); window.removeEventListener("fg:require-install", onRequire); clearTimeout(t1); clearTimeout(t2); if (t3) clearTimeout(t3); };
  }, []);

  useEffect(() => {
    if (!show) return;
    const o = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = o; };
  }, [show]);

  const later = () => { try { localStorage.setItem(LATER, String(Date.now())); } catch { /* ignore */ } setBanner(false); };
  const install = async () => {
    if (!evt) return;
    await evt.prompt();
    const r = await evt.userChoice;
    if (r.outcome === "accepted") setDone(true);
    saved = null; setEvt(null);
  };
  if (!show) {
    if (!banner || done) return null;
    const onTap = () => { if (kind === "android" && evt) void install(); else setShow(true); };
    return (
      <div className="fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[70] mx-auto max-w-md rounded-2xl border border-primary/50 bg-card p-3 shadow-2xl">
        <div className="flex items-center gap-3">
          <img src={fox} alt="" className="size-11 shrink-0 rounded-xl border object-cover" />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-bold">Installer Free Gain</div>
            <p className="text-[11px] text-muted-foreground">{kind === "ios" ? "Sur iPhone : Partager puis « Sur l'écran d'accueil »." : "Plein écran, accès rapide, notifications."}</p>
          </div>
          <button onClick={onTap} className="press shrink-0 rounded-xl bg-primary px-3 py-2 text-xs font-bold text-primary-foreground">{kind === "ios" ? "Comment ?" : "Installer"}</button>
          <button onClick={later} aria-label="Plus tard" className="press shrink-0 px-1 text-lg leading-none text-muted-foreground">×</button>
        </div>
      </div>
    );
  }

  const copyLink = async () => {
    try { await navigator.clipboard.writeText(window.location.href); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { /* rien */ }
  };
  const openChrome = () => {
    const u = new URL(window.location.href);
    window.location.href = `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=${u.protocol.replace(":", "")};package=com.android.chrome;end`;
  };
  const Step = ({ n, children }: { n: number; children: React.ReactNode }) => (
    <li className="flex items-start gap-3 rounded-xl border bg-card p-3 text-sm"><span className="bg-grad-primary flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold">{n}</span><span className="pt-0.5">{children}</span></li>
  );

  const bigBtn = "press shine bg-grad-primary mt-6 flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-base font-bold";
  let body: React.ReactNode;
  if (done) {
    body = <div className="mt-6 rounded-2xl border border-gain/40 bg-gain/10 p-4 text-center text-sm"><CheckCircle2 className="mx-auto mb-2 size-8 text-gain" />Application installée. Ouvre <b>Free Gain</b> depuis ton écran d'accueil.</div>;
  } else if (inApp) {
    body = <>
      <div className="mt-6 rounded-2xl border border-primary/40 bg-primary/10 p-3 text-center text-sm font-semibold">Tu es dans le navigateur de WhatsApp, Facebook ou d'une autre appli. L'installation y est bloquée.</div>
      {kind === "android" && <button onClick={openChrome} className={bigBtn}><ExternalLink className="size-5" />Ouvrir dans Chrome</button>}
      <ol className="mt-4 space-y-2">
        <Step n={1}>Touche <MoreVertical className="inline size-4" /> (ou <b>…</b>) en haut de l'écran.</Step>
        <Step n={2}>Choisis <b>« Ouvrir dans {kind === "ios" ? "Safari" : "Chrome"} »</b>.</Step>
        <Step n={3}>Le bouton d'installation apparaît alors.</Step>
      </ol>
      <button onClick={() => void copyLink()} className="press mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl border text-sm"><Copy className="size-4" />{copied ? "Lien copié, colle-le dans " + (kind === "ios" ? "Safari" : "Chrome") : "Copier le lien du site"}</button>
    </>;
  } else if (kind === "android" && evt) {
    body = <button onClick={() => void install()} className={bigBtn}><Download className="size-5" />Installer maintenant</button>;
  } else if (kind === "android") {
    body = !waited ? (
      <button disabled className={bigBtn + " opacity-70"}><Download className="size-5 animate-pulse" />Préparation de l'installation…</button>
    ) : <>
      <div className="mt-6 text-center text-sm text-muted-foreground">Touche les 3 points en haut à droite <ArrowUp className="inline size-4 animate-bounce text-primary" /></div>
      <ol className="mt-3 space-y-2">
        <Step n={1}>Ouvre ce site dans <b>Chrome</b> (pas dans une autre appli).</Step>
        <Step n={2}>Touche le menu <MoreVertical className="inline size-4" /> en haut à droite.</Step>
        <Step n={3}>Choisis <b>« Installer l'application »</b> ou <b>« Ajouter à l'écran d'accueil »</b>.</Step>
      </ol>
    </>;
  } else if (kind === "ios") {
    body = <ol className="mt-6 space-y-2">
      {iosOther && <li className="rounded-xl border border-primary/40 bg-primary/10 p-3 text-center text-sm font-semibold">Sur iPhone, utilise <b>Safari</b> : copie le lien et colle-le dans Safari.</li>}
      <Step n={1}>Touche le bouton <b>Partager</b> <Share className="inline size-4 text-primary" /> tout en bas de l'écran (la flèche en dessous le montre).</Step>
      <Step n={2}>Descends dans la liste et choisis <b>« Sur l'écran d'accueil »</b> <PlusSquare className="inline size-4" />.</Step>
      <Step n={3}>Touche <b>Ajouter</b> en haut à droite. L'icône Free Gain apparaît sur ton écran.</Step>
    </ol>;
  } else {
    body = <ol className="mt-6 space-y-2">
      <Step n={1}>Ouvre ce site sur ton <b>téléphone</b> avec Chrome (Android) ou Safari (iPhone).</Step>
      <Step n={2}>Sur ordinateur, tu peux aussi cliquer sur l'icône d'installation dans la barre d'adresse de Chrome.</Step>
    </ol>;
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Installer l'application" className="fixed inset-0 z-[100] overflow-y-auto bg-background">
      <div className="mx-auto flex min-h-[100dvh] max-w-md flex-col px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(2rem,env(safe-area-inset-top))]">
        <div className="flex flex-col items-center text-center">
          <img src={fox} alt="" className="size-24 rounded-3xl border object-cover shadow-card" />
          <div className="eyebrow mt-4">Étape obligatoire</div>
          <h1 className="font-display mt-1 text-2xl font-bold">Installe l'application Free Gain</h1>
          <p className="mt-2 text-sm text-muted-foreground">Gratuite, légère, sans Play Store. Ça prend 10 secondes et l'appli s'ouvre ensuite en plein écran.</p>
        </div>

        {body}

        <div className="mt-6 grid grid-cols-3 gap-2 text-center text-[11px] text-muted-foreground">
          <div className="rounded-xl border p-2"><Smartphone className="mx-auto mb-1 size-4 text-primary" />Plein écran</div>
          <div className="rounded-xl border p-2"><Download className="mx-auto mb-1 size-4 text-primary" />Gratuit</div>
          <div className="rounded-xl border p-2"><CheckCircle2 className="mx-auto mb-1 size-4 text-primary" />Accès rapide</div>
        </div>

        {!done && <button onClick={() => { later(); setShow(false); }} className="mt-4 text-center text-xs text-muted-foreground underline">Plus tard</button>}
        {canSkip && !done && <button onClick={() => { sessionStorage.setItem(SKIP, "1"); setShow(false); }} className="mt-auto pt-8 text-xs text-muted-foreground underline">Mon téléphone ne propose pas l'installation</button>}
      </div>

      {kind === "ios" && !inApp && !done && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[101] flex flex-col items-center pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          <div className="rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground shadow-card">Touche Partager ici</div>
          <ArrowDown className="size-8 animate-bounce text-primary" />
        </div>
      )}
    </div>
  );
}
