import { useEffect, useState } from "react";
import { DEFAULT_VOLUME, getVolume, setSoundOn, setVolume as saveVolume, sfx, soundOn } from "@/lib/sfx";

/** Réglage du son partagé (en-tête, jeux, profil), gardé sur l'appareil. */
export function useSoundSetting() {
  const [on, setOn] = useState(true);
  const [volume, setVol] = useState(DEFAULT_VOLUME);
  useEffect(() => {
    const read = () => { setOn(soundOn()); setVol(getVolume()); };
    read();
    window.addEventListener("fg-sound-change", read);
    return () => window.removeEventListener("fg-sound-change", read);
  }, []);
  const toggle = () => {
    const next = !on;
    setSoundOn(next);
    window.dispatchEvent(new Event("fg-sound-change"));
    if (next) sfx("click");
  };
  /** Volume de 0 à 100 %. */
  const setVolume = (v: number) => {
    saveVolume(v);
    window.dispatchEvent(new Event("fg-sound-change"));
  };
  return { on, toggle, volume, setVolume };
}
