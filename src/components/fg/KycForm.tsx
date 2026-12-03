import { useState } from "react";
import { Camera, ImageUp, Loader2, ShieldCheck, Clock, XCircle } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { compressImage } from "@/lib/image";

type Side = "front" | "back";

/** ID card upload (front + back), requested only for operations that require extra verification. */
export function KycForm({ onSubmitted, submitLabel = "Envoyer pour vérification" }: { onSubmitted?: () => void | Promise<void>; submitLabel?: string }) {
  const { session, kyc, refresh } = useAuth();
  const [files, setFiles] = useState<Record<Side, File | null>>({ front: null, back: null });
  const [busy, setBusy] = useState(false);

  if (kyc === "pending") return <Status icon={Clock} tone="text-amber" title="Vérification en cours" text="Votre pièce d’identité est en cours d’examen. Tous les retraits restent bloqués jusqu’à sa validation." />;

  const pick = (side: Side, f: File | undefined) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) { toast.error("Choisissez une photo"); return; }
    if (f.size > 25 * 1024 * 1024) { toast.error("Photo trop lourde (25 Mo max)"); return; }
    setFiles((x) => ({ ...x, [side]: f }));
  };
  const send = async () => {
    if (!session || !files.front || !files.back) return;
    setBusy(true);
    const uid = session.user.id, t = Date.now();
    const paths: Record<Side, string> = { front: `${uid}/${t}-recto`, back: `${uid}/${t}-verso` };
    for (const side of ["front", "back"] as Side[]) {
      const img = await compressImage(files[side]!);
      const { error } = await supabase.storage.from("kyc").upload(paths[side], img, { contentType: img.type, upsert: true });
      if (error) { setBusy(false); toast.error("Envoi de la photo impossible.", { description: error.message }); return; }
    }
    const { error } = await supabase.from("kyc_requests").insert({ user_id: uid, front_path: paths.front, back_path: paths.back });
    if (error) { setBusy(false); toast.error("Envoi du dossier impossible.", { description: error.message }); return; }
    toast.success("Pièce d’identité envoyée. Vérification en cours.");
    await refresh();
    await onSubmitted?.();
    setBusy(false);
  };

  return (
    <div className="space-y-3 rounded-2xl border bg-card p-4">
      <div className="flex items-center gap-2"><ShieldCheck className="size-5 text-primary" /><div className="font-semibold">Confirmez votre identité</div></div>
      {kyc === "rejected" && <p className="flex items-center gap-1.5 text-xs text-loss"><XCircle className="size-4" />Votre dernière pièce a été refusée. Envoyez des photos nettes.</p>}
      <p className="text-xs text-muted-foreground">Ajoutez votre pièce d’identité recto et verso. Photos nettes, avec les 4 coins visibles.</p>
      <div className="grid grid-cols-2 gap-2">
        {(["front", "back"] as Side[]).map((side) => {
          const f = files[side];
          return (
            <div key={side} className={cn("overflow-hidden rounded-xl border", f && "border-primary")}>
              <div className="relative flex aspect-[1.58] items-center justify-center bg-elevated">
                {f ? <img src={URL.createObjectURL(f)} alt={side === "front" ? "Recto" : "Verso"} className="size-full object-cover" /> : <span className="text-xs text-muted-foreground">{side === "front" ? "Recto" : "Verso"}</span>}
              </div>
              <div className="grid grid-cols-2 divide-x border-t text-[11px]">
                <label className="flex cursor-pointer items-center justify-center gap-1 py-2"><Camera className="size-3.5" />Photo
                  <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => pick(side, e.target.files?.[0])} /></label>
                <label className="flex cursor-pointer items-center justify-center gap-1 py-2"><ImageUp className="size-3.5" />Galerie
                  <input type="file" accept="image/*" className="sr-only" onChange={(e) => pick(side, e.target.files?.[0])} /></label>
              </div>
            </div>
          );
        })}
      </div>
      <button onClick={send} disabled={busy || !files.front || !files.back} className="press bg-grad-primary flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold disabled:opacity-40">
        {busy && <Loader2 className="size-4 animate-spin" />}{submitLabel}
      </button>
    </div>
  );
}

function Status({ icon: I, tone, title, text }: { icon: typeof Clock; tone: string; title: string; text: string }) {
  return <div className="flex gap-3 rounded-2xl border bg-card p-4"><I className={cn("size-6 shrink-0", tone)} /><div><div className="font-semibold">{title}</div><p className="text-xs text-muted-foreground">{text}</p></div></div>;
}
