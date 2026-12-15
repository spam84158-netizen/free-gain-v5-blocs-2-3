import { useEffect, useState } from "react";
import { getVolume, setSoundOn, setVolume, sfx, soundOn } from "@/lib/sfx";

/** Réglage du son partagé (en-tête, jeux, profil) : activé ou coupé, et volume de 0 à 100 %. */
export function useSoundSetting() {
  const [on, setOn] = useState(true);
  const [volume, setVol] = useState(80);
  useEffect(() => {
    const read = () => { setOn(soundOn()); setVol(getVolume()); };
    read();
    window.addEventListener("fg-sound-change", read);
    return () => window.removeEventListener("fg-sound-change", read);
  }, []);
  const toggle = () => {
    const next = !on;
    setSoundOn(next);
    setOn(next);
    window.dispatchEvent(new Event("fg-sound-change"));
    if (next) sfx("click");
  };
  /** Régler le volume réactive le son ; 0 % le coupe. */
  const changeVolume = (v: number) => {
    setVolume(v);
    setSoundOn(v > 0);
    setVol(v); setOn(v > 0);
    window.dispatchEvent(new Event("fg-sound-change"));
  };
  return { on, toggle, volume, changeVolume, preview: () => sfx("click") };
}
