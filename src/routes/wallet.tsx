import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { KycForm } from "@/components/fg/KycForm";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { ArrowDownLeft, ArrowUpRight, History, Layers, TrendingUp, ChevronRight } from "lucide-react";
import { useStore } from "@/lib/store";
import { fmtF } from "@/lib/format";
import { MIN_DEPOSIT, MIN_WITHDRAW, WAGER_MULTIPLIER, wagerRemaining, wagerRequired } from "@/lib/rules";
import { PayFlow } from "@/components/fg/PayFlow";
import { PromoInput } from "@/components/fg/PromoInput";
import { DemoActivity } from "@/components/fg/DemoActivity";
import { BatteryCard } from "@/components/fg/BatteryCard";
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

const STATUS: Record<string, [string, string]> = {
  pending: ["En attente de validation", "bg-amber/15 text-amber border-amber/30"],
  reviewing: ["En cours de vérification", "bg-sky/15 text-sky border-sky/30"],
  approved: ["Validé", "bg-gain/15 text-gain border-gain/30"],
  rejected: ["Refusé", "bg-loss/15 text-loss border-loss/30"],
  credited: ["Crédité", "bg-gain/15 text-gain border-gain/30"],
  paid: ["Payé et envoyé", "bg-gain/15 text-gain border-gain/30"]
};

const OP_COLORS: Record<string, string> = {
  "Wave": "bg-[#1DA1F2]/20 text-[#1DA1F2] border-[#1DA1F2]/40",
  "MTN": "bg-[#FFCC00]/20 text-[#FFCC00] border-[#FFCC00]/40",
  "Orange": "bg-[#FF7900]/20 text-[#FF7900] border-[#FF7900]/40",
  "Orange Money": "bg-[#FF7900]/20 text-[#FF7900] border-[#FF7900]/40",
  "Moov": "bg-[#005CA9]/20 text-[#005CA9] border-[#005CA9]/40",
};

function Wallet() {
  const { balance, bonus, txs, deposited, wagered } = useStore();
  const search = Route.useSearch();
  const [section, setSection] = useState<"wallet" | "requests">("wallet");
  const [filter, setFilter] = useState<"all" | "wallet" | "battery" | "invest">("all");
  const [flow, setFlow] = useState<"dep" | "wd" | null>(null);
  const { session, profile, kyc } = useAuth();
  const withdrawalLocked = !!profile?.withdraw_verification_required && kyc !== "approved";
  const navTo = useNavigate();
  const qc = useQueryClient();
  const wagerLeft = wagerRemaining(deposited, wagered);
  const locked = Math.min(balance, wagerLeft > 0 ? deposited : 0);

  const mine = useQuery({
    enabled: !!session,
    queryKey: ["my-requests", session?.user.id],
    queryFn: async () => {
      const [d, w, c] = await Promise.all([
        db.from("deposits").select("id, amount, net, method, status, created_at, review_level, purpose").order("created_at", { ascending: false }).limit(50),
        db.from("withdrawals").select("id, amount, net, method, account, status, created_at, source, extra_verification").order("created_at", { ascending: false }).limit(50),
        db.from("wallet_credits").select("id, amount, kind, created_at").eq("kind", "admin").order("created_at", { ascending: false }).limit(30),
      ]);
      return {
        dep: (d.data ?? []) as { id: string; amount: number; net: number; method: string; status: string; created_at: string; purpose?: string }[],
        cr: (c.data ?? []) as { id: string; amount: number; created_at: string }[],
        wd: (w.data ?? []) as { id: string; amount: number; net: number; method: string; status: string; created_at: string; source: string }[]
      };
    }
  });

  const open = (m: "dep" | "wd") => {
    const isApp = typeof window !== "undefined" && (window.matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true);
    if (!isApp) {
      window.dispatchEvent(new CustomEvent("fg:require-install", { detail: { action: m } }));
      return;
    }
    if (!session) { toast("Connectez-vous pour continuer"); navTo({ to: "/login" }); return; }
    if (profile?.status === "blocked") { toast.error("Compte suspendu. Contactez l'assistance."); return; }
    if (m === "wd") {
      if (withdrawalLocked) { toast.error("Confirmez votre identité pour débloquer tous les retraits"); return; }
      if (wagerLeft > 0) { toast.error(`Condition de mise : encore ${fmtF(wagerLeft)} à miser`); return; }
      if (balance + bonus - locked < MIN_WITHDRAW) { toast.error(`Retrait minimum ${fmtF(MIN_WITHDRAW)}`); return; }
    }
    setFlow(m);
  };

  type Req = { id: string; k: string; p: "wallet" | "battery" | "invest"; dir: "in" | "out"; amount: number; net?: number; method: string; status: string; created_at: string };
  const requestsAll: Req[] = [
    ...(mine.data?.dep ?? []).map((r): Req => ({ id: r.id, k: r.purpose === "battery" ? "Recharge batterie" : r.purpose === "invest" ? "Dépôt investissement" : "Dépôt compte", p: (r.purpose as Req["p"]) ?? "wallet", dir: "in", amount: r.amount, net: r.net, method: r.method || "MTN", status: r.status, created_at: r.created_at })),
    ...(mine.data?.wd ?? []).map((r): Req => ({ id: r.id, k: r.source === "investment" ? "Retrait investissement" : "Retrait compte", p: r.source === "investment" ? "invest" : "wallet", dir: "out", amount: r.amount, net: r.net, method: r.method || "MTN", status: r.status, created_at: r.created_at })),
    // Un dépôt enregistré par l'équipe apparaît comme votre propre dépôt.
    ...(mine.data?.cr ?? []).map((r): Req => ({ id: r.id, k: "Dépôt compte", p: "wallet", dir: "in", amount: r.amount, method: "Mobile Money", status: "credited", created_at: r.created_at })),
  ].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const requestsList = requestsAll.filter((r) => filter === "all" || r.p === filter);

  // Ouverture directe depuis les boutons Dépôt / Retrait de l'en-tête.
  useEffect(() => { if (search.tab) open(search.tab); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [search.tab]);

  return (
    <div className="fg-content-page pb-8">
      {/* Sélecteur d'onglets principal */}
      <div className="m-3 grid grid-cols-2 gap-1 rounded-2xl border bg-card p-1 text-xs font-semibold">
        <button
          onClick={() => setSection("wallet")}
          className={cn("press flex h-10 items-center justify-center gap-1.5 rounded-xl transition-all", section === "wallet" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground")}
        >
          <Layers className="size-4" /> Portefeuille
        </button>
        <button
          onClick={() => setSection("requests")}
          className={cn("press flex h-10 items-center justify-center gap-1.5 rounded-xl transition-all", section === "requests" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground")}
        >
          <History className="size-4" /> Mes Dépôts & Retraits
          {requestsAll.length > 0 && <span className="ml-1 rounded-full bg-background/30 px-1.5 py-0.5 text-[10px]">{requestsAll.length}</span>}
        </button>
      </div>

      {section === "wallet" ? (
        <>
          <section className="bg-hero m-3 overflow-hidden rounded-2xl border shadow-card rise">
            <div className="border-b p-4">
              <div className="eyebrow">Compte de jeu · solde total</div>
              <Amount value={balance + bonus} className="font-display text-3xl font-bold" />
            </div>
            <div className="grid grid-cols-3 divide-x text-center">
              {[["Disponible", balance - locked, ""], ["Bloqué", locked, "text-amber"], ["Bonus", bonus, "text-primary"]].map(([k, v, c]) => (
                <div key={k as string} className="min-w-0 p-3">
                  <div className="eyebrow">{k}</div>
                  <Amount value={v as number} className={cn("text-sm font-semibold", c as string)} />
                </div>
              ))}
            </div>
          </section>

          <div className="mx-3 space-y-2 rounded-lg border p-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-medium">Condition de mise (×{WAGER_MULTIPLIER} les dépôts)</span>
              <span className="num">{fmtF(Math.min(wagered, wagerRequired(deposited)))} / {fmtF(wagerRequired(deposited))}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full bg-primary" style={{ width: `${deposited ? Math.min(100, (wagered / wagerRequired(deposited)) * 100) : 100}%` }} />
            </div>
            <p className="text-muted-foreground">{wagerLeft > 0 ? `Encore ${fmtF(wagerLeft)} à miser avant de retirer les fonds déposés.` : "Condition remplie : vos gains sont retirables."}</p>
          </div>

          <BatteryCard />

          <div className="m-3 grid grid-cols-2 gap-2">
            <button onClick={() => open("dep")} className="press shine bg-grad-primary flex h-16 flex-col items-center justify-center rounded-2xl font-bold">
              <ArrowDownLeft className="size-5" />Déposer sur le compte
            </button>
            <button onClick={() => open("wd")} className="press flex h-16 flex-col items-center justify-center rounded-2xl border bg-card font-bold">
              <ArrowUpRight className="size-5" />Retirer du compte
            </button>
          </div>

          <div className="mx-3 rounded-2xl border bg-card p-3 text-[11px] text-muted-foreground">
            <PromoInput className="mb-4" />
            Dépôt dès {fmtF(MIN_DEPOSIT)} (commission 15 %) · retrait dès {fmtF(MIN_WITHDRAW)} (frais 20 % à partir de {fmtF(3000)}).
          </div>

          {withdrawalLocked && <div className="m-3"><KycForm /></div>}

          <Link to="/invest" className="press mx-3 mt-3 flex items-center gap-3 rounded-2xl border bg-card p-3">
            <span className="bg-grad-gold flex size-10 shrink-0 items-center justify-center rounded-xl"><TrendingUp className="size-5" /></span>
            <span className="min-w-0 flex-1"><span className="block text-sm font-bold">Investissement</span><span className="block text-[11px] text-muted-foreground">Dépôt et retrait séparés, avec leur propre historique</span></span>
            <ChevronRight className="size-4 text-muted-foreground" />
          </Link>

          <DemoActivity />

          <section className="mx-3 mt-3 overflow-hidden rounded-2xl border bg-card">
            <div className="flex items-center justify-between border-b px-3 py-2">
              <span className="eyebrow">Mes derniers dépôts et retraits</span>
              <button onClick={() => setSection("requests")} className="text-[11px] text-primary underline">Tout voir</button>
            </div>
            {requestsAll.length === 0 && <div className="px-3 py-4 text-center text-xs text-muted-foreground">Aucun dépôt ni retrait pour l'instant.</div>}
            {requestsAll.slice(0, 8).map((r) => (
              <div key={r.dir + r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b px-3 py-2 text-xs last:border-0">
                <div className="min-w-0">
                  <div className="truncate font-semibold">{r.k} · {r.method}</div>
                  <div className="num text-[10px] text-muted-foreground">{new Date(r.created_at).toLocaleString("fr-FR")}</div>
                </div>
                <div className="text-right">
                  <div className={cn("num font-bold", r.dir === "in" ? "text-gain" : "")}>{r.dir === "in" ? "+" : "−"}{fmtF(r.amount)}</div>
                  <span className={cn("rounded-full border px-1.5 py-0.5 text-[10px] font-semibold", STATUS[r.status]?.[1] || "bg-muted text-muted-foreground")}>{STATUS[r.status]?.[0] ?? r.status}</span>
                </div>
              </div>
            ))}
          </section>

          <div className="mt-4 border-t">
            <div className="eyebrow px-4 py-3">Historique des parties & gains</div>
            {txs.length === 0 && <div className="px-4 pb-6 text-sm text-muted-foreground">Aucune opération pour l'instant.</div>}
            {txs.slice(0, 30).map((t) => (
              <div key={t.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-t px-4 py-2.5 text-sm">
                <div className="min-w-0">
                  <div className="truncate">{t.label}</div>
                  <div className="num text-[11px] text-muted-foreground">{new Date(t.at).toLocaleString("fr-FR")}</div>
                </div>
                <span className={cn("num whitespace-nowrap font-semibold", t.amount > 0 ? "text-gain" : "text-muted-foreground")}>
                  {t.amount > 0 ? "+" : ""}{fmtF(t.amount)}
                </span>
              </div>
            ))}
          </div>
        </>
      ) : (
        /* SECTION DÉDIÉE : MES DÉPÔTS ET RETRAITS */
        <div className="m-3 space-y-3">
          <div className="rounded-2xl border bg-card p-4">
            <h2 className="text-base font-bold">Historique complet des Dépôts & Retraits</h2>
            <p className="mt-1 text-xs text-muted-foreground">Compte de jeu, batterie et investissement ont chacun leurs dépôts et retraits.</p>
            <div className="mt-3 grid grid-cols-4 gap-1 text-[11px] font-semibold">
              {([["all", "Tout"], ["wallet", "Compte"], ["battery", "Batterie"], ["invest", "Invest."]] as const).map(([k, l]) => (
                <button key={k} onClick={() => setFilter(k)} className={cn("press h-8 rounded-lg border", filter === k ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground")}>{l}</button>
              ))}
            </div>
          </div>

          {!session ? (
            <div className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">
              Connectez-vous pour consulter vos demandes.
            </div>
          ) : requestsList.length === 0 ? (
            <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
              Aucune demande de dépôt ou retrait enregistrée.
            </div>
          ) : (
            <div className="space-y-2">
              {requestsList.map((r) => {
                const isDep = r.dir === "in";
                const cleanMethod = (r.method || "MTN").replace(/admin|administrateur/gi, "Mobile Money");
                const badgeColor = OP_COLORS[cleanMethod] || "bg-card border-border text-foreground";
                return (
                  <div key={r.id} className="rounded-2xl border bg-card p-3 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className={cn("rounded-lg border px-2 py-1 text-xs font-bold", badgeColor)}>
                          {cleanMethod}
                        </span>
                        <div>
                          <div className="text-sm font-bold">{r.k}</div>
                          <div className="text-[11px] text-muted-foreground">{new Date(r.created_at).toLocaleString("fr-FR")}</div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className={cn("num text-base font-bold", isDep ? "text-gain" : "text-foreground")}>
                          {isDep ? "+" : "-"}{fmtF(r.amount)}
                        </div>
                        {r.net != null && r.net !== r.amount && r.net > 0 && (
                          <div className="text-[10px] text-muted-foreground">Net : {fmtF(r.net)}</div>
                        )}
                      </div>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between border-t pt-2 text-xs">
                      <span className="text-[11px] text-muted-foreground">Statut</span>
                      <span className={cn("rounded-full border px-2 py-0.5 text-[11px] font-semibold", STATUS[r.status]?.[1] || "bg-muted text-muted-foreground")}>
                        {STATUS[r.status]?.[0] ?? r.status}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {flow && <PayFlow mode={flow} available={flow === "wd" ? balance + bonus - locked : balance - locked} onClose={() => { setFlow(null); void qc.invalidateQueries({ queryKey: ["my-requests"] }); }} />}
    </div>
  );
}
