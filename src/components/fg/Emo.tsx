import { useState } from "react";
// Emojis en 3D brillant (Fluent de Microsoft, licence MIT), identiques sur tous les téléphones.
const BASE = "https://cdn.jsdelivr.net/npm/@lobehub/fluent-emoji-3d@1.1.0/assets/";
const EMOJI = /(\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*)/u;
const code = (e: string) => Array.from(e, (c) => c.codePointAt(0)!.toString(16)).join("-");

export function Emo({ e, className = "" }: { e: string; className?: string }) {
  // Image absente : on garde l'emoji du téléphone. C'est React qui remplace l'image (modifier la page à la main la fait planter).
  const [failed, setFailed] = useState("");
  if (failed === e) return <>{e}</>;
  return <img src={`${BASE}${code(e)}.webp`} alt={e} draggable={false} className={`fg-emo ${className}`} onError={() => setFailed(e)} />;
}

/** Remplace les emojis d'un texte (annonces de l'admin, bandeau…). */
export function EmoText({ text }: { text: string }) {
  return <>{text.split(EMOJI).map((p, i) => (i % 2 ? <Emo key={`${i}${p}`} e={p} /> : p))}</>;
}
