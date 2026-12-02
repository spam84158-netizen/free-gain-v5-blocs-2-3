import { Volume2, VolumeX } from "lucide-react";
import { useSoundSetting } from "@/lib/use-sound";

/** Header control to mute or unmute game sounds (saved on this device). */
export function SoundToggle() {
  const { on, toggle } = useSoundSetting();
  return (
    <button aria-label={on ? "Couper le son" : "Activer le son"} onClick={toggle} className="press flex size-8 shrink-0 items-center justify-center rounded-full border bg-card">
      {on ? <Volume2 className="size-3.5" /> : <VolumeX className="size-3.5 text-muted-foreground" />}
    </button>
  );
}
