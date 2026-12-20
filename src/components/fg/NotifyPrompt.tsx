import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { askNotifications, notifPermission, notify } from "@/lib/notify";
import { ensurePushSubscription } from "@/lib/push";

const LATER = "fg-notif-later";

/** Invite à activer les vraies notifications. Sur iPhone, elles ne fonctionnent que dans l'application installée. */
export function NotifyPrompt() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (notifPermission() !== "default") return;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
    if (ios && !standalone) return;
    let later = 0;
    try { later = Number(localStorage.getItem(LATER) ?? 0); } catch { /* ignore */ }
    if (Date.now() - later < 24 * 3600_000) return;
    const t = setTimeout(() => setShow(true), 4000);
    return () => clearTimeout(t);
  }, []);
  if (!show) return null;
  const enable = async () => {
    const p = await askNotifications();
    setShow(false);
    if (p === "granted") { void ensurePushSubscription(); void notify("Christmas Free Gain", "Notifications activées : dépôts, retraits et mises à jour.", { tag: "fg-welcome" }); }
  };
  const later = () => { try { localStorage.setItem(LATER, String(Date.now())); } catch { /* ignore */ } setShow(false); };
  return (
    <div className="mx-4 mt-4 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-primary/40 bg-primary/10 p-3">
      <Bell className="size-5 shrink-0 text-primary" />
      <p className="min-w-0 flex-1 text-xs">Activez les notifications : dépôt ou retrait traité, et mises à jour de l'application, même quand elle est fermée.</p>
      <button onClick={() => void enable()} className="press col-span-2 min-h-11 shrink-0 rounded-xl bg-primary px-3 py-2 text-xs font-bold text-primary-foreground">Activer</button>
      <button onClick={later} aria-label="Plus tard" className="press shrink-0 px-1 text-lg leading-none text-muted-foreground">×</button>
    </div>
  );
}
