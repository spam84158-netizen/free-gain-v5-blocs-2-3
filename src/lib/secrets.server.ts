// Lecture des secrets du Worker (clés IA, jeton Telegram…), côté serveur uniquement.
// Les valeurs collées à la main arrivent souvent avec un espace, un retour à la ligne, des guillemets ou « Bearer » devant :
// on les nettoie ici, sinon un service refuse une clé pourtant bonne (erreur 401).
export function secret(name: string): string | undefined {
  const raw = typeof process !== "undefined" && process.env ? process.env[name] : undefined;
  if (!raw) return undefined;
  let v = raw.replace(/\r/g, "").trim();
  v = v.replace(/^(["'`])([\s\S]*)\1$/, "$2").trim();
  v = v.replace(/^Bearer\s+/i, "").trim();
  return v || undefined;
}
