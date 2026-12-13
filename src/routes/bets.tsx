import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Ticket, Search } from "lucide-react";
import type { Selection } from "@/lib/sports";
import { useStore, type Bet } from "@/lib/store";
import { fmtF } from "@/lib/format";
import { cashoutValue } from "@/lib/rules";
import { cn } from "@/lib/utils";
import { db } from "@/lib/db";

export const Route = createFileRoute("/bets")({
  head: () => ({ meta: [
    { title: "Mes paris — Free Gain" },
    { name: "description", content: "Vos coupons en cours et réglés, avec cash-out." },
    { property: "og:title", content: "Mes paris — Free Gain" },
    { property: "og:description", content: "Suivez vos coupons Free Gain." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Bets,
});

function BetCard({ b }: { b: Bet }) {
  const { settle } = useStore();
  const co = cashoutValue(b.stake, b.odd, 0.5);
  const status = { open: ["En cours", "text-amber"], won: ["Gagné", "text-gain"], lost: ["Perdu", "text-loss"], cashout: ["Cash-out", "text-sky"], refunded: ["Mise remboursée", "text-sky"], refused: ["Refusé", "text-loss"] }[b.status];
  return (
    <div className="mx-3 mb-2 rounded-lg border bg-card px-4 py-3">
      <div className="flex justify-between text-xs"><span className="num text-muted-foreground">{b.id} · {b.type === "combi" ? `Combiné ${b.selections.length}` : "Simple"}</span><span className={status[1]}>{status[0]}</span></div>
      {b.selections.map((s) => <div key={s.id} className="mt-1 flex justify-between text-sm"><span className="truncate">{s.label} <span className="text-muted-foreground">· {s.matchName}</span></span><span className="num">{s.odd.toFixed(2)}</span></div>)}
      <div className="mt-2 flex justify-between text-xs"><span className="num">Mise {fmtF(b.stake)} · Cote {b.odd.toFixed(2)}</span><span className="num text-gain">{fmtF(b.payout ?? b.stake * b.odd)}</span></div>
      {b.status === "open" && (
        <div className="mt-2">
          <button onClick={() => { settle(b.id, "cashout", co); void db.from("bets").update({ status: "cashout", payout: co, settled_by: "player", settled_at: new Date().toISOString() }).eq("id", b.id); toast.success(`Cash-out ${fmtF(co)}`); }} className="press h-9 w-full rounded-md bg-amber text-xs font-semibold text-primary-foreground">Cash-out {fmtF(co)}</button>
        </div>
      )}
    </div>
  );
}


function CouponCode() {
  const { loadSlip } = useStore();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [found, setFound] = useState<{ id: string; selections: Selection[] } | null>(null);
  const search = async () => {
    const c = code.trim().toUpperCase();
    if (c.length < 4) { toast.error("Entrez un code coupon"); return; }
    setBusy(true);
    const { data, error } = await db.rpc("get_coupon", { _id: c });
    setBusy(false);
    if (error || !data) { setFound(null); toast.error("Coupon introuvable", { description: "Vérifiez le code." }); return; }
    setFound(data as { id: string; selections: Selection[] });
  };
  return (
    <div className="mx-3 mb-3 rounded-lg border bg-card p-3">
      <div className="text-sm font-semibold">Code coupon</div>
      <div className="mt-0.5 text-xs text-muted-foreground">Entrez le code d'un coupon pour afficher ses matchs et les mettre dans votre ticket.</div>
      <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <input value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void search(); }} placeholder="Ex. FGAB12CD34" aria-label="Code coupon"
          className="num h-10 min-w-0 rounded-md border bg-background px-3 text-sm uppercase outline-hidden focus:border-primary" />
        <button onClick={() => void search()} disabled={busy} className="press flex h-10 items-center gap-1 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-60"><Search className="size-3.5" />{busy ? "…" : "Afficher"}</button>
      </div>
      {found && (
        <div className="mt-3 border-t pt-2">
          <div className="num text-xs text-muted-foreground">Coupon {found.id} · {found.selections.length} match{found.selections.length > 1 ? "s" : ""}</div>
          {found.selections.map((s) => (
            <div key={s.id} className="mt-1 grid grid-cols-[minmax(0,1fr)_auto] gap-2 text-sm"><span className="truncate">{s.matchName} <span className="text-muted-foreground">· {s.market} : {s.label}</span></span><span className="num">{Number(s.odd).toFixed(2)}</span></div>
          ))}
          <div className="mt-2 flex justify-between text-xs"><span className="text-muted-foreground">Cote totale</span><span className="num font-semibold">{found.selections.reduce((a, s) => a * Number(s.odd), 1).toFixed(2)}</span></div>
          <button onClick={() => { loadSlip(found.selections.map((s) => ({ ...s, odd: Number(s.odd) }))); toast.success("Matchs ajoutés à votre ticket", { description: "Choisissez votre mise sur la page Sports." }); }} className="press mt-2 h-9 w-full rounded-md border text-xs font-semibold">Mettre dans mon ticket</button>
        </div>
      )}
    </div>
  );
}

function Bets() {
  const { bets } = useStore();
  const [tab, setTab] = useState<"open" | "done">("open");
  const shown = bets.filter((b) => (tab === "open" ? b.status === "open" : b.status !== "open"));
  return (
    <div className="fg-content-page">
      <div className="flex items-center justify-between border-b px-4 py-3"><div className="flex items-center gap-2"><Ticket className="size-4" /><h1 className="font-display font-semibold">Mes paris</h1></div>
        <div className="flex rounded-md border p-0.5 text-xs">{(["open", "done"] as const).map((k) => <button key={k} onClick={() => setTab(k)} className={cn("rounded px-3 py-1", tab === k && "bg-foreground text-background")}>{k === "open" ? "En cours" : "Réglés"}</button>)}</div></div>
      <div className="pt-3"><CouponCode />{shown.length ? shown.map((b) => <BetCard key={b.id} b={b} />) : <div className="p-8 text-center text-sm text-muted-foreground">Aucun coupon ici. <Link to="/sports" className="text-primary">Parier maintenant</Link></div>}</div>
    </div>
  );
}
