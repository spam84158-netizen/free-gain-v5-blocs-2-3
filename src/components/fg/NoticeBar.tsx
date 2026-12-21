// Le bandeau « Flash info » est toujours affiché : plus de réglage pour le masquer ou le réduire.
try { if (typeof localStorage !== "undefined") localStorage.removeItem("fg-notice"); } catch { /* ignore */ }

import { EmoText } from "./Emo";

/** Bandeau défilant « Flash info » affiché tout en haut de chaque page. */
const MESSAGES = [
  "🚫 Ce site n'est pas fait pour blanchir de l'argent — toute opération suspecte est refusée et peut être signalée aux autorités.",
  "💸 Retrait dès 2 000 F CFA — pièce d'identité demandée à partir de 10 000 F CFA.",
  "🎁 Parrainez un ami vérifié et gagnez 1 000 F CFA.",
  "🔞 Jeu réservé aux adultes (18+). Jouez avec modération.",
];

export function NoticeBar() {
  // Le contenu est dupliqué : l'animation avance de -50 % puis reboucle sans saut visible.
  const row = (hidden: boolean) => (
    <div className="flex shrink-0 items-center" aria-hidden={hidden || undefined}>
      {MESSAGES.map((m) => (
        <span key={m} className="flex items-center whitespace-nowrap px-6">
          <span><EmoText text={m} /></span>
          <span className="ml-12 inline-block size-1.5 rounded-full bg-ink" aria-hidden="true" />
        </span>
      ))}
    </div>
  );
  return (
    <div role="note" aria-label="Flash info" className="fg-notice overflow-hidden border-b-2 border-edge bg-fg-yellow py-1.5 text-[12px] font-bold text-ink">
      <div className="fg-notice-track flex w-max animate-marquee-notice">
        {row(false)}
        {row(true)}
      </div>
    </div>
  );
}
