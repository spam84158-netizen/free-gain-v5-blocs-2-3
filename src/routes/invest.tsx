import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { TrendingUp, AlertTriangle, Clock, ArrowUpRight, ArrowDownLeft } from "lucide-react";
import { db } from "@/lib/db";
import { useAuth } from "@/lib/auth";
import { useStore } from "@/lib/store";
import { fmtF } from "@/lib/format";
import { Amount } from "@/components/fg/Amount";
import { PayFlow } from "@/components/fg/PayFlow";
import { INVEST_DEFAULT_DURATION, INVEST_DURATIONS, investDurationLabel, type InvestDuration, INVEST_MAX, INVEST_MIN, INVEST_WITHDRAW_MIN, canWithdrawInvest, investAccrued, investAccruedExact, investPerSecond, investAvailable, investDailyRatePpm, validInvestAmount } from "@/lib/rules";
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
/** Horloge d'une seconde : les gains acquis avancent à l'écran en direct. */
function useTick(ms = 1000) { const [, set] = useState(0); useEffect(() => { const t = setInterval(() => set((n) => n + 1), ms); return () => clearInterval(t); }, [ms]); }
const dec = (n: number) => new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: n < 0.1 ? 4 : 2 }).format(n).replace(/\u202f/g, "\u00a0") + "\u00a0F";
type Hist = { id: string; dir: "in" | "out"; amount: number; method: string; status: string; created_at: string };
const HSTATUS: Record<string, string> = { pending: "En attente", reviewing: "En vérification", approved: "Validé", rejected: "Refusé", paid: "Payé" };

function Invest() {
  const { session, kyc } = useAuth();
  const { balance, debit, credit } = useStore();
  useTick();
  const [flow, setFlow] = useState(false);
  const qc = useQueryClient();
  const [amt, setAmt] = useState(5000);
  const [dur, setDur] = useState<InvestDuration>(INVEST_DEFAULT_DURATION);
  const [accept, setAccept] = useState(false);
  const list = useQuery({ enabled: !!session, queryKey: ["investments", session?.user.id], queryFn: async () => {
    const { data, error } = await db.from("investments").select("*").order("created_at", { ascending: false });
    if (error) throw error; return (data ?? []) as Inv[];
  } });
  const hist = useQuery({ enabled: !!session, queryKey: ["invest-history", session?.user.id], queryFn: async () => {
    const [d, w] = await Promise.all([
      db.from("deposits").select("id, amount, method, status, created_at").eq("purpose", "invest").order("created_at", { ascending: false }).limit(30),
      db.from("withdrawals").select("id, amount, method, status, created_at").eq("source", "investment").order("created_at", { ascending: false }).limit(30),
    ]);
    return [
      ...((d.data ?? []) as Omit<Hist, "dir">[]).map((r): Hist => ({ ...r, dir: "in" })),
      ...((w.data ?? []) as Omit<Hist, "dir">[]).map((r): Hist => ({ ...r, dir: "out" })),
    ].sort((a, b) => b.created_at.localeCompare(a.created_at));
  } });
  const create = useMutation({
    mutationFn: async () => {
      if (!validInvestAmount(amt)) throw new Error("amount");
      if (amt > balance) throw new Error("balance");
      // 1) on retire d'abord le montant du solde ; 2) on ouvre l'investissement ; si l'ouverture échoue, on rend le montant.
      if (!debit(amt, "Investissement", "withdraw")) throw new Error("balance");
      const { error } = await db.from("investments").insert({ user_id: session!.user.id, amount: amt, duration_days: dur });
      if (error) { credit(amt, "Investissement annulé (remboursé)", "refund"); throw error; }
    },
    onSuccess: () => { toast.success("Investissement ouvert"); void qc.invalidateQueries({ queryKey: ["investments"] }); },
    onError: (e) => toast.error(e.message === "balance" ? "Solde insuffisant" : e.message === "amount" ? `Montant entre ${fmtF(INVEST_MIN)} et ${fmtF(INVEST_MAX)}` : "Ouverture impossible pour le moment"),
  });
  const withdraw = useMutation({
    mutationFn: async (v: { inv: Inv; amount: number }) => {
      const { error } = await db.from("withdrawals").insert({ user_id: session!.user.id, amount: v.amount, method: "Investissement", source: "investment", investment_id: v.inv.id, status: "pending" });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Demande de retrait envoyée", { description: "Examinée par l'administrateur." }); void qc.invalidateQueries({ queryKey: ["investments"] }); void qc.invalidateQueries({ queryKey: ["invest-history"] }); },
    onError: () => toast.error("Retrait impossible : identité vérifiée requise et montant dans la limite du disponible."),
  });
  const rate = investDailyRatePpm(amt);
  const est = investAccrued(amt, rate, dur, dur);
  const items = list.data ?? [];
  const active = items.filter((i) => daysSince(i.ends_at) < 0);
  const done = items.filter((i) => daysSince(i.ends_at) >= 0);
  const invested = active.reduce((total, investment) => total + investment.amount, 0);

  return (
    <div className="fg-content-page fg-stagger space-y-6 p-4 pb-10">
      <section
        className="crossmarks rounded-[28px] border-2 border-edge bg-ink p-5 text-cream sm:p-7"
        style={{ boxShadow: "0 6px 0 var(--fg-yellow)" }}
      >
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest opacity-70">Portefeuille indépendant</div>
            <h1 className="mt-2 font-display font-extrabold tracking-tight">Investissement</h1>
          </div>
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full border-2 border-cream bg-fg-yellow text-ink">
            <TrendingUp className="size-6" />
          </span>
        </div>

        <div className="mt-8">
          <div className="text-xs font-bold uppercase tracking-widest opacity-70">Capital investi · placements actifs</div>
          <div className="num mt-2 break-words text-[clamp(34px,8vw,64px)] font-bold leading-none tracking-tight">
            {fmtF(invested)}
          </div>
        </div>

        <p className="mt-5 max-w-xl text-sm leading-relaxed opacity-80">
          Portefeuille séparé du jeu. De <span className="num">{fmtF(INVEST_MIN)}</span> à <span className="num">{fmtF(INVEST_MAX)}</span> par investissement.
          Retirez le montant que vous voulez, à tout moment, dans la limite du disponible.
        </p>
      </section>

      <div className="flex gap-3 rounded-2xl border-2 border-edge bg-cream p-4 text-xs leading-relaxed">
        <AlertTriangle className="size-5 shrink-0 text-foreground" />
        <p>Les rendements affichés sont <b>indicatifs et non garantis</b>. Le capital est bloqué jusqu'à la fin de la durée choisie ; les gains acquis se retirent librement. Les petits montants progressent lentement. N'investissez que ce que vous pouvez vous permettre d'immobiliser.</p>
      </div>

      {!session ? (
        <div className="ink-card p-5 text-sm">
          Connectez-vous pour investir. <Link to="/login" className="font-bold text-foreground underline underline-offset-4">Se connecter</Link>
        </div>
      ) : <>
        <button onClick={() => {
          const isApp = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
          if (!isApp) { window.dispatchEvent(new CustomEvent("fg:require-install", { detail: { action: "dep" } })); return; }
          setFlow(true);
        }} className="ink-btn !h-auto min-h-14 w-full gap-2 bg-fg-yellow px-5 py-3 text-ink">
          <ArrowDownLeft className="size-5" />Déposer directement en investissement
        </button>
        <p className="px-1 text-[11px] text-muted-foreground">Dépôt séparé : le montant net va tout de suite dans l'investissement, sans passer par le solde de jeu. Le retrait se fait plus bas, sur chaque investissement.</p>

        <section className="ink-card space-y-5 p-5">
          <label className="block text-sm font-bold">Montant (max {fmtF(INVEST_MAX)})
            <input inputMode="numeric" value={amt} onChange={(e) => setAmt(Math.min(INVEST_MAX, Number(e.target.value.replace(/\D/g, "")) || 0))} className="num mt-2 min-h-12 w-full rounded-2xl border-2 border-edge bg-cream px-4 text-lg outline-none focus-visible:ring-2 focus-visible:ring-edge focus-visible:ring-offset-2" />
          </label>

          <div className="grid grid-cols-5 gap-2">
            {[500, 1000, 5000, 50000, 500000].map((v) => (
              <button key={v} aria-pressed={amt === v} onClick={() => setAmt(v)} className={cn("press num min-h-11 rounded-full border-2 border-edge text-[11px] font-bold", amt === v ? "bg-fg-yellow text-ink" : "bg-cream text-ink")}>
                {v >= 1000 ? `${v / 1000}k` : v}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {INVEST_DURATIONS.map((d) => (
              <button key={d} aria-pressed={dur === d} onClick={() => setDur(d)} className={cn("press num min-h-12 rounded-full border-2 border-edge text-sm font-bold", dur === d ? "bg-ink text-cream" : "bg-cream text-ink")}>
                {investDurationLabel(d)}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-2xl border-2 border-edge bg-cream p-3"><div className="eyebrow">Taux indicatif</div><div className="num font-semibold">{(rate / 10000).toFixed(2)} % / jour</div></div>
            <div className="rounded-2xl border-2 border-edge bg-cream p-3"><div className="eyebrow">Estimation fin</div><Amount value={amt + est} className="font-semibold" animate={false} /></div>
          </div>

          <label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} className="mt-0.5 accent-[var(--color-primary)]" />J'ai compris les risques, la durée de blocage et que le rendement n'est pas garanti.</label>

          <button disabled={!accept || create.isPending || !validInvestAmount(amt)} onClick={() => create.mutate()} className="ink-btn num w-full bg-fg-yellow text-ink disabled:opacity-40">Investir {fmtF(amt)}</button>
          <p className="text-[11px] text-muted-foreground">Débité du solde de jeu ({fmtF(balance)}).</p>
        </section>

        {[["Investissements actifs", active], ["Investissements terminés", done]].map(([title, arr]) => (
          <section key={title as string} className="space-y-3">
            <h2 className="px-1 font-display text-xl font-extrabold tracking-tight">{title as string}</h2>
            {(arr as Inv[]).length === 0 && <div className="fg-empty"><strong>Aucun pour l'instant</strong>Les placements apparaîtront ici dès votre premier dépôt.</div>}
            {(arr as Inv[]).map((i) => {
              const d = daysSince(i.started_at);
              const live = investAccruedExact(i.amount, i.rate_ppm, d, i.duration_days);
              const perSec = investPerSecond(i.amount, i.rate_ppm);
              const avail = investAvailable(i.amount, i.rate_ppm, d, i.duration_days, i.withdrawn);
              const pct = Math.min(100, (d / i.duration_days) * 100);
              return (
                <div key={i.id} className="ink-card grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 text-xs sm:p-5">
                  <Amount value={i.amount} className="num text-2xl font-bold" animate={false} />
                  <span className="flex items-center gap-1 text-[11px] text-muted-foreground"><Clock className="size-3" />{investDurationLabel(i.duration_days)}</span>
                  <div className="col-span-2 mt-4 h-3 overflow-hidden rounded-full border-2 border-edge bg-cream"><div className="h-full bg-fg-yellow" style={{ width: `${pct}%` }} /></div>
                  {d < i.duration_days && <div className="col-span-2 mt-2 text-[11px] text-muted-foreground">Gain actuel : <span className="num font-semibold text-gain">+{dec(perSec)}</span> chaque seconde (taux réel, {(i.rate_ppm / 10000).toFixed(2)} % / jour)</div>}
                  <div className="col-span-2 mt-5 grid grid-cols-3 gap-2 text-[11px]">
                    <div className="min-w-0"><div className="text-muted-foreground">Acquis (en direct)</div><span className="num block truncate text-gain">{dec(live)}</span></div>
                    <div className="min-w-0"><div className="text-muted-foreground">Retiré</div><Amount value={i.withdrawn} animate={false} /></div>
                    <div className="min-w-0"><div className="text-muted-foreground">Disponible</div><Amount value={avail} className="font-semibold" animate={false} /></div>
                  </div>
                  <div className="col-span-2 mt-5 space-y-3 border-t-2 border-edge pt-4">
                    <InvestWithdraw avail={avail} kycOk={kyc === "approved"} pending={withdraw.isPending} onWithdraw={(amount) => withdraw.mutate({ inv: i, amount })} />
                  </div>
                </div>
              );
            })}
          </section>
        ))}

        <section className="space-y-3">
          <h2 className="px-1 font-display text-xl font-extrabold tracking-tight">Mes dépôts et retraits d'investissement</h2>
          {(hist.data ?? []).length === 0 && <div className="fg-empty"><strong>Aucun pour l'instant</strong>Vos mouvements d'investissement apparaîtront ici.</div>}
          {(hist.data ?? []).map((h) => (
            <div key={h.dir + h.id} className="ink-card grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 text-xs">
              <div className="min-w-0"><div className="font-semibold">{h.dir === "in" ? "Dépôt investissement" : "Retrait investissement"} · {h.method}</div><div className="num mt-1 text-[11px] text-muted-foreground">{new Date(h.created_at).toLocaleString("fr-FR")}</div></div>
              <div className="text-right"><div className={cn("num font-bold", h.dir === "in" ? "text-gain" : "")}>{h.dir === "in" ? "+" : "−"}{fmtF(h.amount)}</div><div className="text-[10px] text-muted-foreground">{HSTATUS[h.status] ?? h.status}</div></div>
            </div>
          ))}
        </section>
      </>}

      {flow && <PayFlow mode="dep" purpose="invest" available={0} onClose={() => { setFlow(false); void qc.invalidateQueries({ queryKey: ["invest-history"] }); void qc.invalidateQueries({ queryKey: ["investments"] }); }} />}
    </div>
  );
}

function InvestWithdraw({ avail, kycOk, pending, onWithdraw }: { avail: number; kycOk: boolean; pending: boolean; onWithdraw: (amount: number) => void }) {
  const [v, setV] = useState("");
  const n = Number(v) || 0;
  const ok = canWithdrawInvest(avail, n) && kycOk && !pending;
  if (avail < INVEST_WITHDRAW_MIN) return <div className="text-center text-[11px] text-muted-foreground">Rien à retirer pour l'instant.</div>;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
        <input inputMode="numeric" aria-label="Montant à retirer" value={v} placeholder={`Montant (max ${fmtF(avail)})`} onChange={(e) => setV(String(Math.min(avail, Number(e.target.value.replace(/\D/g, "")) || 0) || ""))} className="num min-h-12 min-w-0 rounded-2xl border-2 border-edge bg-cream px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-edge" />
        <button onClick={() => setV(String(avail))} className="ink-btn bg-cream px-4 text-xs text-ink">Tout</button>
      </div>
      <button disabled={!ok} onClick={() => { onWithdraw(n); setV(""); }} className="ink-btn num w-full bg-ink text-sm text-cream disabled:opacity-40">
        <ArrowUpRight className="size-3.5" />{!kycOk ? "Identité à vérifier" : n ? `Retirer ${fmtF(n)}` : "Choisissez un montant"}
      </button>
    </div>
  );
}
