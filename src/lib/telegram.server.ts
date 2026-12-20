// Envoi de messages dans le groupe Telegram de l'équipe, côté serveur uniquement.
// Secrets du Worker : TELEGRAM_BOT_TOKEN, TELEGRAM_SUPPORT_CHAT_ID (optionnel : TELEGRAM_SUPPORT_THREAD_ID pour un groupe à sujets).
import { secret } from "./secrets.server";

/** Groupe public de l'équipe (https://t.me/notifyGroupGc) : sert d'adresse de secours si l'identifiant numérique est faux ou absent. */
export const TELEGRAM_GROUP_HANDLE = "notifyGroupGc";

/** Accepte -1001234567890, un lien t.me/nom, @nom ou nom, et renvoie ce que Telegram comprend (identifiant ou @nom). */
export function normalizeChatId(raw: string | undefined): string | undefined {
  const v = (raw ?? "").trim();
  if (!v) return undefined;
  if (/^-?\d+$/.test(v)) return v;
  if (/t\.me\/(\+|joinchat)/i.test(v)) return undefined; // lien d'invitation privé : inutilisable comme identifiant
  const c = v.match(/t\.me\/c\/(\d+)/i);
  if (c) return `-100${c[1]}`;
  const link = v.match(/(?:t\.me|telegram\.me)\/([A-Za-z][A-Za-z0-9_]{3,})/i);
  if (link) return `@${link[1]}`;
  if (/^@?[A-Za-z][A-Za-z0-9_]{3,}$/.test(v)) return v.startsWith("@") ? v : `@${v}`;
  return undefined;
}

export type TgResult = { ok: boolean; status: number; description: string; result?: unknown; migrateTo?: number };

export async function telegramCall(token: string, method: string, payload: Record<string, unknown> = {}): Promise<TgResult> {
  const hide = (s: string) => s.split(token).join("«jeton»");
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), signal: AbortSignal.timeout(12_000),
    });
    const j = (await r.json().catch(() => ({}))) as { ok?: boolean; result?: unknown; description?: string; parameters?: { migrate_to_chat_id?: number } };
    const out: TgResult = { ok: j.ok === true, status: r.status, description: hide(j.description ?? (r.ok ? "" : `HTTP ${r.status}`)) };
    if (j.result !== undefined) out.result = j.result;
    if (j.parameters?.migrate_to_chat_id) out.migrateTo = j.parameters.migrate_to_chat_id;
    return out;
  } catch (e) {
    return { ok: false, status: 0, description: hide(`réseau : ${String((e as { message?: string })?.message ?? e).slice(0, 120)}`) };
  }
}

/** Traduit une erreur Telegram en une phrase qui dit quoi faire. */
export function explainTelegram(r: TgResult): string {
  const d = r.description.toLowerCase();
  if (r.status === 401 || d.includes("unauthorized")) return "Le jeton du bot est refusé : recopiez-le depuis @BotFather (/mybots, votre bot, API Token), sans espace.";
  if (d.includes("chat not found")) return "Groupe introuvable : mauvais identifiant, ou le bot n'a pas été ajouté au groupe.";
  if (d.includes("kicked") || d.includes("not a member") || d.includes("bot was blocked")) return "Le bot n'est pas (ou plus) dans le groupe : ajoutez-le au groupe et rendez-le administrateur.";
  if (d.includes("not enough rights") || d.includes("have no rights") || d.includes("administrator rights")) return "Le bot n'a pas le droit d'écrire dans le groupe : rendez-le administrateur.";
  if (d.includes("thread not found")) return "TELEGRAM_SUPPORT_THREAD_ID est faux : supprimez cette variable ou mettez le bon numéro de sujet.";
  if (d.includes("group chat was upgraded")) return "Le groupe est devenu un supergroupe : son identifiant a changé (voir le Diagnostic).";
  if (r.status === 429) return "Telegram demande de ralentir : réessayez dans quelques secondes.";
  if (r.status === 0) return `Telegram est injoignable depuis le serveur (${r.description}).`;
  return `Telegram répond : ${r.description || `HTTP ${r.status}`}.`;
}

/** Envoie un message dans le groupe. Essaie l'identifiant configuré, puis l'adresse publique du groupe. */
export async function sendTelegram(text: string, button?: { text: string; url: string }): Promise<{ ok: boolean; reason: string; chat?: string }> {
  const token = secret("TELEGRAM_BOT_TOKEN");
  if (!token) return { ok: false, reason: "TELEGRAM_BOT_TOKEN absent des secrets du Worker." };
  const configured = normalizeChatId(secret("TELEGRAM_SUPPORT_CHAT_ID"));
  const targets = [...new Set([configured, `@${TELEGRAM_GROUP_HANDLE}`].filter((x): x is string => !!x))];
  const thread = Number(secret("TELEGRAM_SUPPORT_THREAD_ID"));
  const send = (chat: string) => telegramCall(token, "sendMessage", {
    chat_id: chat, text,
    ...(Number.isInteger(thread) && thread > 0 ? { message_thread_id: thread } : {}),
    ...(button ? { reply_markup: { inline_keyboard: [[{ text: button.text, url: button.url }]] } } : {}),
  });
  let reason = "Aucune destination.";
  for (const chat of targets) {
    let res = await send(chat);
    if (!res.ok && res.migrateTo) res = await send(String(res.migrateTo));
    if (res.ok) return { ok: true, reason: "", chat };
    reason = explainTelegram(res);
    if (res.status === 401) break;
  }
  return { ok: false, reason };
}

/** Envoie une image (PNG) avec légende dans le MÊME groupe que les notifications. Même ordre d'essai que sendTelegram. */
export async function sendTelegramPhoto(image: Blob, fileName: string, caption: string): Promise<{ ok: boolean; reason: string; chat?: string }> {
  const token = secret("TELEGRAM_BOT_TOKEN");
  if (!token) return { ok: false, reason: "TELEGRAM_BOT_TOKEN absent des secrets du Worker." };
  const configured = normalizeChatId(secret("TELEGRAM_SUPPORT_CHAT_ID"));
  const targets = [...new Set([configured, `@${TELEGRAM_GROUP_HANDLE}`].filter((x): x is string => !!x))];
  const thread = Number(secret("TELEGRAM_SUPPORT_THREAD_ID"));
  const hide = (t: string) => t.split(token).join("«jeton»");
  const send = async (chat: string): Promise<TgResult> => {
    try {
      const form = new FormData();
      form.set("chat_id", chat);
      form.set("caption", caption.slice(0, 1000));
      if (Number.isInteger(thread) && thread > 0) form.set("message_thread_id", String(thread));
      form.set("photo", image, fileName);
      const r = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, { method: "POST", body: form, signal: AbortSignal.timeout(20_000) });
      const j = (await r.json().catch(() => ({}))) as { ok?: boolean; description?: string; parameters?: { migrate_to_chat_id?: number } };
      const out: TgResult = { ok: j.ok === true, status: r.status, description: hide(j.description ?? (r.ok ? "" : `HTTP ${r.status}`)) };
      if (j.parameters?.migrate_to_chat_id) out.migrateTo = j.parameters.migrate_to_chat_id;
      return out;
    } catch (e) {
      return { ok: false, status: 0, description: hide(`réseau : ${String((e as { message?: string })?.message ?? e).slice(0, 120)}`) };
    }
  };
  let reason = "Aucune destination.";
  for (const chat of targets) {
    let res = await send(chat);
    if (!res.ok && res.migrateTo) res = await send(String(res.migrateTo));
    if (res.ok) return { ok: true, reason: "", chat };
    reason = explainTelegram(res);
    if (res.status === 401) break;
  }
  return { ok: false, reason };
}

export type DiagLine = { level: "ok" | "warn" | "bad"; label: string; detail: string };

/** Contrôle pas à pas : jeton, groupe, présence et droits du bot, puis (option) message d'essai. */
export async function telegramDiagnose(sendTest: boolean): Promise<DiagLine[]> {
  const out: DiagLine[] = [];
  const token = secret("TELEGRAM_BOT_TOKEN");
  if (!token) return [{ level: "bad", label: "Jeton du bot", detail: "TELEGRAM_BOT_TOKEN est absent des secrets du Worker. Lancez ./installer-identifiants.sh ou ajoutez-le dans Cloudflare (Workers, free-gain, Settings, Variables and Secrets)." }];
  const me = await telegramCall(token, "getMe");
  const bot = me.result as { id?: number; username?: string } | undefined;
  if (!me.ok || !bot?.id) return [{ level: "bad", label: "Jeton du bot", detail: explainTelegram(me) }];
  out.push({ level: "ok", label: "Jeton du bot", detail: `Valide : bot @${bot.username ?? "?"}.` });

  const rawId = secret("TELEGRAM_SUPPORT_CHAT_ID");
  const configured = normalizeChatId(rawId);
  if (!rawId) out.push({ level: "warn", label: "TELEGRAM_SUPPORT_CHAT_ID", detail: `Absent : le bot écrira dans @${TELEGRAM_GROUP_HANDLE} (il doit en être membre).` });
  else if (!configured) out.push({ level: "bad", label: "TELEGRAM_SUPPORT_CHAT_ID", detail: "Valeur inutilisable (lien d'invitation privé ou texte). Mettez l'identifiant du groupe, de la forme -1001234567890." });
  else if (!/^-?\d+$/.test(rawId.trim())) out.push({ level: "warn", label: "TELEGRAM_SUPPORT_CHAT_ID", detail: `Vous avez mis un lien ou un nom : converti en ${configured}. Ça marche si le bot est dans le groupe, l'identifiant numérique reste plus sûr.` });

  const seen = new Map<string, { id: number; title: string }>();
  for (const target of [...new Set([configured, `@${TELEGRAM_GROUP_HANDLE}`].filter((x): x is string => !!x))]) {
    const chat = await telegramCall(token, "getChat", { chat_id: target });
    const info = chat.result as { id?: number; title?: string; type?: string } | undefined;
    if (!chat.ok || typeof info?.id !== "number") { out.push({ level: "bad", label: `Groupe ${target}`, detail: explainTelegram(chat) }); continue; }
    seen.set(target, { id: info.id, title: info.title ?? "?" });
    const member = await telegramCall(token, "getChatMember", { chat_id: info.id, user_id: bot.id });
    const m = member.result as { status?: string; can_send_messages?: boolean } | undefined;
    if (!member.ok || !m?.status) out.push({ level: "bad", label: `Groupe « ${info.title ?? target} »`, detail: explainTelegram(member) });
    else if (m.status === "left" || m.status === "kicked") out.push({ level: "bad", label: `Groupe « ${info.title ?? target} »`, detail: "Le bot n'est pas dans ce groupe : ajoutez-le et rendez-le administrateur." });
    else if (m.status === "restricted" && m.can_send_messages === false) out.push({ level: "bad", label: `Groupe « ${info.title ?? target} »`, detail: "Le bot est restreint et ne peut pas écrire : rendez-le administrateur." });
    else out.push({ level: "ok", label: `Groupe « ${info.title ?? target} »`, detail: `Identifiant ${info.id}. Le bot y est ${m.status === "administrator" || m.status === "creator" ? "administrateur" : "membre"}.` });
  }
  const a = configured ? seen.get(configured) : undefined, b = seen.get(`@${TELEGRAM_GROUP_HANDLE}`);
  if (a && b && a.id !== b.id) out.push({ level: "warn", label: "Deux groupes différents", detail: `TELEGRAM_SUPPORT_CHAT_ID pointe vers « ${a.title} » (${a.id}), pas vers t.me/${TELEGRAM_GROUP_HANDLE} (${b.id}). Pour écrire dans t.me/${TELEGRAM_GROUP_HANDLE}, mettez TELEGRAM_SUPPORT_CHAT_ID=${b.id}.` });

  if (sendTest) {
    const r = await sendTelegram("✅ Test Free Gain : les alertes d'assistance arriveront ici.", { text: "Ouvrir l'espace agent", url: "https://richfreegain.com/agent" });
    out.push(r.ok ? { level: "ok", label: "Message d'essai", detail: `Envoyé dans ${r.chat ?? "le groupe"}. Vérifiez qu'il est bien arrivé.` } : { level: "bad", label: "Message d'essai", detail: r.reason });
  }
  return out;
}
