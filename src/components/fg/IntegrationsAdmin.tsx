import { useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { diagnoseAi, diagnoseTelegram, type DiagLine } from "@/lib/integrations.functions";

const ICON = { ok: <CheckCircle2 className="size-4 shrink-0 text-gain" />, warn: <AlertTriangle className="size-4 shrink-0" style={{ color: "var(--fg-amber)" }} />, bad: <XCircle className="size-4 shrink-0 text-loss" /> };

function Lines({ lines }: { lines: DiagLine[] | null }) {
  if (!lines) return null;
  return (
    <ul className="space-y-2" aria-live="polite">
      {lines.map((l, i) => (
        <li key={i} className="flex gap-2 rounded-xl border-2 border-edge bg-muted p-3 text-sm">
          <span className="mt-0.5">{ICON[l.level]}</span>
          <span className="min-w-0"><b className="block break-words">{l.label}</b><span className="block whitespace-pre-line break-words text-xs text-muted-foreground">{l.detail}</span></span>
        </li>
      ))}
    </ul>
  );
}

/** Onglet Diagnostic : teste l'assistant IA et les alertes Telegram, et dit exactement ce qui bloque. */
export function IntegrationsAdmin() {
  const [ai, setAi] = useState<DiagLine[] | null>(null);
  const [tg, setTg] = useState<DiagLine[] | null>(null);
  const [busy, setBusy] = useState<"ai" | "tg" | "tgsend" | null>(null);

  const run = async (kind: "ai" | "tg" | "tgsend") => {
    setBusy(kind);
    try {
      if (kind === "ai") setAi(await diagnoseAi());
      else setTg(await diagnoseTelegram({ data: { sendTest: kind === "tgsend" } }));
    } catch (e) { toast.error("Diagnostic impossible", { description: (e as { message?: string })?.message ?? "Réessayez." }); }
    finally { setBusy(null); }
  };

  return (
    <div className="space-y-6">
      <section className="ink-card space-y-3 p-4">
        <div>
          <h3 className="font-display text-lg font-extrabold">Assistant IA</h3>
          <p className="text-xs text-muted-foreground">Envoie une toute petite question à chaque clé configurée (Groq, Gemini…) et affiche la réponse ou l'erreur exacte.</p>
        </div>
        <button type="button" onClick={() => void run("ai")} disabled={busy !== null} className="ink-btn bg-fg-yellow text-ink disabled:opacity-60">
          {busy === "ai" ? <Loader2 className="size-4 animate-spin" /> : null} Tester l'assistant
        </button>
        <Lines lines={ai} />
      </section>

      <section className="ink-card space-y-3 p-4">
        <div>
          <h3 className="font-display text-lg font-extrabold">Alertes Telegram</h3>
          <p className="text-xs text-muted-foreground">Contrôle le jeton du bot, le groupe, la présence du bot dans le groupe et ses droits. Le second bouton envoie un message d'essai.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void run("tg")} disabled={busy !== null} className="ink-btn bg-cream text-ink disabled:opacity-60">
            {busy === "tg" ? <Loader2 className="size-4 animate-spin" /> : null} Vérifier
          </button>
          <button type="button" onClick={() => void run("tgsend")} disabled={busy !== null} className="ink-btn bg-fg-yellow text-ink disabled:opacity-60">
            {busy === "tgsend" ? <Loader2 className="size-4 animate-spin" /> : null} Vérifier et envoyer un essai
          </button>
        </div>
        <Lines lines={tg} />
      </section>
    </div>
  );
}
