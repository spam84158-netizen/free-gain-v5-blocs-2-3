import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { KycForm } from "@/components/fg/KycForm";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { ArrowDownLeft, ArrowUpRight, BatteryCharging } from "lucide-react";
import { useStore } from "@/lib/store";
import { fmtF } from "@/lib/format";
import { MIN_DEPOSIT, MIN_WITHDRAW, WAGER_MULTIPLIER, wagerRemaining, wagerRequired } from "@/lib/rules";
import { PayFlow } from "@/components/fg/PayFlow";
import { PromoInput } from "@/components/fg/PromoInput";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { db } from "@/lib/db";
import { Amount } from "@/components/fg/Amount";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/wallet")({
  head: () => ({ meta: [
    { title: "Portefeuille — Free Gain" },
    { name: "description", content: "Dépôts et retraits Orange Money, MTN, Moov et Wave." },
    { property: "og:title", content: "Portefeuille — Free Gain" },
    { property: "og:description", content: "Wave, Orange Money, MTN, Moov et Celpaid." },
  ] }),
  validateSearch: (s: Record<string, unknown>): { tab?: "dep" | "wd" } => (s["tab"] === "wd" ? { tab: "wd" } : s["tab"] === "dep" ? { tab: "dep" } : {}),
  component: Wallet,
});

const STATUS: Record<string, [string, string]> = { pending: ["En attente", "bg-amber/15 text-amber"], reviewing: ["En vérification", "bg-sky/15 text-sky"], approved: ["Accepté", "bg-gain/15 text-gain"], rejected: ["Refusé", "bg-loss/15 text-loss"], paid: ["Payé", "bg-gain/15 text-gain"] };

function Wallet() {
  const { balance, bonus, battery, txs, deposited, wagered } = useStore();
  const search = Route.useSearch();
  const [tab, setTab] = useState<"dep" | "wd">(search.tab === "wd" ? "wd" : "dep");
  useEffect(() => { if (search.tab) setTab(search.tab); }, [search.tab]);
  const [flow, setFlow] = useState<"dep" | "wd" | null>(null);
  const { session, profile, kyc } = useAuth();
  const withdrawalLocked = !!profile?.withdraw_verification_required && kyc !== "approved";
  const navTo = useNavigate();
  const qc = useQueryClient();
  const wagerLeft = wagerRemaining(deposited, wagered);
  const locked = Math.min(balance, wagerLeft > 0 ? deposited : 0);
  const mine = useQuery({ enabled: !!session, queryKey: ["my-requests", session?.user.id], queryFn: async () => {
    const [d, w] = await Promise.all([
      db.from("deposits").select("id, amount, net, method, status, created_at, review_level").order("created_at", { ascending: false }).limit(20),
      db.from("withdrawals").select("id, amount, net, method, account, status, created_at, source, extra_verification").order("created_at", { ascending: false }).limit(20),
    ]);
    return { dep: (d.data ?? []) as { id: string; amount: number; net: number; method: string; status: string; created_at: string }[], wd: (w.data ?? []) as { id: string; amount: number; net: number; method: string; status: string; created_at: string; source: string }[] };
  } });
  const open = (m: "dep" | "wd") => {
    setTab(m);
    if (!session) { toast("Connectez-vous pour continuer"); navTo({ to: "/login" }); return; }
    if (profile?.status === "blocked") { toast.error("Compte suspendu. Contactez l'assistance."); return; }
    if (m === "wd") {
      if (withdrawalLocked) { toast.error("Confirmez votre identité pour débloquer tous les retraits"); return; }
      if (wagerLeft > 0) { toast.error(`Condition de mise : encore ${fmtF(wagerLeft)} à miser`); return; }
      if (balance - locked < MIN_WITHDRAW) { toast.error(`Retrait minimum ${fmtF(MIN_WITHDRAW)}`); return; }
    }
    setFlow(m);
  };
  return (
    <div>
      <section className="bg-hero m-3 overflow-hidden rounded-2xl border shadow-card rise">
        <div className="border-b p-4"><div className="eyebrow">Solde total</div><Amount value={balance + bonus} className="font-display text-3xl font-bold" /></div>
        <div className="grid grid-cols-3 divide-x text-center">
          {[["Disponible", balance - locked, ""], ["Bloqué", locked, "text-amber"], ["Bonus", bonus, "text-primary"]].map(([k, v, c]) => (
            <div key={k as string} className="min-w-0 p-3"><div className="eyebrow">{k}</div><Amount value={v as number} className={cn("text-sm font-semibold", c as string)} /></div>
          ))}
        </div>
      </section>
      <div className="mx-3 space-y-2 rounded-lg border p-3 text-xs">
        <div className="flex items-center justify-between"><span className="font-medium">Condition de mise (×{WAGER_MULTIPLIER} les dépôts)</span><span className="num">{fmtF(Math.min(wagered, wagerRequired(deposited)))} / {fmtF(wagerRequired(deposited))}</span></div>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary" style={{ width: `${deposited ? Math.min(100, (wagered / wagerRequired(deposited)) * 100) : 100}%` }} /></div>
        <p className="text-muted-foreground">{wagerLeft > 0 ? `Encore ${fmtF(wagerLeft)} à miser avant de retirer les fonds déposés.` : "Condition remplie : vos gains sont retirables."}</p>
      </div>
      <div className="mx-3 mt-2 flex items-center gap-3 rounded-lg border p-3 text-xs">
        <BatteryCharging className="size-6 text-amber" />
        <div className="flex-1"><div className="flex justify-between font-medium"><span>Batterie</span><span className="num">{Math.round(Math.min(100, Math.max(0, battery)))} %</span></div><div className="text-muted-foreground">Ne contient pas d'argent. Se décharge de 3 % à chaque partie ou pari. Se recharge à 100 % avec un dépôt dès 500 F.</div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-amber" style={{ width: `${Math.min(100, Math.max(0, battery))}%` }} /></div></div>
      </div>
      <div className="m-3 grid grid-cols-2 gap-2">
        <button onClick={() => open("dep")} className="press shine bg-grad-primary flex h-16 flex-col items-center justify-center rounded-2xl font-bold"><ArrowDownLeft className="size-5" />Déposer</button>
        <button onClick={() => open("wd")} className="press flex h-16 flex-col items-center justify-center rounded-2xl border bg-card font-bold"><ArrowUpRight className="size-5" />Retirer</button>
      </div>
      <div className="mx-3 rounded-2xl border bg-card p-3 text-[11px] text-muted-foreground">
        <PromoInput className="mb-4" />
        Dépôt dès {fmtF(MIN_DEPOSIT)} (commission 15 %) · retrait dès {fmtF(MIN_WITHDRAW)} (frais 20 % à partir de {fmtF(3000)}). Après une tentative au-delà de {fmtF(3000)}, identité validée obligatoire pour tout retrait.
      </div>
      {withdrawalLocked && <div className="m-3"><KycForm /></div>}
      {flow && <PayFlow mode={flow} available={balance - locked} onClose={() => { setFlow(null); void qc.invalidateQueries({ queryKey: ["my-requests"] }); }} />}
      {session && (mine.data?.dep.length || mine.data?.wd.length) ? <div className="mt-4 border-t">
        <div className="eyebrow px-4 py-3">Mes demandes</div>
        {[...(mine.data?.dep ?? []).map((r) => ({ ...r, k: "Dépôt" })), ...(mine.data?.wd ?? []).map((r) => ({ ...r, k: r.source === "investment" ? "Retrait investissement" : "Retrait" }))].sort((a, b) => b.created_at.localeCompare(a.created_at)).map((r) => (
          <div key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-t px-4 py-2.5 text-sm">
            <div className="min-w-0"><div className="truncate">{r.k} · {r.method}</div><div className="num text-[11px] text-muted-foreground">{new Date(r.created_at).toLocaleString("fr-FR")}</div></div>
            <div className="text-right"><div className="num font-semibold">{fmtF(r.amount)}</div><div className="num text-[10px] text-muted-foreground">net {fmtF(r.net || r.amount)}</div><span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold", STATUS[r.status]?.[1])}>{STATUS[r.status]?.[0] ?? r.status}</span></div>
          </div>
        ))}
      </div> : null}
      <div className="mt-4 border-t">
        <div className="eyebrow px-4 py-3">Historique</div>
        {txs.length === 0 && <div className="px-4 pb-6 text-sm text-muted-foreground">Aucune opération pour l'instant.</div>}
        {txs.slice(0, 30).map((t) => (
          <div key={t.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-t px-4 py-2.5 text-sm">
            <div className="min-w-0"><div className="truncate">{t.label}</div><div className="num text-[11px] text-muted-foreground">{new Date(t.at).toLocaleString("fr-FR")} · {t.id}</div></div>
            <span className={cn("num whitespace-nowrap font-semibold", t.amount > 0 ? "text-gain" : "text-muted-foreground")}>{t.amount > 0 ? "+" : ""}{fmtF(t.amount)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
