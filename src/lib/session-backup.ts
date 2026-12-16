/**
 * Copie de secours de la connexion (jeton de renouvellement uniquement).
 * Pourquoi : certains navigateurs de téléphone (onglet Chrome ouvert depuis Telegram/TikTok, WebView, mode
 * économie de stockage) vident le localStorage quand le site est mis à jour ou rechargé : le joueur se
 * retrouvait déconnecté. Le jeton est donc gardé aussi dans IndexedDB et dans un cookie ; au démarrage, si la
 * session normale a disparu, on la reprend depuis cette copie.
 * Une déconnexion voulue par le joueur efface toujours la copie (clearSessionBackup).
 */
const DB = "fg-session";
const STORE = "kv";
const KEY = "rt";
const COOKIE = "fg_rt";

const idb = (): Promise<IDBDatabase | null> =>
  new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") return resolve(null);
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => { req.result.createObjectStore(STORE); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch { resolve(null); }
  });

async function idbSet(value: string | null) {
  const db = await idb();
  if (!db) return;
  await new Promise<void>((done) => {
    try {
      const tx = db.transaction(STORE, "readwrite");
      if (value === null) tx.objectStore(STORE).delete(KEY); else tx.objectStore(STORE).put(value, KEY);
      tx.oncomplete = () => { db.close(); done(); };
      tx.onerror = () => { db.close(); done(); };
      tx.onabort = () => { db.close(); done(); };
    } catch { done(); }
  });
}

async function idbGet(): Promise<string | null> {
  const db = await idb();
  if (!db) return null;
  return new Promise((done) => {
    try {
      const r = db.transaction(STORE, "readonly").objectStore(STORE).get(KEY);
      r.onsuccess = () => { db.close(); done(typeof r.result === "string" ? r.result : null); };
      r.onerror = () => { db.close(); done(null); };
    } catch { done(null); }
  });
}

function cookieSet(value: string | null) {
  try {
    const secure = location.protocol === "https:" ? "; Secure" : "";
    document.cookie = value === null
      ? `${COOKIE}=; Max-Age=0; Path=/; SameSite=Lax${secure}`
      : `${COOKIE}=${encodeURIComponent(value)}; Max-Age=${60 * 60 * 24 * 180}; Path=/; SameSite=Lax${secure}`;
  } catch { /* cookies indisponibles */ }
}
function cookieGet(): string | null {
  try {
    const m = document.cookie.split("; ").find((c) => c.startsWith(`${COOKIE}=`));
    return m ? decodeURIComponent(m.slice(COOKIE.length + 1)) || null : null;
  } catch { return null; }
}

let persistAsked = false;
/** Demande au navigateur de ne jamais vider le stockage du site (connexion comprise) quand il manque de place. */
function askPersistentStorage() {
  if (persistAsked) return;
  persistAsked = true;
  try { void navigator.storage?.persist?.().catch(() => undefined); } catch { /* non pris en charge */ }
}

/**
 * Garde le jeton de renouvellement de la session en cours.
 * Le cookie est écrit tout de suite ; la promesse rendue se termine quand IndexedDB a fini d'écrire :
 * à ATTENDRE avant tout rechargement de la page (sinon l'écriture est coupée et une ancienne copie, déjà
 * périmée par le renouvellement du jeton, reste en place — cause des déconnexions à la mise à jour).
 */
export function saveSessionBackup(refreshToken: string | null | undefined): Promise<void> {
  if (typeof window === "undefined" || !refreshToken) return Promise.resolve();
  askPersistentStorage();
  cookieSet(refreshToken);
  return idbSet(refreshToken).catch(() => undefined);
}

/**
 * Jetons gardés en secours, le plus récent d'abord (le cookie est écrit de façon synchrone, donc au moins aussi
 * frais qu'IndexedDB), sans doublon. La reprise les essaie tous avant de renoncer.
 */
export async function readSessionBackups(): Promise<string[]> {
  if (typeof window === "undefined") return [];
  const list = [cookieGet(), await idbGet()].filter((x): x is string => !!x);
  return [...new Set(list)];
}

/** Jeton de secours le plus récent, ou null. */
export async function readSessionBackup(): Promise<string | null> {
  return (await readSessionBackups())[0] ?? null;
}

/** À appeler quand le joueur se déconnecte volontairement : plus aucune reprise automatique. */
export async function clearSessionBackup() {
  if (typeof window === "undefined") return;
  cookieSet(null);
  await idbSet(null);
}
