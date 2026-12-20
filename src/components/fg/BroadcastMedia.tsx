import { isVideoUrl } from "@/lib/media";

/**
 * Photo ou vidéo d'une annonce, toujours ENTIÈRE et adaptée à la taille de l'application :
 * jamais plus large que son cadre, jamais plus haute que la moitié de l'écran (hauteur de la fenêtre, donc elle suit
 * le réglage « Taille de l'application »), proportions respectées, aucune découpe.
 * `className` ne sert qu'aux marges (ex. « mb-3 »).
 */
export function BroadcastMedia({ url, className }: { url: string; className?: string }) {
  const extra = className ?? "";
  if (isVideoUrl(url)) {
    return <video src={url} controls playsInline preload="metadata" className={`mx-auto block h-auto max-h-[50dvh] w-full max-w-full rounded-xl bg-black object-contain ${extra}`} />;
  }
  return <img src={url} alt="" loading="lazy" decoding="async" className={`mx-auto block h-auto max-h-[50dvh] w-auto max-w-full rounded-xl object-contain ${extra}`} />;
}
