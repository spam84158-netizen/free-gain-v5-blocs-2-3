#!/usr/bin/env node
// Outils Free Gain compatibles Termux (Android) : AUCUN appel à Wrangler, uniquement l'API REST Cloudflare.
// Sans dépendance (Node 18+). Les valeurs secrètes ne sont JAMAIS affichées : toute sortie est « caviardée ».
//
// Usage (depuis le dossier du projet) :
//   node scripts/fg-tools.mjs cf-check         vérifie le jeton API Cloudflare, l'Account ID et le Worker
//   node scripts/fg-tools.mjs secrets          envoie les secrets au Worker « free-gain » (API REST)
//   node scripts/fg-tools.mjs groq-test        teste Groq (openai/gpt-oss-120b par défaut)
//   node scripts/fg-tools.mjs gemini-test      teste Gemini (facultatif)
//   node scripts/fg-tools.mjs telegram-test [--send]   teste le bot (et envoie un message d'essai avec --send)
//   node scripts/fg-tools.mjs telegram-find-id  affiche l'identifiant des groupes vus par le bot
//   node scripts/fg-tools.mjs diag             lit /api/diag du site en ligne (nécessite DIAG_KEY)
//   node scripts/fg-tools.mjs ensure-diag-key  crée DIAG_KEY dans le fichier s'il manque (ajout seulement)
// Variables facultatives : FG_ENV_FILE, FG_WORKER (défaut free-gain), FG_SITE, et pour les tests locaux
// FG_CF_API / FG_GROQ_API / FG_TG_API / FG_GEMINI_API (adresses de remplacement).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ENV_FILE = process.env.FG_ENV_FILE || path.join(ROOT, "IDENTIFIANTS-A-REMPLIR.env");
const WORKER = process.env.FG_WORKER || "free-gain";
const SITE = (process.env.FG_SITE || "https://richfreegain.com").replace(/\/+$/, "");
const CF = (process.env.FG_CF_API || "https://api.cloudflare.com/client/v4").replace(/\/+$/, "");
const GROQ = (process.env.FG_GROQ_API || "https://api.groq.com/openai/v1").replace(/\/+$/, "");
const TG = (process.env.FG_TG_API || "https://api.telegram.org").replace(/\/+$/, "");
const GEMINI = (process.env.FG_GEMINI_API || "https://generativelanguage.googleapis.com/v1beta/models").replace(/\/+$/, "");
const GROQ_DEFAULT_MODEL = "openai/gpt-oss-120b";

const C = process.stdout.isTTY ? { g: "\x1b[32m", r: "\x1b[31m", y: "\x1b[33m", n: "\x1b[0m" } : { g: "", r: "", y: "", n: "" };
let secretsSeen = [];
const redact = (s) => {
  let out = String(s);
  for (const v of secretsSeen) if (v && v.length >= 6) out = out.split(v).join("«masqué»");
  return out;
};
const say = (s) => console.log(redact(s));
const ok = (s) => say(`${C.g}✅ ${s}${C.n}`);
const ko = (s) => say(`${C.r}❌ ${s}${C.n}`);
const wa = (s) => say(`${C.y}⚠️  ${s}${C.n}`);

/** Lit le fichier d'identifiants : tolère BOM, fins de ligne Windows, espaces, guillemets, « export », dernière ligne sans saut de ligne. */
export function parseEnv(text) {
  const out = {};
  for (const raw of String(text).replace(/^\uFEFF/, "").split(/\r\n|\r|\n/)) {
    let line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    line = line.replace(/^export\s+/i, "");
    const i = line.indexOf("=");
    if (i < 1) continue;
    const key = line.slice(0, i).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    let v = line.slice(i + 1).trim();
    v = v.replace(/^(["'`])([\s\S]*)\1$/, "$2").trim();      // guillemets autour de la valeur
    v = v.replace(/^["'`]+|["'`]+$/g, "").trim();            // guillemets orphelins
    v = v.replace(/^Bearer\s+/i, "").trim();                 // « Bearer » collé par erreur
    if (v) out[key] = v;                                     // une valeur vide n'écrase jamais une valeur trouvée avant
  }
  return out;
}

function loadEnv() {
  if (!fs.existsSync(ENV_FILE)) {
    ko(`Fichier introuvable : ${ENV_FILE}`);
    say("   → recréez IDENTIFIANTS-A-REMPLIR.env à partir de votre sauvegarde ou du fichier modele-identifiants.txt livré à part.");
    process.exit(1);
  }
  const env = parseEnv(fs.readFileSync(ENV_FILE, "utf8"));
  secretsSeen = Object.values(env);
  return env;
}

async function http(url, init = {}, ms = 25000) {
  try {
    const r = await fetch(url, { ...init, signal: AbortSignal.timeout(ms) });
    const text = await r.text();
    let json; try { json = JSON.parse(text); } catch { /* texte brut */ }
    return { status: r.status, text, json };
  } catch (e) {
    return { status: 0, text: "", json: undefined, error: String(e?.cause?.code || e?.message || e) };
  }
}
const cfErr = (r) => {
  if (r.status === 0) return `aucune réponse (${r.error}) : vérifiez la connexion Internet du téléphone`;
  const e = r.json?.errors?.[0];
  return `HTTP ${r.status}${e ? ` · code ${e.code} · ${e.message}` : ` · ${r.text.slice(0, 160).replace(/\s+/g, " ")}`}`;
};

/** Vérifie les deux variables Cloudflare dans le fichier. Retourne { token, account } ou quitte avec une erreur précise. */
function cfCreds(env) {
  const token = env.CLOUDFLARE_API_TOKEN, account = env.CLOUDFLARE_ACCOUNT_ID;
  let bad = false;
  if (!token) { ko(`CLOUDFLARE_API_TOKEN est absent ou vide dans ${path.basename(ENV_FILE)}`); bad = true; }
  else if (/\s/.test(token)) { ko("CLOUDFLARE_API_TOKEN contient des espaces : recopiez-le entier, sur une seule ligne"); bad = true; }
  if (!account) { ko(`CLOUDFLARE_ACCOUNT_ID est absent ou vide dans ${path.basename(ENV_FILE)}`); bad = true; }
  else if (!/^[0-9a-f]{32}$/i.test(account)) { ko(`CLOUDFLARE_ACCOUNT_ID invalide : 32 caractères hexadécimaux attendus, ${account.length} trouvés`); bad = true; }
  if (bad) process.exit(1);
  return { token, account };
}
const cf = (token, p, init = {}) => http(`${CF}${p}`, { ...init, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init.headers || {}) } });

async function cfCheck(env, { quiet = false } = {}) {
  const { token, account } = cfCreds(env);
  let fatal = false;
  // 1) Jeton : jeton utilisateur, puis jeton de compte.
  let v = await cf(token, "/user/tokens/verify");
  if (!(v.json?.success && v.json?.result?.status === "active")) v = await cf(token, `/accounts/${account}/tokens/verify`);
  if (v.json?.success && v.json?.result?.status === "active") ok("Jeton API Cloudflare valide et actif");
  else if (v.json?.result?.status) { ko(`Jeton API Cloudflare non actif (statut : ${v.json.result.status}) : recréez-le dans Cloudflare > Mon profil > Jetons API`); fatal = true; }
  else { ko(`Jeton API Cloudflare refusé — ${cfErr(v)}`); say("   → jeton invalide, expiré ou révoqué : recréez-le (modèle « Modifier les Workers Cloudflare »)."); fatal = true; }
  if (fatal) return false;
  // 2) Account ID : lecture directe, sinon liste des comptes visibles.
  const a = await cf(token, `/accounts/${account}`);
  let accountOk = a.status === 200 && a.json?.success;
  if (accountOk) ok(`Account ID valide (compte « ${a.json.result?.name ?? "?"} »)`);
  // 3) Droits Workers sur ce compte.
  const w = await cf(token, `/accounts/${account}/workers/scripts/${WORKER}/settings`);
  const workersOk = w.status === 200 || (w.status === 404 && /10007|not.?found/i.test(w.text));
  if (w.status === 200) { ok(`Droit « Workers Scripts » présent et Worker « ${WORKER} » trouvé`); accountOk = true; }
  else if (w.status === 404 && workersOk) { ok("Droit « Workers Scripts » présent"); wa(`Le Worker « ${WORKER} » n'existe pas encore sur ce compte : déployez-le d'abord (GitHub Actions, voir README).`); accountOk = true; }
  if (!accountOk) {
    const list = await cf(token, "/accounts?per_page=50");
    const names = (list.json?.result ?? []).map((x) => `${x.name} (${String(x.id).slice(0, 6)}…)`);
    ko(`Account ID refusé — ${cfErr(a)}`);
    if (names.length) say(`   → ce jeton voit seulement : ${names.join(", ")}. Vérifiez CLOUDFLARE_ACCOUNT_ID.`);
    else say("   → l'Account ID est faux, ou le jeton n'est pas limité à ce compte / n'a pas le droit « Workers Scripts : Modifier ».");
    return false;
  }
  if (a.status !== 200) wa(`Droit « Paramètres du compte : Lecture » absent (facultatif) — ${cfErr(a)}`);
  if (!workersOk) { ko(`Droit « Workers Scripts : Modifier » manquant — ${cfErr(w)}`); say("   → ajoutez la permission Compte > Workers Scripts > Modifier au jeton."); return false; }
  // 4) Domaine (lecture seule, information).
  const d = await cf(token, `/accounts/${account}/workers/domains?service=${encodeURIComponent(WORKER)}`);
  if (d.status === 200) {
    const hosts = (d.json?.result ?? []).map((x) => x.hostname);
    if (hosts.includes("richfreegain.com")) ok("Domaine richfreegain.com bien rattaché au Worker (non modifié)");
    else if (!quiet) wa(`Domaine richfreegain.com non listé pour le Worker (domaines vus : ${hosts.join(", ") || "aucun"}). Rien n'a été modifié.`);
  }
  return true;
}

async function pushSecrets(env) {
  if (!(await cfCheck(env, { quiet: true }))) { ko("Envoi annulé : corrigez d'abord les erreurs ci-dessus."); process.exit(1); }
  const { token, account } = cfCreds(env);
  const names = Object.keys(env).filter((k) => !k.startsWith("CLOUDFLARE_")); // les accès Cloudflare ne servent pas au Worker
  if (!names.length) { ko("Aucun secret à envoyer."); process.exit(1); }
  let fails = 0;
  for (const name of names) {
    const r = await cf(token, `/accounts/${account}/workers/scripts/${WORKER}/secrets`, { method: "PUT", body: JSON.stringify({ name, text: env[name], type: "secret_text" }) });
    if ((r.status === 200 || r.status === 201) && r.json?.success === true) ok(`Secret envoyé : ${name}`);
    else { fails++; ko(`Secret refusé : ${name} — ${cfErr(r)}`); if (r.status === 404) { say(`   → le Worker « ${WORKER} » n'existe pas : déployez-le d'abord.`); break; } if (r.status === 403) { say("   → permission « Workers Scripts : Modifier » manquante sur le jeton."); break; } }
  }
  const l = await cf(token, `/accounts/${account}/workers/scripts/${WORKER}/secrets`);
  if (l.status === 200) {
    const present = new Set((l.json?.result ?? []).map((x) => x.name));
    const missing = names.filter((n) => !present.has(n));
    if (missing.length) { fails++; ko(`Absents du Worker après envoi : ${missing.join(", ")}`); } else ok(`Vérification : ${names.length} secret(s) présent(s) sur le Worker « ${WORKER} »`);
  } else wa(`Liste des secrets non relue — ${cfErr(l)}`);
  process.exit(fails ? 1 : 0);
}

async function groqTest(env) {
  const key = env.GROQ_API_KEY; if (!key) { wa(`GROQ_API_KEY vide dans ${path.basename(ENV_FILE)}`); process.exit(1); }
  const model = env.GROQ_MODEL || GROQ_DEFAULT_MODEL;
  const r = await http(`${GROQ}/chat/completions`, { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model, messages: [{ role: "user", content: "Réponds seulement OK" }], max_completion_tokens: 1024, ...(model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low" } : {}) }) });
  const text = r.json?.choices?.[0]?.message?.content?.trim();
  if (r.status === 200 && text) ok(`Groq : la clé fonctionne avec ${model} (réponse reçue)`);
  else if (r.status === 200) { ko(`Groq : ${model} répond mais le texte est vide`); process.exit(1); }
  else { ko(`Groq : code ${r.status || "aucune réponse"} avec ${model} — ${redact((r.json?.error?.message ?? r.error ?? r.text).toString().slice(0, 200))}`); if (r.status === 401) say("   → clé refusée : créez-en une sur console.groq.com/keys."); if (r.status === 404 || r.status === 400) say("   → modèle refusé : vérifiez GROQ_MODEL (laissez vide pour openai/gpt-oss-120b)."); process.exit(1); }
}

async function geminiTest(env) {
  const key = env.GEMINI_API_KEY; if (!key) { wa("GEMINI_API_KEY vide (facultatif si Groq marche)"); return; }
  const r = await http(`${GEMINI}/gemini-flash-latest:generateContent`, { method: "POST", headers: { "x-goog-api-key": key, "Content-Type": "application/json" }, body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "Réponds seulement OK" }] }] }) });
  if (r.status === 200) ok("Gemini : la clé fonctionne"); else { ko(`Gemini : code ${r.status || "aucune réponse"}`); if (/^AQ\./.test(key)) say("   → clé au format « AQ. » souvent refusée : créez une clé « AIza… » dans Google AI Studio."); }
}

async function telegramTest(env, send) {
  const t = env.TELEGRAM_BOT_TOKEN, chat = env.TELEGRAM_SUPPORT_CHAT_ID;
  if (!t) { ko("TELEGRAM_BOT_TOKEN vide"); process.exit(1); }
  const me = await http(`${TG}/bot${t}/getMe`);
  if (me.status === 200 && me.json?.ok) ok(`Telegram : jeton valide (@${me.json.result?.username ?? "?"})`); else { ko(`Telegram : jeton refusé (code ${me.status || "aucune réponse"})`); process.exit(1); }
  if (!chat) { wa("TELEGRAM_SUPPORT_CHAT_ID vide"); return; }
  if (!send) { say("   (envoi d'un message d'essai : ajoutez --send)"); return; }
  const m = await http(`${TG}/bot${t}/sendMessage`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chat_id: chat, text: "✅ Test Free Gain : le bot peut écrire dans ce groupe." }) });
  if (m.status === 200 && m.json?.ok) ok("Telegram : message d'essai envoyé au groupe"); else { ko(`Telegram : envoi refusé (code ${m.status || "aucune réponse"}) — ${redact((m.json?.description ?? "").toString())}`); say("   → ajoutez le bot au groupe et rendez-le administrateur."); process.exit(1); }
}

async function telegramFindId(env) {
  const t = env.TELEGRAM_BOT_TOKEN; if (!t) { ko("TELEGRAM_BOT_TOKEN vide"); process.exit(1); }
  const r = await http(`${TG}/bot${t}/getUpdates`);
  if (!(r.status === 200 && r.json?.ok)) { ko(`Telegram : jeton refusé (code ${r.status || "aucune réponse"})`); process.exit(1); }
  const seen = new Map();
  for (const u of r.json.result ?? []) { const c = (u.message ?? u.channel_post ?? u.my_chat_member)?.chat; if (c && c.id < 0) seen.set(c.id, c.title ?? "(sans titre)"); }
  if (!seen.size) { wa("Aucun groupe vu : ajoutez le bot au groupe et envoyez un message dedans, puis relancez."); return; }
  for (const [id, title] of seen) console.log(`Groupe « ${title} » → TELEGRAM_SUPPORT_CHAT_ID=${id}`); // identifiant de groupe : pas un secret, donc non masqué
}

function ensureDiagKey(env) {
  if (env.DIAG_KEY) return env.DIAG_KEY;
  const key = crypto.randomBytes(18).toString("hex");
  const cur = fs.readFileSync(ENV_FILE, "utf8");
  fs.appendFileSync(ENV_FILE, `${cur.length && !cur.endsWith("\n") ? "\n" : ""}DIAG_KEY=${key}\n`); // ajout seulement : rien n'est réécrit
  ok("DIAG_KEY créée dans le fichier d'identifiants (ajout, rien d'écrasé)");
  secretsSeen.push(key); env.DIAG_KEY = key; return key;
}

async function diag(env) {
  const key = env.DIAG_KEY; if (!key) { ko("DIAG_KEY absente : lancez d'abord « secrets »."); process.exit(1); }
  const r = await http(`${SITE}/api/diag?send=1`, { headers: { "x-diag-key": key } }, 90000);
  if (r.status === 200) say(r.text);
  else if (r.status === 404) { ko("Page de diagnostic absente : déployez la version 58 (ou plus récente)."); process.exit(1); }
  else if (r.status === 403) { ko("DIAG_KEY refusée : relancez « secrets » pour la renvoyer au Worker."); process.exit(1); }
  else { ko(`Réponse inattendue du site (code ${r.status || "aucune réponse"})`); process.exit(1); }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const [cmd, ...args] = process.argv.slice(2);
  const env = cmd && cmd !== "help" ? loadEnv() : {};
  switch (cmd) {
    case "cf-check": process.exit((await cfCheck(env)) ? 0 : 1); break;
    case "secrets": ensureDiagKey(env); await pushSecrets(env); break;
    case "ensure-diag-key": ensureDiagKey(env); break;
    case "groq-test": await groqTest(env); break;
    case "gemini-test": await geminiTest(env); break;
    case "telegram-test": await telegramTest(env, args.includes("--send")); break;
    case "telegram-find-id": await telegramFindId(env); break;
    case "diag": await diag(env); break;
    default: console.log("Commandes : cf-check | secrets | groq-test | gemini-test | telegram-test [--send] | telegram-find-id | diag | ensure-diag-key"); process.exit(cmd ? 1 : 0);
  }
}
