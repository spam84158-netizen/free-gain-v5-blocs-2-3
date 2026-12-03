/** Vraies notifications du système (Android, iPhone installé, ordinateur). Passe par le service worker : c'est la seule méthode qui marche sur Android. */
export const notifSupported = () => typeof window !== "undefined" && "Notification" in window;
export const notifPermission = (): NotificationPermission | "unsupported" => (notifSupported() ? Notification.permission : "unsupported");

export async function askNotifications(): Promise<NotificationPermission | "unsupported"> {
  if (!notifSupported()) return "unsupported";
  try { return await Notification.requestPermission(); } catch { return Notification.permission; }
}

export async function notify(title: string, body: string, opts: { tag?: string; url?: string } = {}): Promise<void> {
  try {
    if (!notifSupported() || Notification.permission !== "granted") return;
    const o: Record<string, unknown> = { body, tag: opts.tag, icon: "/icon-192.png", badge: "/icon-192.png", data: { url: opts.url ?? "/wallet" } };
    if (opts.tag) o["renotify"] = true;
    const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
    if (reg) await reg.showNotification(title, o as NotificationOptions);
    else new Notification(title, o as NotificationOptions);
  } catch { /* notification impossible : on ignore, l'alerte à l'écran (toast) reste */ }
}
