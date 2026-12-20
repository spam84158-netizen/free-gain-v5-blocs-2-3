import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download, Share2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";
import { db } from "@/lib/db";
import { accountCaptureFileName, accountCapturePath, drawAccountCapture, purposeLabel, type AccountCaptureData } from "@/lib/account-capture";
import { fmtF } from "@/lib/format";

/**
 * Capture du compte du joueur, créée par l'APPLICATION quand l'administrateur accepte un dépôt (le joueur n'a rien à faire).
 * L'administrateur la reçoit tout de suite à l'écran (enregistrer / partager) ; elle est gardée dans son dossier privé
 * « proofs » et se rouvre depuis le dépôt (bouton « Capture du compte »). Rien n'est envoyé au joueur.
 */
export const ACCOUNT_CAPTURE_EVENT = "fg:account-capture";
type Mode = "fresh" | "saved";

/** « fresh » : l'administrateur vient d'accepter (capture prise maintenant, puis enregistrée). « saved » : rouvrir celle déjà enregistrée. */
export function openAccountCapture(depositId: string, mode: Mode) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(ACCOUNT_CAPTURE_EVENT, { detail: { id: depositId, mode } }));
}

type Tg = { s: "idle" } | { s: "sending" } | { s: "ok" } | { s: "no"; reason: string };
type Ready = { phase: "ready"; url: string; blob: Blob; fileName: string; live: boolean; stored: "yes" | "no" | "pending"; tg: Tg };
type View = { phase: "loading" } | { phase: "error"; message: string } | Ready;

async function loadData(id: string, live: boolean): Promise<AccountCaptureData> {
  const { data: dep, error } = await db.from("deposits").select("*").eq("id", id).maybeSingle();
  if (error || !dep) throw new Error("Dépôt introuvable.");
  const userId = String(dep.user_id);
  const [prof, wal] = await Promise.all([
    db.from("profiles").select("display_name,email").eq("id", userId).maybeSingle(),
    db.from("wallets").select("balance,bonus").eq("user_id", userId).maybeSingle(),
  ]);
  let email = (prof.data?.email as string | null | undefined) ?? null;
  if (!email) {
    const r = await db.rpc("admin_user_emails");
    if (!r.error && Array.isArray(r.data)) email = (r.data as { id: string; email: string | null }[]).find((x) => x.id === userId)?.email ?? null;
  }
  const name = (prof.data?.display_name as string | null | undefined) || email || `Joueur ${userId.slice(0, 8)}`;
  return {
    depositId: id,
    userId,
    name,
    email,
    phone: (dep.account as string | null) ?? null,
    method: String(dep.method ?? ""),
    reference: (dep.reference as string | null) ?? null,
    amount: Number(dep.amount) || 0,
    fee: Number(dep.fee) || 0,
    net: Number(dep.net) || 0,
    destination: purposeLabel(dep.purpose as string | null, dep.duration_days as number | null),
    balance: wal.data ? Number(wal.data.balance) || 0 : null,
    bonus: wal.data ? Number(wal.data.bonus) || 0 : null,
    acceptedAt: (dep.reviewed_at as string | null) ?? null,
    generatedAt: new Date().toISOString(),
    live,
  };
}

/** Envoie l'image dans le groupe Telegram des notifications, avec le nom et l'e-mail du joueur. Le serveur vérifie que le dépôt est bien crédité. */
async function postToGroup(blob: Blob, id: string, data: AccountCaptureData): Promise<Tg> {
  try {
    const { data: sess } = await supabase.auth.getSession();
    const token = sess.session?.access_token;
    if (!token) return { s: "no", reason: "Session expirée : reconnectez-vous." };
    const form = new FormData();
    form.set("image", blob, `compte-${id.slice(0, 8)}.png`);
    form.set("depositId", id);
    form.set("name", data.name);
    form.set("email", data.email ?? "");
    form.set("amount", fmtF(data.amount));
    form.set("net", fmtF(data.net));
    form.set("balance", data.balance === null ? "" : fmtF(data.balance));
    const r = await fetch("/api/admin/capture-telegram", { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form });
    const j = (await r.json().catch(() => ({}))) as { ok?: boolean; reason?: string };
    if (j.ok) return { s: "ok" };
    const why: Record<string, string> = {
      "depot-non-credite": "Le dépôt n'apparaît pas encore comme crédité : réessayez dans un instant.",
      "depot-introuvable": "Dépôt introuvable.", "reserve-admin": "Réservé à l'administrateur.", "non-connecte": "Session expirée : reconnectez-vous.",
    };
    return { s: "no", reason: (j.reason && why[j.reason]) || j.reason || `Erreur ${r.status}` };
  } catch {
    return { s: "no", reason: "Pas de réseau." };
  }
}

/** À placer UNE fois dans l'administration : écoute les demandes d'ouverture et affiche la capture. */
export function AccountCaptureHost({ adminId }: { adminId: string | undefined }) {
  const [job, setJob] = useState<{ id: string; mode: Mode } | null>(null);
  const [view, setView] = useState<View>({ phase: "loading" });
  const seq = useRef(0);

  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ id?: string; mode?: Mode }>).detail;
      if (d?.id) { seq.current += 1; setJob({ id: d.id, mode: d.mode === "saved" ? "saved" : "fresh" }); }
    };
    window.addEventListener(ACCOUNT_CAPTURE_EVENT, on);
    return () => window.removeEventListener(ACCOUNT_CAPTURE_EVENT, on);
  }, []);

  useEffect(() => {
    if (!job) return;
    let dead = false;
    let objectUrl: string | null = null;
    setView({ phase: "loading" });
    void (async () => {
      try {
        const path = adminId ? accountCapturePath(adminId, job.id) : null;
        // Capture déjà enregistrée au moment de l'acceptation : on la rouvre telle quelle.
        if (job.mode === "saved" && path) {
          const s = await supabase.storage.from("proofs").createSignedUrl(path, 300);
          if (s.data?.signedUrl) {
            const res = await fetch(s.data.signedUrl);
            if (res.ok) {
              const blob = await res.blob();
              if (dead) return;
              objectUrl = URL.createObjectURL(blob);
              setView({ phase: "ready", url: objectUrl, blob, fileName: `compte-${job.id.slice(0, 8)}.png`, live: false, stored: "yes", tg: { s: "idle" } });
              return;
            }
          }
        }
        // Sinon (dépôt accepté avant cette version, ou par un autre compte admin) : refaite maintenant avec le solde ACTUEL.
        const data = await loadData(job.id, job.mode === "saved");
        const blob = await drawAccountCapture(data);
        if (dead) return;
        objectUrl = URL.createObjectURL(blob);
        const keep = job.mode === "fresh" && path !== null;
        setView({ phase: "ready", url: objectUrl, blob, fileName: accountCaptureFileName(data), live: data.live, stored: keep ? "pending" : "no", tg: job.mode === "fresh" ? { s: "sending" } : { s: "idle" } });
        if (job.mode === "fresh") {
          // Envoi automatique dans le groupe des notifications ; le serveur confirme que le compte a bien reçu le dépôt.
          void postToGroup(blob, job.id, data).then((tg) => { if (!dead) setView((v) => (v.phase === "ready" ? { ...v, tg } : v)); });
        }
        if (keep && path) {
          const up = await supabase.storage.from("proofs").upload(path, blob, { contentType: "image/png", upsert: true });
          if (!dead) setView((v) => (v.phase === "ready" ? { ...v, stored: up.error ? "no" : "yes" } : v));
        }
      } catch (e) {
        if (!dead) setView({ phase: "error", message: e instanceof Error && e.message ? e.message : "Impossible de créer la capture." });
      }
    })();
    return () => { dead = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [job, adminId]);

  // Le fond ne défile plus derrière la fenêtre ; Échap ferme.
  useEffect(() => {
    if (!job) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setJob(null); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [job]);

  if (!job || typeof document === "undefined") return null;

  const share = async (v: Ready) => {
    try {
      const file = new File([v.blob], v.fileName, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: "Capture du compte du joueur" });
      else toast.error("Partage indisponible sur cet appareil : utilisez « Enregistrer l'image ».");
    } catch { /* partage annulé */ }
  };
  const btn = "ink-btn min-h-12 gap-2 px-4 text-xs font-bold";

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Capture du compte du joueur" className="fixed inset-0 z-[120] flex items-end justify-center bg-black/60 p-3 sm:items-center" onClick={(e) => { if (e.target === e.currentTarget) setJob(null); }}>
      <div className="ink-card max-h-[94vh] w-full max-w-md overflow-y-auto bg-cream p-4 text-ink">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display text-lg font-extrabold leading-tight">Capture du compte du joueur</h3>
            <p className="mt-1 text-xs text-muted-foreground">Créée par l'application après l'acceptation du dépôt. Le joueur n'a rien à faire.</p>
          </div>
          <button aria-label="Fermer" onClick={() => setJob(null)} className="press ink-card flex size-10 shrink-0 items-center justify-center !rounded-full bg-cream text-ink"><X className="size-4" /></button>
        </div>
        {view.phase === "loading" && <div className="py-12 text-center text-sm text-muted-foreground">Création de la capture…</div>}
        {view.phase === "error" && <p role="alert" className="mt-4 rounded-2xl border-2 border-fg-red bg-fg-red/10 p-3 text-sm font-bold text-loss">{view.message}</p>}
        {view.phase === "ready" && <>
          <img src={view.url} alt="Capture du compte du joueur" className="mt-3 w-full rounded-xl border-2 border-edge" />
          <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
            {view.live ? "Capture refaite maintenant : le solde affiché est le solde actuel du joueur. "
              : view.stored === "yes" ? "Enregistrée : vous pouvez la rouvrir depuis le dépôt (bouton « Capture du compte »). "
              : view.stored === "pending" ? "Enregistrement en cours… "
              : "Non enregistrée dans l'historique (envoi impossible) : enregistrez l'image maintenant. "}
          </p>
          <p role="status" className={`mt-2 rounded-xl border-2 p-2 text-[11px] font-bold leading-relaxed ${view.tg.s === "ok" ? "border-fg-green bg-fg-green/10" : view.tg.s === "no" ? "border-fg-red bg-fg-red/10 text-loss" : "border-edge bg-muted"}`}>
            {view.tg.s === "ok" ? "✅ Image envoyée dans le groupe Telegram (avec le nom et l'e-mail du joueur)."
              : view.tg.s === "sending" ? "Envoi dans le groupe Telegram…"
              : view.tg.s === "no" ? `⚠️ Pas envoyée dans le groupe : ${view.tg.reason}`
              : "Pas encore envoyée dans le groupe Telegram."}
          </p>
          {view.tg.s !== "ok" && view.tg.s !== "sending" && (
            <button
              onClick={() => {
                const cur = view;
                setView({ ...cur, tg: { s: "sending" } });
                void (async () => {
                  try {
                    const data = await loadData(job.id, cur.live || job.mode === "saved");
                    const tg = await postToGroup(cur.blob, job.id, data);
                    setView((v) => (v.phase === "ready" ? { ...v, tg } : v));
                  } catch (e) {
                    setView((v) => (v.phase === "ready" ? { ...v, tg: { s: "no", reason: e instanceof Error ? e.message : "Erreur." } } : v));
                  }
                })();
              }}
              className={`${btn} mt-2 w-full bg-fg-yellow text-ink`}
            >
              Envoyer dans le groupe Telegram
            </button>
          )}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <a href={view.url} download={view.fileName} className={`${btn} bg-fg-yellow text-ink`}><Download className="size-3.5" />Enregistrer l'image</a>
            <button onClick={() => void share(view)} className={`${btn} bg-cream text-ink`}><Share2 className="size-3.5" />Partager</button>
          </div>
        </>}
        <button onClick={() => setJob(null)} className={`${btn} mt-2 w-full bg-cream text-ink`}>Fermer</button>
      </div>
    </div>,
    document.body,
  );
}
