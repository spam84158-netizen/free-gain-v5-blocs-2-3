import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { TrendingUp, AlertTriangle, Clock, ArrowUpRight } from "lucide-react";
import { db } from "@/lib/db";
import { useAuth } from "@/lib/auth";
import { useStore } from "@/lib/store";
import { fmtF } from "@/lib/format";
import { Amount } from "@/components/fg/Amount";
import { INVEST_DURATIONS, INVEST_MAX, INVEST_MIN, INVEST_WITHDRAW_MIN, canWithdrawInvest, investAccrued, investAvailable, investDailyRatePpm, validInvestAmount } from "@/lib/rules";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/invest")({
  head: () => ({ meta: [
    { title: "Investissement — Free Gain" },
    { name: "description", content: "Placez de 500 F à 500 000 F. Rendement indicatif, non garanti, retrait libre du montant disponible." },
    { property: "og:title", content: "Investissement — Free Gain" },
    { property: "og:description", content: "Placez de 500 F à 500 000 F, rendement indicatif non garanti." },
  ] }),
  component: Invest,
});

type Inv = { id: string; amount: number; duration_days: number; rate_ppm: number; started_at: string; ends_at: string; withdrawn: number; status: string };
const daysSince = (iso: string) => (Date.now() - new Date(iso).getTime()) / 86_400_000;

function Invest() {
  const { session, kyc } = useAuth();
  const { balance, debit } = useStore();
  const qc = useQueryClient();
  const [amt, setAmt] = useState(5000);
  const [dur, setDur] = useState<(typeof INVEST_DURATIONS)[number]>(90);
  const [accept, setAccept] = useState(false);
  const list = useQuery({ enabled: !!session, queryKey: ["investments", session?.user.id], queryFn: async () => {
    const { data, error } = await db.from("investments").select("*").order("created_at", { ascending: false });
    if (error) throw error; return (data ?? []) as Inv[];
  } });
  const create = useMutation({
    mutationFn: async () => {
      if (!validInvestAmount(amt)) throw new Error("amount");
      if (amt > balance) throw new Error("balance");
      const { error } = await db.from("investments").insert({ user_id: session!.user.id, amount: amt, duration_days: dur });
      if (error) throw error;
      debit(amt, "Investissement", "withdraw");
    },
    onSuccess: () => { toast.success("Investissement ouvert"); void qc.invalidateQueries({ queryKey: ["investments"] }); },
    onError: (e) => toast.error(e.message === "balance" ? "Solde insuffisant" : e.message === "amount" ? `Montant entre ${fmtF(INVEST_MIN)} et ${fmtF(INVEST_MAX)}` : "Ouverture impossible pour le moment"),
  });
  const withdraw = useMutation({
    mutationFn: async (v: { inv: Inv; amount: number }) => {
      const { error } = await db.from("withdrawals").insert({ user_id: session!.user.id, amount: v.amount, method: "Investissement", source: "investment", investment_id: v.inv.id, status: "pending" });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Demande de retrait envoyée", { description: "Examinée par l'administrateur." }); void qc.invalidateQueries({ queryKey: ["investments"] }); },
    onError: () => toast.error("Retrait impossible : identité vérifiée requise et montant dans la limite du disponible."),
  });
  const rate = investDailyRatePpm(amt);
  const est = investAccrued(amt, rate, dur, dur);
  const items = list.data ?? [];
  const active = items.filter((i) => daysSince(i.ends_at) < 0);
  const done = items.filter((i) => daysSince(i.ends_at) >= 0);
  return (
    <div className="space-y-3 p-3 pb-8">
      <section className="bg-hero rounded-2xl border p-4 shadow-card">
        <div className="flex items-center gap-3"><span className="bg-grad-gold flex size-11 shrink-0 items-center justify-center rounded-xl"><TrendingUp className="size-5" /></span>
          <div className="min-w-0"><div className="eyebrow">Section indépendante</div><h1 className="font-display text-xl font-bold">Investissement</h1></div></div>
        <p className="mt-2 text-xs text-muted-foreground">Portefeuille séparé du jeu. De {fmtF(INVEST_MIN)} à {fmtF(INVEST_MAX)} par investissement. Retirez le montant que vous voulez, à tout moment, dans la limite du disponible.</p>
      </section>

      <div className="flex gap-2 rounded-xl border border-amber/40 bg-amber/10 p-3 text-xs">
        <AlertTriangle className="size-4 shrink-0 text-amber" />
        <p>Les rendements affichés sont <b>indicatifs et non garantis</b>. Le capital est bloqué jusqu'à la fin de la durée choisie ; les gains acquis se retirent librement. Les petits montants progressent lentement. N'investissez que ce que vous pouvez vous permettre d'immobiliser.</p>
      </div>

      {!session ? <div className="rounded-xl border bg-card p-4 text-sm">Connectez-vous pour investir. <Link to="/login" className="text-primary underline">Se connecter</Link></div> : <>
      <section className="space-y-3 rounded-xl border bg-card p-3">
        <label className="block text-sm">Montant (max {fmtF(INVEST_MAX)})
          <input inputMode="numeric" value={amt} onChange={(e) => setAmt(Math.min(INVEST_MAX, Number(e.target.value.replace(/\D/g, "")) || 0))} className="num mt-1 h-11 w-full rounded-md border bg-background px-3 outline-hidden focus:border-primary" /></label>
        <div className="grid grid-cols-5 gap-1">{[500, 1000, 5000, 50000, 500000].map((v) => <button key={v} onClick={() => setAmt(v)} className={cn("press num h-9 rounded-md border bg-elevated text-[11px]", amt === v && "border-primary")}>{v >= 1000 ? `${v / 1000}k` : v}</button>)}</div>
        <div className="grid grid-cols-3 gap-1">{INVEST_DURATIONS.map((d) => <button key={d} onClick={() => setDur(d)} className={cn("press h-10 rounded-md border text-sm", dur === d && "bg-foreground text-background")}>{d} jours</button>)}</div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-lg border p-2"><div className="eyebrow">Taux indicatif</div><div className="num font-semibold">{(rate / 10000).toFixed(2)} % / jour</div></div>
          <div className="rounded-lg border p-2"><div className="eyebrow">Estimation fin</div><Amount value={amt + est} className="font-semibold" animate={false} /></div>
        </div>
        <label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} className="mt-0.5 accent-[var(--color-primary)]" />J'ai compris les risques, la durée de blocage et que le rendement n'est pas garanti.</label>
        <button disabled={!accept || create.isPending || !validInvestAmount(amt)} onClick={() => create.mutate()} className="press shine bg-grad-primary h-12 w-full rounded-xl font-bold disabled:opacity-40">Investir {fmtF(amt)}</button>
        <p className="text-[11px] text-muted-foreground">Débité du solde de jeu ({fmtF(balance)}).</p>
      </section>

      {[["Investissements actifs", active], ["Investissements terminés", done]].map(([title, arr]) => (
        <section key={title as string} className="space-y-2">
          <h2 className="eyebrow px-1">{title as string}</h2>
          {(arr as Inv[]).length === 0 && <div className="rounded-xl border bg-card p-4 text-center text-xs text-muted-foreground">Aucun pour l'instant.</div>}
          {(arr as Inv[]).map((i) => {
            const d = daysSince(i.started_at);
            const accrued = investAccrued(i.amount, i.rate_ppm, d, i.duration_days);
            const avail = investAvailable(i.amount, i.rate_ppm, d, i.duration_days, i.withdrawn);
            const pct = Math.min(100, (d / i.duration_days) * 100);
            return (
              <div key={i.id} className="rounded-xl border bg-card p-3">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2"><Amount value={i.amount} className="font-display text-lg font-bold" animate={false} /><span className="flex items-center gap-1 text-[11px] text-muted-foreground"><Clock className="size-3" />{i.duration_days} j</span></div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-gain" style={{ width: `${pct}%` }} /></div>
                <div className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
                  <div className="min-w-0"><div className="text-muted-foreground">Acquis</div><Amount value={accrued} className="text-gain" animate={false} /></div>
                  <div className="min-w-0"><div className="text-muted-foreground">Retiré</div><Amount value={i.withdrawn} animate={false} /></div>
                  <div className="min-w-0"><div className="text-muted-foreground">Disponible</div><Amount value={avail} className="font-semibold" animate={false} /></div>
                </div>
                <InvestWithdraw avail={avail} kycOk={kyc === "approved"} pending={withdraw.isPending} onWithdraw={(amount) => withdraw.mutate({ inv: i, amount })} />
              </div>
            );
          })}
        </section>
      ))}
      </>}
    </div>
  );
}

function InvestWithdraw({ avail, kycOk, pending, onWithdraw }: { avail: number; kycOk: boolean; pending: boolean; onWithdraw: (amount: number) => void }) {
  const [v, setV] = useState("");
  const n = Number(v) || 0;
  const ok = canWithdrawInvest(avail, n) && kycOk && !pending;
  if (avail < INVEST_WITHDRAW_MIN) return <div className="mt-2 text-center text-[11px] text-muted-foreground">Rien à retirer pour l'instant.</div>;
  return (
    <div className="mt-2 space-y-1.5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-1.5">
        <input inputMode="numeric" aria-label="Montant à retirer" value={v} placeholder={`Montant (max ${fmtF(avail)})`} onChange={(e) => setV(String(Math.min(avail, Number(e.target.value.replace(/\D/g, "")) || 0) || ""))} className="num h-9 min-w-0 rounded-lg border bg-background px-2 text-xs outline-hidden focus:border-primary" />
        <button onClick={() => setV(String(avail))} className="press h-9 rounded-lg border px-2 text-[11px]">Tout</button>
      </div>
      <button disabled={!ok} onClick={() => { onWithdraw(n); setV(""); }} className="press flex h-9 w-full items-center justify-center gap-1 rounded-lg border text-xs disabled:opacity-40">
        <ArrowUpRight className="size-3.5" />{!kycOk ? "Identité à vérifier" : n ? `Retirer ${fmtF(n)}` : "Choisissez un montant"}
      </button>
    </div>
  );
}
