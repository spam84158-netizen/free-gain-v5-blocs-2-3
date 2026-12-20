import { isVideoUrl } from "@/lib/media";

/** Photo ou vidéo d'une annonce. La vidéo a ses commandes et ne démarre pas toute seule (le son surprend). */
export function BroadcastMedia({ url, className }: { url: string; className?: string }) {
  if (isVideoUrl(url)) {
    return <video src={url} controls playsInline preload="metadata" className={`${(className ?? "").replace("object-cover", "")} bg-black object-contain`} />;
  }
  return <img src={url} alt="" className={className} />;
}
