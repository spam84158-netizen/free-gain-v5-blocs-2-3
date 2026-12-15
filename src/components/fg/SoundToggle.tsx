import { Volume2, VolumeX } from "lucide-react";
import { useSoundSetting } from "@/lib/use-sound";

/** Header control to mute or unmute game sounds (saved on this device). */
export function SoundToggle() {
  const { on, toggle } = useSoundSetting();
  return (
    <button type="button" aria-label={on ? "Couper le son" : "Activer le son"} onClick={toggle} className="ink-btn flex size-11 shrink-0 items-center justify-center !p-0 bg-cream text-ink">
      {on ? <Volume2 className="size-4" /> : <VolumeX className="size-4 text-muted-foreground" />}
    </button>
  );
}
