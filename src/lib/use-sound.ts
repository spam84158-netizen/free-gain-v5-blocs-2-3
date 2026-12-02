import { useEffect, useState } from "react";
import { setSoundOn, sfx, soundOn } from "@/lib/sfx";

/** Shared, persisted sound setting used by both the header and every game page. */
export function useSoundSetting() {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const read = () => setOn(soundOn());
    read();
    window.addEventListener("fg-sound-change", read);
    return () => window.removeEventListener("fg-sound-change", read);
  }, []);
  const toggle = () => {
    const next = !on;
    setSoundOn(next);
    setOn(next);
    window.dispatchEvent(new Event("fg-sound-change"));
    if (next) sfx("tick");
  };
  return { on, toggle };
}
