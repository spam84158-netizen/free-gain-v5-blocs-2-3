import { useEffect, useState } from "react";
import { Download, Share, MoreVertical, PlusSquare, Smartphone, CheckCircle2 } from "lucide-react";
import fox from "@/assets/hero-fox.webp";

type BIP = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
const SKIP = "freegain:install-skip";

/** Full-screen gate shown in the browser until the site is installed on the home screen. */
export function InstallGate() {
  const [show, setShow] = useState(false);
  const [os, setOs] = useState<"ios" | "android" | "other">("other");
  const [inApp, setInApp] = useState(false);
  const [evt, setEvt] = useState<BIP | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
    const framed = window.self !== window.top;
    if (standalone || framed || sessionStorage.getItem(SKIP)) return;
    const ua = navigator.userAgent;
    setOs(/iphone|ipad|ipod/i.test(ua) ? "ios" : /android/i.test(ua) ? "android" : "other");
    setInApp(/FBAN|FBAV|Instagram|WhatsApp|Line\/|TikTok|Snapchat/i.test(ua));
    setShow(true);
    const onPrompt = (e: Event) => { e.preventDefault(); setEvt(e as BIP); };
    const onInstalled = () => { setDone(true); setShow(false); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, []);

  useEffect(() => {
    if (!show) return;
    const o = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = o; };
  }, [show]);

  if (!show) return null;
  const install = async () => {
    if (!evt) return;
    await evt.prompt();
    const r = await evt.userChoice;
    if (r.outcome === "accepted") setDone(true);
    setEvt(null);
  };
  const Step = ({ n, children }: { n: number; children: React.ReactNode }) => (
    <li className="flex items-start gap-3 rounded-xl border bg-card p-3 text-sm"><span className="bg-grad-primary flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold">{n}</span><span className="pt-0.5">{children}</span></li>
  );

  return (
    <div role="dialog" aria-modal="true" aria-label="Installer l'application" className="fixed inset-0 z-[100] overflow-y-auto bg-background">
      <div className="mx-auto flex min-h-[100dvh] max-w-md flex-col px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(2rem,env(safe-area-inset-top))]">
        <div className="flex flex-col items-center text-center">
          <img src={fox} alt="" className="size-24 rounded-3xl border object-cover shadow-card" />
          <div className="eyebrow mt-4">Étape obligatoire</div>
          <h1 className="font-display mt-1 text-2xl font-bold">Installe l'application Free Gain</h1>
          <p className="mt-2 text-sm text-muted-foreground">Free Gain s'utilise depuis l'application. Elle est gratuite, légère, et s'installe en 10 secondes, sans Play Store.</p>
        </div>

        {done ? (
          <div className="mt-6 rounded-2xl border border-gain/40 bg-gain/10 p-4 text-center text-sm"><CheckCircle2 className="mx-auto mb-2 size-8 text-gain" />Application installée. Ouvre <b>Free Gain</b> depuis ton écran d'accueil.</div>
        ) : inApp ? (
          <ol className="mt-6 space-y-2">
            <Step n={1}>Tu es dans WhatsApp, Facebook ou une autre appli. Touche <MoreVertical className="inline size-4" /> ou <b>…</b> en haut.</Step>
            <Step n={2}>Choisis <b>« Ouvrir dans le navigateur »</b> ({os === "ios" ? "Safari" : "Chrome"}).</Step>
            <Step n={3}>Tu verras alors le bouton pour installer.</Step>
          </ol>
        ) : evt ? (
          <button onClick={install} className="press shine bg-grad-primary mt-6 flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-base font-bold"><Download className="size-5" />Installer maintenant</button>
        ) : os === "ios" ? (
          <ol className="mt-6 space-y-2">
            <Step n={1}>Ouvre ce site dans <b>Safari</b>.</Step>
            <Step n={2}>Touche le bouton <b>Partager</b> <Share className="inline size-4" /> en bas de l'écran.</Step>
            <Step n={3}>Choisis <b>« Sur l'écran d'accueil »</b> <PlusSquare className="inline size-4" />, puis <b>Ajouter</b>.</Step>
          </ol>
        ) : (
          <ol className="mt-6 space-y-2">
            <Step n={1}>Ouvre ce site dans <b>Chrome</b>.</Step>
            <Step n={2}>Touche le menu <MoreVertical className="inline size-4" /> en haut à droite.</Step>
            <Step n={3}>Choisis <b>« Installer l'application »</b> ou <b>« Ajouter à l'écran d'accueil »</b>.</Step>
          </ol>
        )}

        <div className="mt-6 grid grid-cols-3 gap-2 text-center text-[11px] text-muted-foreground">
          <div className="rounded-xl border p-2"><Smartphone className="mx-auto mb-1 size-4 text-primary" />Plein écran</div>
          <div className="rounded-xl border p-2"><Download className="mx-auto mb-1 size-4 text-primary" />Gratuit</div>
          <div className="rounded-xl border p-2"><CheckCircle2 className="mx-auto mb-1 size-4 text-primary" />Accès rapide</div>
        </div>

        <button onClick={() => { sessionStorage.setItem(SKIP, "1"); setShow(false); }} className="mt-auto pt-8 text-xs text-muted-foreground underline">Mon téléphone ne propose pas l'installation</button>
      </div>
    </div>
  );
}
