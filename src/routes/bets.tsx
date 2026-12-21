import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Ticket, Search, ChevronRight } from "lucide-react";
import { Crest } from "@/components/fg/Crest";
import type { Selection } from "@/lib/sports";
import { useStore, type Bet } from "@/lib/store";
import { fmtF } from "@/lib/format";
import { cashoutOffer } from "@/lib/cashout";
import { useMatches } from "@/lib/use-matches";
import { db } from "@/lib/db";

export const Route = createFileRoute("/bets")({
  head: () => ({ meta: [
    { title: "Mes paris — Christmas Free Gain" },
    { name: "description", content: "Vos coupons en cours et réglés, avec cash-out." },
    { property: "og:title", content: "Mes paris — Christmas Free Gain" },
    { property: "og:description", content: "Suivez vos coupons Christmas Free Gain." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Bets,
});

const statuses = {
  open: { label: "En cours", tone: "bg-fg-amber text-ink" },
  won: { label: "Gagné", tone: "bg-fg-green text-ink" },
  lost: { label: "Perdu", tone: "bg-fg-red text-white" },
  cashout: { label: "Cash-out", tone: "bg-fg-blue text-white" },
  refunded: { label: "Mise remboursée", tone: "bg-fg-blue text-white" },
  refused: { label: "Refusé", tone: "bg-fg-red text-white" },
};

function BetCard({ b }: { b: Bet }) {
  const { settle } = useStore();
  const { list: matches } = useMatches();
  const co = cashoutOffer(b, matches);
  const status = statuses[b.status];

  return (
    <article className="ink-card min-w-0 overflow-hidden">
      <div className={`h-2 border-b-2 border-edge ${status.tone}`} />
      <div className="p-4 sm:p-5">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="eyebrow">
              {b.type === "combi" ? `Combiné · ${b.selections.length} sélections` : "Pari simple"}
            </div>
            <div className="num mt-1 break-all text-xs text-muted-foreground">
              {b.id}
            </div>
          </div>
          <span className={`shrink-0 rounded-full border-2 border-edge px-3 py-1 text-xs font-bold ${status.tone}`}>
            {status.label}
          </span>
        </header>

        <ul className="my-4 divide-y-2 divide-edge/10 border-y-2 border-edge/10">
          {b.selections.map((s, i) => (
            <li key={s.id}>
              <Link to="/match/$id" params={{ id: s.matchId }} className="press flex items-start gap-3 py-3" aria-label={`Ouvrir le match ${s.matchName}`}>
                <span className="num flex size-7 shrink-0 items-center justify-center rounded-full border-2 border-edge bg-cream text-[11px] font-bold text-ink">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  {s.ev ? (
                    <>
                      <div className="truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                        {s.ev.league}{s.ev.start ? ` · ${new Date(s.ev.start).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}` : ""}
                      </div>
                      {([[s.ev.home, s.ev.homeLogo], [s.ev.away, s.ev.awayLogo]] as const).map(([n, logo]) => (
                        <div key={n} className="mt-1 flex items-center gap-2"><Crest src={logo} alt={n} size={18} /><span className="min-w-0 truncate text-sm font-bold">{n}</span></div>
                      ))}
                    </>
                  ) : (
                    <div className="break-words text-sm font-bold">{s.matchName}</div>
                  )}
                  <div className="mt-1 break-words text-xs text-muted-foreground">
                    {s.market} : <span className="font-bold text-foreground">{s.label}</span>
                  </div>
                </div>
                <span className="num shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-bold">
                  {s.odd.toFixed(2)}
                </span>
                <ChevronRight className="mt-1 size-4 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="eyebrow">Mise</div>
            <div className="num mt-1 text-sm font-bold">{fmtF(b.stake)}</div>
          </div>
          <div className="text-right">
            <div className="eyebrow">Cote totale</div>
            <div className="num mt-1 text-sm font-bold">{b.odd.toFixed(2)}</div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-edge bg-cream p-3">
          <span className="text-xs font-bold">
            {b.status === "open" ? "Gain potentiel" : "Montant du coupon"}
          </span>
          <span className="num text-lg font-bold text-gain">
            {fmtF(b.payout ?? b.stake * b.odd)}
          </span>
        </div>

        {b.status === "open" && co !== null && (
          <button
            onClick={async () => {
              const { data, error } = await db.from("bets").update({
                status: "cashout",
                payout: co,
                settled_by: "player",
                settled_at: new Date().toISOString(),
              }).eq("id", b.id).eq("status", "open").select("id");
              if (error || !data?.length) { toast.error("Ce coupon est déjà réglé."); return; }
              settle(b.id, "cashout", co);
              toast.success(`Cash-out ${fmtF(co)}`);
            }}
            className="ink-btn mt-4 w-full bg-fg-yellow text-ink"
          >
            Cash-out <span className="num">{fmtF(co)}</span>
          </button>
        )}
      </div>
    </article>
  );
}

function CouponCode() {
  const { loadSlip } = useStore();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [found, setFound] = useState<{ id: string; selections: Selection[] } | null>(null);

  const search = async () => {
    const c = code.trim().toUpperCase();
    if (c.length < 4) {
      toast.error("Entrez un code coupon");
      return;
    }
    setBusy(true);
    const { data, error } = await db.rpc("get_coupon", { _id: c });
    setBusy(false);
    if (error || !data) {
      setFound(null);
      toast.error("Coupon introuvable", { description: "Vérifiez le code." });
      return;
    }
    setFound(data as { id: string; selections: Selection[] });
  };

  return (
    <section className="ink-card p-4 sm:p-5" aria-labelledby="coupon-code-title">
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-edge bg-cream">
          <Search className="size-5" />
        </span>
        <div>
          <div className="eyebrow">Un coupon à partager</div>
          <h2 id="coupon-code-title" className="font-display text-xl font-extrabold">
            Code coupon
          </h2>
        </div>
      </div>
      <p className="mt-3 max-w-xl text-sm text-muted-foreground">
        Entrez le code d'un coupon pour afficher ses matchs et les mettre dans votre ticket.
      </p>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") void search(); }}
          placeholder="Ex. FGAB12CD34"
          aria-label="Code coupon"
          className="ink-card num h-12 min-w-0 w-full !bg-cream px-4 text-sm uppercase outline-none focus-visible:ring-2 focus-visible:ring-edge focus-visible:ring-offset-2"
        />
        <button
          onClick={() => void search()}
          disabled={busy}
          className="ink-btn bg-fg-yellow px-5 text-ink disabled:opacity-60"
        >
          <Search className="size-4" />
          {busy ? "…" : "Afficher"}
        </button>
      </div>

      {found && (
        <div className="mt-5 border-t-2 border-edge pt-4">
          <div className="num break-words text-xs font-bold">
            Coupon {found.id} · {found.selections.length} match{found.selections.length > 1 ? "s" : ""}
          </div>
          <ul className="mt-2 divide-y-2 divide-edge/10">
            {found.selections.map((s) => (
              <li key={s.id} className="flex items-start justify-between gap-3 py-3">
                <div className="min-w-0 text-sm">
                  <div className="break-words font-bold">{s.matchName}</div>
                  <div className="mt-1 break-words text-xs text-muted-foreground">
                    {s.market} : {s.label}
                  </div>
                </div>
                <span className="num shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-bold">
                  {Number(s.odd).toFixed(2)}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex items-center justify-between rounded-xl bg-cream p-3 text-sm">
            <span className="font-semibold">Cote totale</span>
            <span className="num font-bold">
              {found.selections.reduce((a, s) => a * Number(s.odd), 1).toFixed(2)}
            </span>
          </div>
          <button
            onClick={() => {
              loadSlip(found.selections.map((s) => ({ ...s, odd: Number(s.odd) })));
              toast.success("Matchs ajoutés à votre ticket", {
                description: "Choisissez votre mise sur la page Sports.",
              });
            }}
            className="ink-btn mt-4 w-full bg-cream text-ink"
          >
            <Ticket className="size-4" />Mettre dans mon ticket
          </button>
        </div>
      )}
    </section>
  );
}

function Bets() {
  const { bets } = useStore();
  const [tab, setTab] = useState<"open" | "done">("open");
  const shown = bets.filter((b) => (tab === "open" ? b.status === "open" : b.status !== "open"));

  return (
    <div className="fg-content-page fg-stagger space-y-6 px-4 pb-10 pt-4">
      <header className="flex items-center justify-between gap-4">
        <div>
          <div className="eyebrow mb-1">Votre carnet de jeu</div>
          <h1 className="font-display font-extrabold">Mes paris</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Vos sélections. Vos mises. Tous vos résultats.
          </p>
        </div>
        <span className="flex size-14 shrink-0 -rotate-6 items-center justify-center rounded-full border-2 border-edge bg-fg-yellow text-ink shadow-card">
          <Ticket className="size-6" />
        </span>
      </header>

      <CouponCode />

      <section aria-label="Vos coupons" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-extrabold">Mes coupons</h2>
          <span className="num rounded-full border-2 border-edge bg-cream px-3 py-1 text-xs font-bold">
            {shown.length}
          </span>
        </div>
        <div className="fg-tabs !px-0" role="tablist" aria-label="Statut des paris">
          {(["open", "done"] as const).map((k) => (
            <button
              key={k}
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              className="fg-tab"
            >
              {k === "open" ? "En cours" : "Réglés"}
            </button>
          ))}
        </div>

        {shown.length ? (
          <div className="fg-stagger grid items-start gap-5 md:grid-cols-2">
            {shown.map((b) => <BetCard key={b.id} b={b} />)}
          </div>
        ) : (
          <div className="ink-card px-5 py-8 text-center">
            <Ticket className="mx-auto mb-4 size-8" />
            <div className="fg-empty !m-0 !p-0">
              <strong>Aucun coupon ici.</strong>
              Retrouvez vos paris dans cet espace dès votre prochaine mise.
            </div>
            <Link to="/sports" className="ink-btn mt-5 bg-fg-yellow px-6 text-ink">
              Parier maintenant
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
