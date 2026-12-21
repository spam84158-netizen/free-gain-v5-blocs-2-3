import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { useStore, type ServerCredit } from "@/lib/store";
import { db } from "@/lib/db";
import { sfx } from "@/lib/sfx";
import { fmtF } from "@/lib/format";
import { notify } from "@/lib/notify";

type Row = { id: string; status: string; amount?: number; method?: string; payout?: number; source?: string };
const seenKey = (uid: string) => `fg-seen-status:${uid}`;
const readSeen = (uid: string): Record<string, string> => { try { return JSON.parse(localStorage.getItem(seenKey(uid)) ?? "{}") as Record<string, string>; } catch { return {}; } };
const writeSeen = (uid: string, v: Record<string, string>) => { try { localStorage.setItem(seenKey(uid), JSON.stringify(v)); } catch { /* ignore */ } };

/**
 * Surveille le compte et prévient le joueur (alerte à l'écran + vraie notification du téléphone) :
 * dépôt validé / refusé, retrait approuvé / payé / refusé, coupon payé, batterie rechargée.
 * Les statuts déjà vus sont gardés dans le téléphone : un changement arrivé pendant que l'appli était fermée est annoncé à l'ouverture.
 */
export function BetSync() {
  const { session } = useAuth();
  const { bets, settle, ready } = useStore();
  const uid = session?.user.id;
  const betsRef = useRef(bets);
  betsRef.current = bets;

  // Crédits reçus du serveur (dépôt validé, bonus, remboursement, recharge batterie)
  useEffect(() => {
    const on = (e: Event) => {
      const list = ((e as CustomEvent).detail ?? []) as ServerCredit[];
      for (const c of list) {
        const title = c.kind === "battery" ? "Batterie rechargée" : c.kind === "welcome" ? "Bonus de bienvenue" : c.kind === "refund" ? "Retrait remboursé" : "Dépôt validé";
        const body = c.kind === "battery" ? "Votre batterie est à 100 % avec vos tours offerts." : `${fmtF(c.amount)} ajoutés à votre solde.`;
        sfx(c.kind === "battery" || c.kind === "welcome" ? "bonus" : "cash");
        toast.success(title, { description: body });
        void notify(`Christmas Free Gain — ${title}`, body, { tag: `credit-${c.id}`, url: c.kind === "battery" ? "/wallet" : "/wallet" });
      }
    };
    window.addEventListener("fg:credits", on);
    return () => window.removeEventListener("fg:credits", on);
  }, []);

  useEffect(() => {
    if (!uid || !ready) return;
    let stop = false;
    const run = async () => {
      const seen = readSeen(uid);
      const first = Object.keys(seen).length === 0;
      const next = { ...seen };

      // 1. Coupons réglés par le serveur ou l'administrateur
      if (betsRef.current.some((b) => b.status === "open")) await fetch("/api/settle", { method: "POST" }).catch(() => {});
      const { data: coupons } = await db.from("bets").select("id,status,payout").eq("user_id", uid).eq("credited", false).neq("status", "open");
      for (const r of (coupons ?? []) as { id: string; status: "won" | "refunded" | "refused" | "lost"; payout: number }[]) {
        if (stop) return;
        const { error } = await db.rpc("mark_bet_credited", { _id: r.id });
        if (error) continue;
        const local = betsRef.current.find((b) => b.id === r.id);
        // Un coupon « perdu » que l'admin paie ou rembourse ensuite doit bien être crédité.
        if (local && ["won", "refunded", "cashout"].includes(local.status) && r.status !== "refused") continue;
        settle(r.id, r.status, r.payout);
        if (r.status === "lost" || r.status === "refused") {
          sfx(r.status === "lost" ? "lose" : "notify");
          toast.error(r.status === "lost" ? "Coupon perdu" : "Coupon refusé", { description: `Coupon ${r.id}` });
          continue;
        }
        sfx(r.status === "won" ? "win" : "notify");
        const title = r.status === "won" ? "Coupon payé !" : "Mise remboursée";
        toast.success(title, { description: `Coupon ${r.id} réglé : +${fmtF(r.payout)}` });
        void notify(`Christmas Free Gain — ${title}`, `Coupon ${r.id} : +${fmtF(r.payout)}`, { tag: `bet-${r.id}`, url: "/bets" });
      }

      // 2. Dépôts : seul le refus est annoncé ici (la validation arrive avec le crédit, ci-dessus)
      const { data: deps } = await db.from("deposits").select("id,status,amount,method").eq("user_id", uid).order("created_at", { ascending: false }).limit(20);
      for (const d of (deps ?? []) as Row[]) {
        const k = `d:${d.id}`;
        if (!first && seen[k] && seen[k] !== d.status && d.status === "rejected") {
          toast.error("Dépôt refusé", { description: `Votre dépôt de ${fmtF(d.amount ?? 0)} n'a pas pu être validé.` });
          void notify("Christmas Free Gain — Dépôt refusé", `Votre dépôt de ${fmtF(d.amount ?? 0)} n'a pas pu être validé.`, { tag: k, url: "/wallet" });
        }
        next[k] = d.status;
      }

      // 3. Retraits (compte et investissement)
      const { data: wds } = await db.from("withdrawals").select("id,status,amount,method,source").eq("user_id", uid).order("created_at", { ascending: false }).limit(20);
      for (const w of (wds ?? []) as Row[]) {
        const k = `w:${w.id}`;
        const was = seen[k];
        if (!first && was && was !== w.status) {
          const what = w.source === "investment" ? "retrait d'investissement" : "retrait";
          if (w.status === "paid") { sfx("cashout"); toast.success("Retrait payé !", { description: `${fmtF(w.amount ?? 0)} envoyés sur votre compte.` }); void notify("Christmas Free Gain — Retrait payé !", `Votre ${what} de ${fmtF(w.amount ?? 0)} a été envoyé.`, { tag: k, url: "/wallet" }); }
          else if (w.status === "approved") { toast.success("Retrait approuvé", { description: "Le paiement va être envoyé." }); void notify("Christmas Free Gain — Retrait approuvé", `Votre ${what} de ${fmtF(w.amount ?? 0)} est approuvé.`, { tag: k, url: "/wallet" }); }
          else if (w.status === "rejected") { toast.error("Retrait refusé", { description: "Le montant est remboursé." }); void notify("Christmas Free Gain — Retrait refusé", `Votre ${what} de ${fmtF(w.amount ?? 0)} est refusé et remboursé.`, { tag: k, url: "/wallet" }); }
        }
        next[k] = w.status;
      }
      writeSeen(uid, next);
    };
    void run();
    const t = setInterval(run, 25_000);
    const onVis = () => { if (document.visibilityState === "visible") void run(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { stop = true; clearInterval(t); document.removeEventListener("visibilitychange", onVis); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, ready]);

  return null;
}
