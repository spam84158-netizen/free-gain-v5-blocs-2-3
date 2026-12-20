/** Maximum de comptes différents utilisables sur un même appareil (navigateur). */
export const MAX_DEVICE_ACCOUNTS = 3;
const KEY = "fg-device-accounts";
const read = (): string[] => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown; return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []; } catch { return []; } };
/** Enregistre le compte ; renvoie false si c'est un 4e compte différent (refusé). */
export function registerDeviceAccount(uid: string): boolean {
  const list = read();
  if (list.includes(uid)) return true;
  if (list.length >= MAX_DEVICE_ACCOUNTS) return false;
  try { localStorage.setItem(KEY, JSON.stringify([...list, uid])); } catch { /* stockage indisponible : on laisse passer */ }
  return true;
}
