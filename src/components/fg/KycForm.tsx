import { useState } from "react";
import { Camera, ImageUp, Loader2, ShieldCheck, Clock, XCircle } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { compressImage } from "@/lib/image";

type Side = "front" | "back";

/** Traduit l'erreur du stockage en une phrase qui dit quoi faire. */
function explainUpload(m: string): string {
  if (/row-level security|policy|not allowed|unauthorized|403/i.test(m)) return "Droits d'envoi refusés par la base : l'administrateur doit exécuter sql/pending/012-kyc-envoi-photos.sql dans Supabase (SQL Editor). Détail : " + m;
  if (/bucket.*not found|not found/i.test(m)) return "Le dossier « kyc » n'existe pas : exécutez sql/pending/012-kyc-envoi-photos.sql dans Supabase. Détail : " + m;
  if (/mime|type/i.test(m)) return "Format de photo refusé : prenez une photo JPEG ou PNG. Détail : " + m;
  if (/size|large|payload|413/i.test(m)) return "Photo trop lourde : reprenez-la en qualité normale. Détail : " + m;
  if (/fetch|network|failed/i.test(m)) return "Connexion instable : réessayez dans un instant. Détail : " + m;
  return m;
}

/** ID card upload (front + back), requested only for operations that require extra verification. */
export function KycForm({ onSubmitted, submitLabel = "Envoyer pour vérification" }: { onSubmitted?: () => void | Promise<void>; submitLabel?: string }) {
  const { session, kyc, refresh } = useAuth();
  const [files, setFiles] = useState<Record<Side, File | null>>({ front: null, back: null });
  const [busy, setBusy] = useState(false);

  if (kyc === "pending") return <Status icon={Clock} tone="bg-fg-amber" title="Vérification en cours" text="Votre pièce d’identité est en cours d’examen. Tous les retraits restent bloqués jusqu’à sa validation." />;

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
      const put = () => supabase.storage.from("kyc").upload(paths[side], img, { contentType: img.type || "image/jpeg", upsert: false });
      let { error } = await put();
      if (error) { // connexion renouvelée puis un second essai (jeton expiré, réseau instable)
        await supabase.auth.refreshSession().catch(() => undefined);
        await new Promise((r) => setTimeout(r, 600));
        ({ error } = await put());
      }
      if (error) { setBusy(false); toast.error("Envoi de la photo impossible.", { description: explainUpload(error.message) }); return; }
    }
    const { error } = await supabase.from("kyc_requests").insert({ user_id: uid, front_path: paths.front, back_path: paths.back });
    if (error) { setBusy(false); toast.error("Envoi du dossier impossible.", { description: error.message }); return; }
    toast.success("Pièce d’identité envoyée. Vérification en cours.");
    await refresh();
    await onSubmitted?.();
    setBusy(false);
  };

  return (
    <div className="ink-card space-y-4 p-4">
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-edge bg-fg-yellow text-ink" style={{ boxShadow: "0 3px 0 var(--edge-shadow)" }}>
          <ShieldCheck className="size-5" strokeWidth={2.2} />
        </span>
        <div className="min-w-0">
          <div className="font-display text-[17px] font-extrabold leading-tight">Confirmez votre identité</div>
          <div className="text-xs text-muted-foreground">Photos nettes, les 4 coins visibles.</div>
        </div>
      </div>

      {kyc === "rejected" && (
        <p className="flex items-start gap-2 rounded-2xl border-2 border-edge bg-fg-red/10 p-3 text-xs font-semibold text-loss">
          <XCircle className="size-4 shrink-0" />Votre dernière pièce a été refusée. Envoyez des photos nettes.
        </p>
      )}

      <div className="grid grid-cols-2 gap-3">
        {(["front", "back"] as Side[]).map((side) => {
          const f = files[side];
          return (
            <div key={side} className={cn("overflow-hidden rounded-2xl border-2 border-edge bg-card", f ? "shadow-[0_4px_0_var(--fg-green)]" : "shadow-[0_4px_0_var(--edge-shadow)]")}>
              <div className="relative flex aspect-[1.58] items-center justify-center bg-muted">
                {f ? <img src={URL.createObjectURL(f)} alt={side === "front" ? "Recto" : "Verso"} className="size-full object-cover" /> : <span className="eyebrow">{side === "front" ? "Recto" : "Verso"}</span>}
              </div>
              <div className="grid grid-cols-2 divide-x divide-line border-t-2 border-edge text-[11px] font-bold">
                <label className="press flex cursor-pointer items-center justify-center gap-1 py-2.5"><Camera className="size-3.5" />Photo
                  <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => pick(side, e.target.files?.[0])} /></label>
                <label className="press flex cursor-pointer items-center justify-center gap-1 py-2.5"><ImageUp className="size-3.5" />Galerie
                  <input type="file" accept="image/*" className="sr-only" onChange={(e) => pick(side, e.target.files?.[0])} /></label>
              </div>
            </div>
          );
        })}
      </div>

      <button onClick={send} disabled={busy || !files.front || !files.back} className="ink-btn w-full bg-fg-red text-white">
        {busy && <Loader2 className="size-4 animate-spin" />}{submitLabel}
      </button>
    </div>
  );
}

function Status({ icon: I, tone, title, text }: { icon: typeof Clock; tone: string; title: string; text: string }) {
  return (
    <div className="ink-card flex items-start gap-3 p-4">
      <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-edge text-foreground", tone)} style={{ boxShadow: "0 3px 0 var(--edge-shadow)" }}>
        <I className="size-5" strokeWidth={2.2} />
      </span>
      <div className="min-w-0">
        <div className="font-display text-[17px] font-extrabold leading-tight">{title}</div>
        <p className="mt-1 text-xs text-muted-foreground">{text}</p>
      </div>
    </div>
  );
}
