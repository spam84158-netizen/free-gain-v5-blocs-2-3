import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Camera, ImageUp, Loader2, Trash2, Check } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { db } from "@/lib/db";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/edit-profile")({
  head: () => ({ meta: [{ title: "Modifier mon profil — Christmas Free Gain" }, { name: "robots", content: "noindex" }] }),
  component: EditProfile,
});

const NAME_MIN = 2;
const NAME_MAX = 24;

/** Recadre la photo en carré et la réduit (256 px) : ~15 Ko, gardée directement dans le profil. */
async function toAvatar(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("image")); i.src = url; });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const ctx = c.getContext("2d");
    if (!ctx) throw new Error("canvas");
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 256, 256);
    return c.toDataURL("image/jpeg", 0.82);
  } finally { URL.revokeObjectURL(url); }
}

function EditProfile() {
  const { session, profile, refresh } = useAuth();
  const nav = useNavigate();
  const [name, setName] = useState(profile?.display_name ?? "");
  const [avatar, setAvatar] = useState<string | null>(profile?.avatar_url ?? null);
  const [busy, setBusy] = useState(false);
  const touched = useRef(false);
  // Le profil arrive après l'ouverture de la page : on remplit le champ une seule fois, sans écraser la saisie.
  if (profile && !touched.current && name === "" && profile.display_name) setName(profile.display_name);

  const clean = name.replace(/\s+/g, " ").trim();
  const valid = clean.length >= NAME_MIN && clean.length <= NAME_MAX;
  const changed = clean !== (profile?.display_name ?? "") || avatar !== (profile?.avatar_url ?? null);

  const pick = async (f: File | undefined) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) { toast.error("Choisissez une photo."); return; }
    try { setAvatar(await toAvatar(f)); touched.current = true; } catch { toast.error("Photo illisible, essayez-en une autre."); }
  };

  const save = async () => {
    if (!session || !valid || busy) return;
    setBusy(true);
    let error = (await db.rpc("update_my_profile", { _name: clean, _avatar: avatar })).error;
    // Base pas encore à jour (script 011 non lancé) : on tente la mise à jour directe.
    if (error && /could not find|does not exist|PGRST202/i.test(`${error.message} ${error.code ?? ""}`)) {
      error = (await supabase.from("profiles").update({ display_name: clean, avatar_url: avatar }).eq("id", session.user.id)).error;
    }
    setBusy(false);
    if (error) { toast.error("Modification impossible.", { description: "Lancez le script sql/pending/011-profil-modifiable.sql dans Supabase, puis réessayez." }); return; }
    await refresh();
    toast.success("Profil mis à jour.");
    nav({ to: "/profile" });
  };

  return (
    <div className="fg-content-page fg-stagger mx-auto w-full max-w-xl space-y-5 px-4 pb-10 pt-3">
      <div>
        <div className="eyebrow">Mon compte</div>
        <h1 className="font-display text-2xl font-extrabold">Modifier mon profil</h1>
      </div>

      <section className="ink-card flex flex-col items-center gap-4 p-5">
        <span className="relative flex size-32 items-center justify-center overflow-hidden rounded-full border-[3px] border-edge bg-fg-yellow font-display text-5xl font-extrabold text-ink" style={{ boxShadow: "0 5px 0 var(--edge-shadow)" }}>
          {avatar ? <img src={avatar} alt="Ma photo de profil" className="size-full object-cover" /> : (clean[0] ?? "?").toUpperCase()}
        </span>
        <div className="grid w-full grid-cols-2 gap-2 text-sm font-bold">
          <label className="ink-btn press flex cursor-pointer items-center justify-center gap-2 bg-fg-yellow text-ink"><Camera className="size-4" />Prendre
            <input type="file" accept="image/*" capture="user" className="sr-only" onChange={(e) => void pick(e.target.files?.[0])} /></label>
          <label className="ink-btn press flex cursor-pointer items-center justify-center gap-2 bg-cream text-ink"><ImageUp className="size-4" />Galerie
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => void pick(e.target.files?.[0])} /></label>
        </div>
        {avatar && <button type="button" onClick={() => { setAvatar(null); touched.current = true; }} className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground underline underline-offset-4"><Trash2 className="size-3.5" />Retirer la photo</button>}
      </section>

      <section className="ink-card space-y-2 p-4">
        <label htmlFor="pname" className="block font-display text-sm font-bold">Nom de profil</label>
        <input id="pname" value={name} maxLength={NAME_MAX} autoComplete="nickname"
          onChange={(e) => { touched.current = true; setName(e.target.value); }}
          placeholder="Votre nom ou pseudo"
          className="min-h-12 w-full rounded-2xl border-2 border-edge bg-card px-3 text-base outline-none focus-visible:ring-2" />
        <p className="flex justify-between text-xs text-muted-foreground"><span>{NAME_MIN} à {NAME_MAX} caractères</span><span className="num">{clean.length}/{NAME_MAX}</span></p>
        <p className="text-xs text-muted-foreground">Adresse e-mail : <span className="font-semibold text-foreground">{profile?.email ?? "—"}</span> (non modifiable)</p>
      </section>

      <button type="button" onClick={() => void save()} disabled={!valid || !changed || busy} className="ink-btn w-full bg-fg-red text-white disabled:opacity-40">
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}Enregistrer
      </button>
    </div>
  );
}
