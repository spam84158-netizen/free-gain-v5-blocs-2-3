import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Ticket } from "lucide-react";
import { useStore, type Bet } from "@/lib/store";
import { fmtF } from "@/lib/format";
import { cashoutValue } from "@/lib/rules";
import { cn } from "@/lib/utils";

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
  const status = { open: ["En cours", "text-amber"], won: ["Gagné", "text-gain"], lost: ["Perdu", "text-loss"], cashout: ["Cash-out", "text-sky"] }[b.status];
  const simulate = () => { const won = Math.random() < 1 / b.odd + 0.05; settle(b.id, won ? "won" : "lost", won ? Math.floor(b.stake * b.odd) : 0); toast(won ? "Pari gagné !" : "Pari perdu"); };
  return (
    <div className="mx-3 mb-2 rounded-lg border bg-card px-4 py-3">
      <div className="flex justify-between text-xs"><span className="num text-muted-foreground">{b.id} · {b.type === "combi" ? `Combiné ${b.selections.length}` : "Simple"}</span><span className={status[1]}>{status[0]}</span></div>
      {b.selections.map((s) => <div key={s.id} className="mt-1 flex justify-between text-sm"><span className="truncate">{s.label} <span className="text-muted-foreground">· {s.matchName}</span></span><span className="num">{s.odd.toFixed(2)}</span></div>)}
      <div className="mt-2 flex justify-between text-xs"><span className="num">Mise {fmtF(b.stake)} · Cote {b.odd.toFixed(2)}</span><span className="num text-gain">{fmtF(b.payout ?? b.stake * b.odd)}</span></div>
      {b.status === "open" && (
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button onClick={() => { settle(b.id, "cashout", co); toast.success(`Cash-out ${fmtF(co)}`); }} className="press h-9 rounded-md bg-amber text-xs font-semibold text-primary-foreground">Cash-out {fmtF(co)}</button>
          <button onClick={simulate} className="press h-9 rounded-md border text-xs">Simuler le résultat</button>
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
    <div>
      <div className="flex items-center justify-between border-b px-4 py-3"><div className="flex items-center gap-2"><Ticket className="size-4" /><h1 className="font-display font-semibold">Mes paris</h1></div>
        <div className="flex rounded-md border p-0.5 text-xs">{(["open", "done"] as const).map((k) => <button key={k} onClick={() => setTab(k)} className={cn("rounded px-3 py-1", tab === k && "bg-foreground text-background")}>{k === "open" ? "En cours" : "Réglés"}</button>)}</div></div>
      <div className="pt-3">{shown.length ? shown.map((b) => <BetCard key={b.id} b={b} />) : <div className="p-8 text-center text-sm text-muted-foreground">Aucun coupon ici. <Link to="/sports" className="text-primary">Parier maintenant</Link></div>}</div>
    </div>
  );
}
