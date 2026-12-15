import { Volume1, Volume2, VolumeX } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useSoundSetting } from "@/lib/use-sound";
import { cn } from "@/lib/utils";

/** Curseur de volume 0–100 % avec bouton muet. Réutilisé dans l'en-tête, les jeux et le profil. */
export function VolumeSlider({ className }: { className?: string }) {
  const { on, toggle, volume, changeVolume, preview } = useSoundSetting();
  const shown = on ? volume : 0;
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <button type="button" onClick={toggle} aria-label={on ? "Couper le son" : "Activer le son"} aria-pressed={on} className="fg-iconbtn !size-9 shrink-0">
        {!on || shown === 0 ? <VolumeX className="size-4" /> : shown < 50 ? <Volume1 className="size-4" /> : <Volume2 className="size-4" />}
      </button>
      <input
        type="range" min={0} max={100} step={5} value={shown}
        onChange={(e) => changeVolume(Number(e.target.value))}
        onPointerUp={preview} onKeyUp={preview}
        aria-label="Volume des sons" className="fg-range min-w-0 flex-1"
        style={{ "--fill": `${shown}%` } as React.CSSProperties}
      />
      <span className="num w-10 shrink-0 text-right text-xs font-bold">{shown} %</span>
    </div>
  );
}

/** Bouton son : un appui ouvre le réglage du volume. */
export function SoundToggle({ className }: { className?: string }) {
  const { on, volume } = useSoundSetting();
  const muted = !on || volume === 0;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" aria-label="Régler le son" className={cn("fg-iconbtn shrink-0", className)}>
          {muted ? <VolumeX className="size-4 opacity-60" /> : <Volume2 className="size-4" />}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 rounded-2xl border-2 border-edge bg-card p-3 text-foreground">
        <div className="eyebrow mb-2">Sons du jeu</div>
        <VolumeSlider />
      </PopoverContent>
    </Popover>
  );
}
