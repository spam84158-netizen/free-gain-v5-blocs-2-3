import { shouldInviteInstall } from "@/lib/install";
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
  pending: ["En attente de validation", "bg-fg-amber text-ink"],
  reviewing: ["En cours de vérification", "bg-fg-blue/15 text-foreground"],
  approved: ["Validé", "bg-fg-green text-ink"],
  rejected: ["Refusé", "bg-fg-red/15 text-loss"],
  credited: ["Crédité", "bg-fg-green text-ink"],
  paid: ["Payé et envoyé", "bg-fg-green text-ink"],
};

const OP_COLORS: Record<string, string> = {
  Wave: "bg-op-wave/20 text-foreground",
  MTN: "bg-op-mtn text-ink",
  Orange: "bg-op-orange/20 text-foreground",
  "Orange Money": "bg-op-orange/20 text-foreground",
  Moov: "bg-op-moov/20 text-foreground",
};

type Req = {
  id: string;
  k: string;
  p: "wallet" | "battery" | "invest";
  dir: "in" | "out";
  amount: number;
  net?: number;
  method: string;
  status: string;
  created_at: string;
};

function RequestStatus({ status }: { status: string }) {
  return (
    <span className={cn(
      "ink-chip inline-flex max-w-full whitespace-normal px-2.5 py-1 text-left text-[10px] font-bold leading-snug",
      STATUS[status]?.[1] || "bg-muted text-muted-foreground",
    )}>
      {STATUS[status]?.[0] ?? status}
    </span>
  );
}

function RequestCard({ request, compact = false }: { request: Req; compact?: boolean }) {
  const isDep = request.dir === "in";
  const cleanMethod = (request.method || "MTN").replace(/admin|administrateur/gi, "Mobile Money");
  const badgeColor = OP_COLORS[cleanMethod] || "bg-cream text-ink";
  const Icon = isDep ? ArrowDownLeft : ArrowUpRight;

  return (
    <article className={cn(
      compact ? "border-b-2 border-edge/10 p-4 last:border-0" : "ink-card p-4 sm:p-5",
    )}>
      <div className="flex items-start gap-3">
        <span className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-edge",
          isDep ? "bg-fg-green text-ink" : "bg-cream text-ink",
        )}>
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
            <h3 className="font-display text-sm font-bold leading-snug">{request.k}</h3>
            <div className={cn(
              "num break-words text-lg font-bold leading-tight",
              isDep ? "text-gain" : "text-foreground",
            )}>
              {isDep ? "+" : "−"}{fmtF(request.amount)}
            </div>
          </div>
          <div className="num mt-1 text-[10px] leading-relaxed text-muted-foreground">
            {new Date(request.created_at).toLocaleString("fr-FR")}
          </div>
          {!compact && request.net != null && request.net !== request.amount && request.net > 0 && (
            <div className="mt-1 text-xs text-muted-foreground">
              Net : <span className="num font-semibold">{fmtF(request.net)}</span>
            </div>
          )}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <span className={cn(
          "inline-flex max-w-full rounded-full border-2 border-edge px-2.5 py-1 text-[10px] font-bold",
          badgeColor,
        )}>
          {cleanMethod}
        </span>
        <RequestStatus status={request.status} />
      </div>
    </article>
  );
}

function WagerProgress({ deposited, wagered }: { deposited: number; wagered: number }) {
  const remaining = wagerRemaining(deposited, wagered);
  const required = wagerRequired(deposited);
  const progress = deposited ? Math.min(100, (wagered / required) * 100) : 100;

  return (
    <section className="ink-card p-4 sm:p-5" aria-labelledby="wager-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="eyebrow mb-1">Avant votre retrait</div>
          <h2 id="wager-title" className="font-display text-lg font-extrabold">Condition de mise</h2>
        </div>
        <span className={cn(
          "ink-chip px-3 py-1 text-xs font-bold",
          remaining > 0 ? "bg-fg-amber text-ink" : "bg-fg-green text-ink",
        )}>
          {remaining > 0 ? "En cours" : "Remplie"}
        </span>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-muted-foreground">
          <span className="num font-bold text-foreground">×{WAGER_MULTIPLIER}</span> les dépôts
        </span>
        <span className="num font-bold">
          {fmtF(Math.min(wagered, required))} / {fmtF(required)}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label="Progression de la condition de mise"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
        aria-valuetext={remaining > 0 ? `Encore ${fmtF(remaining)} à miser` : "Condition remplie"}
        className="mt-2 h-4 overflow-hidden rounded-full border-2 border-edge bg-cream"
      >
        <div
          className={cn("h-full rounded-full", remaining > 0 ? "bg-fg-amber" : "bg-fg-green")}
          style={{ width: `${progress}%` }}
        />
      </div>
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        {remaining > 0
          ? <>Encore <span className="num font-bold text-foreground">{fmtF(remaining)}</span> à miser avant de retirer les fonds déposés.</>
          : "Condition remplie : vos gains sont retirables."}
      </p>
    </section>
  );
}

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
        wd: (w.data ?? []) as { id: string; amount: number; net: number; method: string; status: string; created_at: string; source: string }[],
      };
    },
  });

  const open = (m: "dep" | "wd") => {
    // Installation proposée une fois ; après « Continuer sur le site », l'opération se fait normalement.
    if (shouldInviteInstall()) {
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
    <div className="fg-content-page fg-stagger space-y-6 pb-10">
      <header className="px-4 pt-4">
        <div className="eyebrow mb-2">Votre espace financier</div>
        <div className="flex items-center justify-between gap-3">
          <h1 className="font-display font-extrabold">Mon portefeuille</h1>
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-edge bg-cream text-ink">
            <Layers className="size-5" />
          </span>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">Vos fonds, vos mouvements. Tout au même endroit.</p>
      </header>

      <div className="fg-tabs" role="tablist" aria-label="Navigation du portefeuille">
        <button
          type="button"
          role="tab"
          id="wallet-tab"
          aria-controls="wallet-panel"
          aria-selected={section === "wallet"}
          onClick={() => setSection("wallet")}
          className="fg-tab"
        >
          <Layers className="mr-1.5 inline size-4" />Portefeuille
        </button>
        <button
          type="button"
          role="tab"
          id="requests-tab"
          aria-controls="requests-panel"
          aria-selected={section === "requests"}
          onClick={() => setSection("requests")}
          className="fg-tab"
        >
          <History className="mr-1.5 inline size-4" />Mes Dépôts & Retraits
          {requestsAll.length > 0 && (
            <span className="num ml-2 rounded-full bg-cream px-2 py-0.5 text-[10px] text-ink">
              {requestsAll.length}
            </span>
          )}
        </button>
      </div>

      {section === "wallet" ? (
        <div id="wallet-panel" role="tabpanel" aria-labelledby="wallet-tab" className="space-y-7">
          <section
            className="crossmarks mx-4 overflow-hidden rounded-[28px] border-2 border-edge bg-ink text-cream"
            style={{ boxShadow: "0 6px 0 var(--fg-red)" }}
            aria-label="Solde du compte de jeu"
          >
            <div className="p-5 pb-6 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-[11px] font-bold uppercase tracking-widest opacity-75">Compte de jeu</span>
                <span className="rounded-full border border-cream/30 px-3 py-1 text-[10px] font-bold uppercase tracking-wider">
                  Solde total
                </span>
              </div>
              <Amount
                value={balance + bonus}
                className="num mt-4 block break-words text-[clamp(2rem,8vw,4rem)] font-bold leading-tight tracking-tight"
              />
              <p className="mt-2 text-xs text-cream/65">Solde du compte et bonus inclus</p>
            </div>
            <div className="grid grid-cols-3 border-t-2 border-cream/20">
              {([
                ["Disponible", balance - locked, "text-cream"],
                ["Bloqué", locked, "text-fg-amber"],
                ["Bonus", bonus, "text-fg-green"],
              ] as const).map(([label, value, color], index) => (
                <div key={label} className={cn(
                  "min-w-0 px-2 py-4 sm:px-5 sm:py-5",
                  index > 0 && "border-l-2 border-cream/20",
                )}>
                  <div className="text-[9px] font-bold uppercase tracking-wider text-cream/65 sm:text-[11px]">{label}</div>
                  <Amount value={value} className={cn(
                    "num mt-1 block break-words text-xs font-bold sm:text-lg",
                    color,
                  )} />
                </div>
              ))}
            </div>
          </section>

          <div className="grid grid-cols-2 gap-3 px-4">
            <button
              type="button"
              onClick={() => open("dep")}
              className="ink-btn !h-auto !min-h-16 gap-2 bg-fg-green px-3 py-4 text-ink"
            >
              <ArrowDownLeft className="size-5 shrink-0" />
              <span className="font-display text-base font-extrabold">Déposer</span>
            </button>
            <button
              type="button"
              onClick={() => open("wd")}
              className="ink-btn !h-auto !min-h-16 gap-2 bg-cream px-3 py-4 text-ink"
            >
              <ArrowUpRight className="size-5 shrink-0" />
              <span className="font-display text-base font-extrabold">Retirer</span>
            </button>
          </div>

          <div className="px-4">
            <WagerProgress deposited={deposited} wagered={wagered} />
          </div>

          {withdrawalLocked && (
            <section className="mx-4 space-y-3" aria-label="Vérification d’identité">
              <div className="flex items-center gap-2">
                <span className="size-2 rounded-full bg-fg-amber" />
                <h2 className="font-display text-lg font-bold">Débloquez vos retraits</h2>
              </div>
              <KycForm />
            </section>
          )}

          <BatteryCard />

          <section className="ink-card mx-4 p-4 sm:p-5" aria-label="Code promo et frais">
            <div className="eyebrow mb-1">Un petit plus</div>
            <h2 className="mb-4 font-display text-lg font-extrabold">Votre code promo</h2>
            <PromoInput className="mb-4" />
            <div className="grid gap-3 border-t-2 border-edge/10 pt-4 sm:grid-cols-2">
              <div>
                <div className="text-xs font-bold">Dépôt dès <span className="num">{fmtF(MIN_DEPOSIT)}</span></div>
                <p className="mt-1 text-[11px] text-muted-foreground">Commission <span className="num">15 %</span></p>
              </div>
              <div>
                <div className="text-xs font-bold">Retrait dès <span className="num">{fmtF(MIN_WITHDRAW)}</span></div>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Frais <span className="num">20 %</span> à partir de <span className="num">{fmtF(3000)}</span>
                </p>
              </div>
            </div>
          </section>

          <Link to="/invest" className="press ink-card mx-4 flex items-center gap-3 p-4 sm:p-5">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-full border-2 border-edge bg-cream text-ink">
              <TrendingUp className="size-6" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="eyebrow mb-1 block">Un espace dédié</span>
              <span className="block font-display text-lg font-extrabold">Investissement</span>
              <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                Dépôt et retrait séparés, avec leur propre historique
              </span>
            </span>
            <ChevronRight className="size-5 shrink-0" />
          </Link>

          <DemoActivity />

          <section className="mx-4" aria-labelledby="recent-requests-title">
            <div className="mb-4 flex items-end justify-between gap-3">
              <div>
                <div className="eyebrow mb-1">Vos mouvements</div>
                <h2 id="recent-requests-title" className="font-display text-xl font-extrabold">Dépôts & retraits</h2>
              </div>
              <button
                type="button"
                onClick={() => setSection("requests")}
                className="press flex min-h-11 shrink-0 items-center gap-1 rounded-full border-2 border-edge bg-cream px-3 text-xs font-bold"
              >
                Tout voir <ChevronRight className="size-4" />
              </button>
            </div>
            {requestsAll.length === 0 ? (
              <div className="fg-empty">
                <strong>Votre historique commence ici</strong>
                Aucun dépôt ni retrait pour l’instant.
              </div>
            ) : (
              <div className="ink-card overflow-hidden">
                {requestsAll.slice(0, 8).map((r) => (
                  <RequestCard key={r.dir + r.id} request={r} compact />
                ))}
              </div>
            )}
          </section>

          <section className="mx-4" aria-labelledby="games-history-title">
            <div className="mb-4">
              <div className="eyebrow mb-1">Au fil du jeu</div>
              <h2 id="games-history-title" className="font-display text-xl font-extrabold">Parties & gains</h2>
            </div>
            {txs.length === 0 ? (
              <div className="fg-empty">
                <strong>Pas encore d’opération</strong>
                Vos parties et vos gains apparaîtront ici.
              </div>
            ) : (
              <div className="ink-card overflow-hidden">
                {txs.slice(0, 30).map((t) => (
                  <div key={t.id} className="flex flex-col gap-2 border-b-2 border-edge/10 p-4 last:border-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                    <div className="min-w-0">
                      <div className="break-words text-sm font-bold">{t.label}</div>
                      <div className="num mt-1 text-[10px] text-muted-foreground">
                        {new Date(t.at).toLocaleString("fr-FR")}
                      </div>
                    </div>
                    <span className={cn(
                      "num shrink-0 text-base font-bold",
                      t.amount > 0 ? "text-gain" : "text-muted-foreground",
                    )}>
                      {t.amount > 0 ? "+" : ""}{fmtF(t.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        <div id="requests-panel" role="tabpanel" aria-labelledby="requests-tab" className="space-y-5 px-4">
          <section className="ink-card p-5 sm:p-6">
            <div className="eyebrow mb-2">Le détail de vos mouvements</div>
            <h2 className="font-display text-2xl font-extrabold leading-tight tracking-tight">
              Mes Dépôts & Retraits
            </h2>
            <p className="mt-3 max-w-lg text-sm leading-relaxed text-muted-foreground">
              Compte de jeu, batterie et investissement ont chacun leurs dépôts et retraits.
            </p>
            <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Filtrer les demandes">
              {([["all", "Tout"], ["wallet", "Compte"], ["battery", "Batterie"], ["invest", "Invest."]] as const).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFilter(k)}
                  aria-pressed={filter === k}
                  className={cn(
                    "press min-h-11 rounded-full border-2 border-edge px-4 text-xs font-bold",
                    filter === k ? "bg-ink text-cream" : "bg-cream text-ink",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </section>

          {!session ? (
            <div className="fg-empty">
              <strong>Votre historique personnel</strong>
              Connectez-vous pour consulter vos demandes.
            </div>
          ) : requestsList.length === 0 ? (
            <div className="fg-empty">
              <strong>Aucune demande pour l’instant</strong>
              Aucune demande de dépôt ou retrait enregistrée.
            </div>
          ) : (
            <div className="fg-stagger grid items-start gap-4 md:grid-cols-2">
              {requestsList.map((r) => (
                <RequestCard key={r.dir + r.id} request={r} />
              ))}
            </div>
          )}
        </div>
      )}

      {flow && (
        <PayFlow
          mode={flow}
          available={flow === "wd" ? balance + bonus - locked : balance - locked}
          onClose={() => {
            setFlow(null);
            void qc.invalidateQueries({ queryKey: ["my-requests"] });
          }}
        />
      )}
    </div>
  );
}
