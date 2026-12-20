// Abonnement de l'appareil aux notifications push (reçues même appli fermée). Silencieux : jamais d'erreur affichée.
const SENT = "fg-push-sent";

const toKey = (s: string): Uint8Array => {
  const p = s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (s.length % 4)) % 4);
  const bin = atob(p);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};

export const pushSupported = () => typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

/** À appeler quand la permission de notifier est accordée : abonne l'appareil et prévient le serveur (au plus 1 fois par jour). */
export async function ensurePushSubscription(): Promise<void> {
  try {
    if (!pushSupported() || Notification.permission !== "granted") return;
    const reg = await Promise.race([navigator.serviceWorker.ready, new Promise<undefined>((r) => setTimeout(() => r(undefined), 6000))]);
    if (!reg) return;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      const r = await fetch("/api/push/key", { cache: "no-store" });
      const { key } = (await r.json()) as { key?: string | null };
      if (!key) return; // clés VAPID absentes du Worker : pas de push
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(key) as unknown as BufferSource });
    }
    const json = sub.toJSON() as { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
    let token = "";
    try {
      const { supabase, supabaseConfigured } = await import("./supabase/client");
      if (supabaseConfigured) token = (await supabase.auth.getSession()).data.session?.access_token ?? "";
    } catch { /* abonnement anonyme */ }
    const stamp = `${json.endpoint}|${token ? "1" : "0"}|${new Date().toISOString().slice(0, 10)}`;
    try { if (localStorage.getItem(SENT) === stamp) return; } catch { /* rien */ }
    const res = await fetch("/api/push/subscribe", { method: "POST", headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys }) });
    if (res.ok) { try { localStorage.setItem(SENT, stamp); } catch { /* rien */ } }
  } catch { /* push indisponible : les notifications locales restent actives */ }
}
