// Notifications push (appli fermée). Routes gérées ici, appelées depuis src/server.ts :
//   GET  /api/push/key          → clé publique VAPID (pour s'abonner)
//   POST /api/push/subscribe    → enregistre l'abonnement de l'appareil
//   POST /api/push/send-update  → ADMIN : envoie « Mise à jour disponible » à tous les appareils abonnés (par paquets de 40)
// Secrets du Worker : VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY (déjà prévus dans IDENTIFIANTS-A-REMPLIR.env). Table : SQL 022.
import { createClient } from "@supabase/supabase-js";
import { CANONICAL_ORIGIN } from "./canonical-host";
import { secret } from "./secrets.server";
import { keyedFetch, supabaseServerEnv } from "./supabase-env.server";
import { supabaseAdminClient } from "./supabase-admin.server";
import { sendPush } from "./webpush.server";

const BATCH = 40; // sous la limite de requêtes d'un Worker, quel que soit l'abonnement Cloudflare
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Loose = { from: (t: string) => any };
const table = () => supabaseAdminClient() as unknown as Loose;

async function userFromToken(request: Request): Promise<string | null> {
  const env = supabaseServerEnv();
  const token = (request.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  if (!env || !token) return null;
  try {
    const c = createClient(env.url, env.key, { global: { fetch: keyedFetch(env.key) }, auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await c.auth.getUser(token);
    return error || !data.user ? null : data.user.id;
  } catch { return null; }
}

async function isAdmin(uid: string): Promise<boolean> {
  try {
    const { data } = await table().from("user_roles").select("role").eq("user_id", uid).eq("role", "admin").limit(1);
    return Array.isArray(data) && data.length > 0;
  } catch { return false; }
}

export async function handlePush(request: Request): Promise<Response> {
  const path = new URL(request.url).pathname;

  if (path === "/api/push/key" && request.method === "GET") return json({ key: secret("VAPID_PUBLIC_KEY") ?? null });

  if (path === "/api/push/subscribe" && request.method === "POST") {
    let b: { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
    try { b = (await request.json()) as typeof b; } catch { return json({ ok: false }, 400); }
    const endpoint = String(b.endpoint ?? ""), p256dh = String(b.keys?.p256dh ?? ""), auth = String(b.keys?.auth ?? "");
    if (!/^https:\/\//.test(endpoint) || endpoint.length > 1000 || !p256dh || !auth) return json({ ok: false, reason: "abonnement-invalide" }, 400);
    try {
      const uid = await userFromToken(request);
      const { error } = await table().from("push_subscriptions").upsert({ endpoint, p256dh, auth, user_id: uid, updated_at: new Date().toISOString() }, { onConflict: "endpoint" });
      if (error) { console.error("[push] enregistrement :", error.message ?? error); return json({ ok: false, reason: "base" }, 500); }
      return json({ ok: true });
    } catch (e) { console.error("[push] enregistrement :", e); return json({ ok: false, reason: "serveur" }, 500); }
  }

  if (path === "/api/push/send-update" && request.method === "POST") {
    const uid = await userFromToken(request);
    if (!uid || !(await isAdmin(uid))) return json({ ok: false, reason: "reserve-administrateur" }, 403);
    const pub = secret("VAPID_PUBLIC_KEY"), priv = secret("VAPID_PRIVATE_KEY");
    if (!pub || !priv) return json({ ok: false, reason: "vapid-absent" }, 500);
    let b: { title?: string; body?: string; cursor?: string } = {};
    try { b = (await request.json()) as typeof b; } catch { /* corps vide accepté */ }
    const message = {
      title: (b.title ?? "").trim().slice(0, 120) || "Mise à jour disponible",
      body: (b.body ?? "").trim().slice(0, 240) || "Une nouvelle version de Christmas Free Gain est prête. Touchez pour l'installer.",
      url: "/", tag: "fg-update",
    };
    let q = table().from("push_subscriptions").select("endpoint, p256dh, auth").order("endpoint", { ascending: true }).limit(BATCH);
    if (b.cursor) q = q.gt("endpoint", b.cursor);
    const { data, error } = await q;
    if (error) { console.error("[push] lecture :", error.message ?? error); return json({ ok: false, reason: "base" }, 500); }
    const rows = (data ?? []) as { endpoint: string; p256dh: string; auth: string }[];
    const keys = { publicKey: pub, privateKey: priv, subject: CANONICAL_ORIGIN };
    const results = await Promise.all(rows.map((r) => sendPush(r, message, keys)));
    const dead = rows.filter((_, i) => results[i]!.gone).map((r) => r.endpoint);
    if (dead.length) { try { await table().from("push_subscriptions").delete().in("endpoint", dead); } catch { /* nettoyage au prochain envoi */ } }
    return json({ ok: true, sent: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok && !r.gone).length, removed: dead.length, cursor: rows.length === BATCH ? rows[rows.length - 1]!.endpoint : null, done: rows.length < BATCH });
  }

  return json({ ok: false }, 404);
}
