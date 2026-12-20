import { createFileRoute, Link } from "@tanstack/react-router";
import { Component, useState, type ErrorInfo, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowDownLeft, ArrowUpRight, IdCard, Users, Check, X, Ban, RotateCcw, Plus, Minus, Gift, Crown, LayoutDashboard, Gamepad2, History, TrendingUp, MessageSquare, Bell, Activity, Settings2, ScrollText, ShieldCheck, Eye, EyeOff, Trash2, Search, ChevronDown, Tag, Ticket, Phone, Headset, Tv, Camera } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { db } from "@/lib/db";
import { useAuth } from "@/lib/auth";
import { fmtF } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ADMIN_EMAIL, isAdminEmail, investAvailable, DEFAULT_FEES, type FeesConfig } from "@/lib/rules";
import { games } from "@/lib/games";
import { capOdd, MAX_ODD, MIN_ODD } from "@/lib/sports";
import { useMatches } from "@/lib/use-matches";
import { DEFAULT_SETTINGS, NETWORKS, settingsQuery, type NetworkId, type Settings } from "@/lib/settings";
import { PayLogo } from "@/components/fg/PayLogo";
import { OddsEngineAdmin } from "@/components/fg/OddsEngineAdmin";
import { IntegrationsAdmin } from "@/components/fg/IntegrationsAdmin";
import { AgentsAdmin } from "@/components/fg/AgentsAdmin";
import { TvAdmin } from "@/components/fg/TvAdmin";
import { BroadcastAdmin } from "@/components/fg/BroadcastAdmin";
import { AccountCaptureHost, openAccountCapture } from "@/components/fg/AccountCapture";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [{ title: "Administration — Christmas Free Gain" }, { name: "robots", content: "noindex" }] }),
  component: Admin,
});

const tabs = [
  ["dash", "Dashboard", LayoutDashboard], ["ann", "Annonces", Bell], ["users", "Utilisateurs", Users], ["games", "Jeux", Gamepad2], ["rounds", "Résultats", History],
  ["credit", "Créditer", Plus], ["bets", "Paris", Ticket], ["odds", "Cotes", Tag], ["dep", "Dépôts", ArrowDownLeft], ["wd", "Retraits", ArrowUpRight], ["inv", "Investissements", TrendingUp], ["com", "Commentaires", MessageSquare],
  ["ref", "Parrainage", Gift], ["promo", "Codes promo", Tag], ["notif", "Notifications", Bell], ["set", "Paramètres", Settings2], ["log", "Journal", ScrollText], ["team", "Équipe", Headset], ["tv", "TV", Tv], ["sec", "Sécurité", ShieldCheck], ["diag", "Diagnostic", Activity],
] as const;
type Tab = (typeof tabs)[number][0];
type P = { id: string; display_name: string | null; email: string | null; status: string; created_at: string };

function useProfiles() {
  return useQuery({ queryKey: ["admin", "profiles"], queryFn: async () => {
    const { data, error } = await db.from("profiles").select("id, display_name, email, status, created_at").order("created_at", { ascending: false });
    if (error) throw error;
    const list = (data ?? []) as P[];
    // Les comptes dont l'e-mail manque dans « profiles » sont complétés depuis le service d'authentification (script SQL 017).
    if (list.some((x) => !x.email)) {
      const r = await db.rpc("admin_user_emails");
      if (!r.error && Array.isArray(r.data)) {
        const m = new Map((r.data as { id: string; email: string | null }[]).map((x) => [x.id, x.email]));
        for (const x of list) if (!x.email) x.email = m.get(x.id) ?? null;
      }
    }
    return list;
  } });
}
// La clé contient les colonnes et la limite: sans cela, le Dashboard (colonnes partielles) et l'onglet détaillé
// partageaient le même cache et l'onglet plantait sur des champs manquants.
const useTable = <T,>(table: string, cols = "*", limit = 200) => useQuery({ queryKey: ["admin", table, cols, limit], queryFn: async () => {
  const { data, error } = await db.from(table).select(cols).order("created_at", { ascending: false }).limit(limit);
  if (error) throw error; return (data ?? []) as T[];
} });
const dt = (s: string) => new Date(s).toLocaleString("fr-FR");

/** Un onglet qui plante affiche un message dans l'onglet au lieu de la page d'erreur complète. */
class TabBoundary extends Component<{ children: ReactNode; name: string }, { error: Error | null }> {
  override state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  override componentDidCatch(error: Error, info: ErrorInfo) { console.error("[admin]", this.props.name, error, info.componentStack); }
  override render() {
    if (!this.state.error) return this.props.children;
    return <div className="rounded-xl border border-loss/40 bg-loss/10 p-4 text-sm"><div className="font-semibold text-loss">Cet onglet n'a pas pu s'afficher.</div><p className="mt-1 text-xs text-muted-foreground">{this.state.error.message}</p><button onClick={() => this.setState({ error: null })} className="ink-btn min-h-12 mt-3 h-9 border px-3 text-xs">Réessayer</button></div>;
  }
}

function Admin() {
  const { isAdmin, ready, profile, session } = useAuth();
  const [tab, setTab] = useState<Tab>("dash");
  if (!ready || !profile) return <div className="p-8 text-center text-sm text-muted-foreground">Chargement…</div>;
  // The server (public.is_admin) is the real gate; this only hides the screen.
  if (!isAdmin || !isAdminEmail(session?.user.email)) return <div className="p-8 text-center text-sm">Accès réservé à l'administrateur. <Link to="/" className="text-primary underline">Accueil</Link></div>;
  return (
    <div className="fg-content-page fg-stagger pb-10">
      <div className="ink-card crossmarks mx-3 mb-6 mt-3 flex items-center gap-4 !bg-ink p-5 text-cream sm:p-6" style={{ boxShadow: "0 6px 0 var(--fg-yellow)" }}>
        <span className="flex size-14 shrink-0 items-center justify-center rounded-full border-2 border-edge bg-fg-yellow text-ink"><Crown className="size-5" /></span>
        <div className="min-w-0"><div className="eyebrow opacity-70">Administration privée</div><h1 className="mt-1 !text-3xl font-extrabold tracking-tight">Le poste de contrôle.</h1><div className="mt-2 truncate text-xs opacity-70">{session?.user.email}</div></div>
      </div>
      <AccountCaptureHost adminId={session?.user.id} />
      <div className="fg-admin-layout">
      <nav aria-label="Sections administrateur" className="fg-admin-nav !gap-3 !border-0 !bg-transparent !p-0 !pb-2 !shadow-none">
        {tabs.map(([k, l, I]) => <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)} className={cn("ink-card press flex shrink-0 flex-col items-center gap-2 !rounded-full px-4 py-3 text-xs font-bold", tab === k ? "!bg-fg-yellow text-ink" : "text-muted-foreground hover:text-foreground")}><I className="size-4" />{l}</button>)}
      </nav>
      <div className="fg-admin-content space-y-4"><div className="flex items-center justify-between gap-3 border-b-2 border-edge pb-4"><h2 className="font-display text-2xl font-extrabold tracking-tight">{tabs.find(([k]) => k === tab)?.[1]}</h2><span className="ink-chip bg-cream px-3 py-1 text-[10px] font-bold uppercase tracking-widest">Gestion</span></div><TabBoundary key={tab} name={tab}>
        {tab === "dash" && <Dashboard go={setTab} />}
        {tab === "ann" && <BroadcastAdmin />}
        {tab === "users" && <UsersList />}
        {tab === "games" && <GamesSettings />}
        {tab === "rounds" && <Rounds />}
        {tab === "credit" && <CreditAdmin />}
        {tab === "bets" && <BetsAdmin />}
        {tab === "odds" && <OddsAdmin />}
        {tab === "tv" && <TvAdmin />}
        {tab === "dep" && <Deposits />}
        {tab === "wd" && <Withdrawals />}
        {tab === "inv" && <Investments />}
        {tab === "com" && <CommentsAdmin />}
        {tab === "notif" && <Notifications />}
        {tab === "set" && <SettingsAdmin />}
        {tab === "ref" && <ReferralAdmin />}
        {tab === "promo" && <PromoAdmin />}
        {tab === "log" && <ActivityLog />}
        {tab === "sec" && <><SecurityInfo /><KycList /></>}
        {tab === "team" && <AgentsAdmin />}
        {tab === "diag" && <IntegrationsAdmin />}
      </TabBoundary></div>
      </div>
    </div>
  );
}

/** Message lisible d'une erreur (Error, erreur Supabase ou texte). */
const errMsg = (e: unknown): string => {
  if (typeof e === "string") return e;
  if (e && typeof e === "object") { const o = e as { message?: unknown; details?: unknown; hint?: unknown }; return [o.message, o.details, o.hint].filter((x) => typeof x === "string" && x).join(" · "); }
  return "";
};
// Une demande ne part qu'une fois : un second toucher pendant (ou juste après) le premier est ignoré. Jamais d'acceptation en double.
const reviewInFlight = new Set<string>();
const SKIPPED = "__skipped__";
function useReview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { t: "deposit" | "withdrawal" | "kyc"; id: string; ok: boolean }) => {
      const k = `${v.t}:${v.id}`;
      if (reviewInFlight.has(k)) return SKIPPED;
      reviewInFlight.add(k);
      const { data, error } = await supabase.rpc("admin_review", { _table: v.t, _id: v.id, _approve: v.ok });
      if (error) { reviewInFlight.delete(k); throw error; }
      setTimeout(() => reviewInFlight.delete(k), 5000);
      return data;
    },
    onSuccess: (d, v) => {
      if (d === SKIPPED) return;
      toast.success(v.ok ? "Accepté" : "Refusé");
      void qc.invalidateQueries({ queryKey: ["admin"] });
      // Dépôt accepté : l'application crée la capture du compte du joueur et l'administrateur la reçoit à l'écran.
      if (v.t === "deposit" && v.ok) openAccountCapture(v.id, "fresh");
    },
    onError: (e: unknown) => {
      const msg = errMsg(e);
      const lower = msg.toLowerCase();
      // La liste affichée est peut-être périmée : on la recharge dans tous les cas.
      void qc.invalidateQueries({ queryKey: ["admin"] });
      if (lower.includes("already reviewed") || lower.includes("déjà traité") || lower.includes("deja traite")) {
        toast.error("Action impossible : cette demande a déjà été traitée.");
      } else if (lower.includes("forbidden") || lower.includes("not authorized") || lower.includes("permission")) {
        toast.error("Action refusée : droits administrateur insuffisants.");
      } else if (lower.includes("approved identity required")) {
        toast.error("Action impossible : pièce d’identité validée requise pour ce retrait.");
      } else {
        toast.error(`Action impossible : ${msg || "erreur inconnue."}`);
      }
      console.error("[admin_review]", e);
    },
  });
}
const profileOf = (ps: P[] | undefined, id: string) => ps?.find((x) => x.id === id);
const nameOf = (ps: P[] | undefined, id: string) => { const p = profileOf(ps, id); return p?.display_name ?? p?.email ?? id.slice(0, 8); };
const emailOf = (ps: P[] | undefined, id: string) => profileOf(ps, id)?.email ?? null;
const LABELS: Record<string, string> = { pending: "En attente", reviewing: "En vérification", approved: "Accepté", paid: "Payé", rejected: "Refusé", visible: "Publié", hidden: "Masqué", active: "Actif", open: "En cours", won: "Payés", lost: "Perdus", cashout: "Cash-out", refunded: "Remboursés", refused: "Refusés" };
const Badge = ({ s }: { s: string }) => <span className={cn("ink-chip shrink-0 px-2.5 py-1 text-[10px] font-bold", s === "pending" ? "bg-fg-yellow text-ink" : s === "reviewing" ? "bg-fg-blue/15 text-sky" : s === "rejected" || s === "hidden" ? "bg-loss/15 text-loss" : "bg-gain/15 text-gain")}>{LABELS[s] ?? s}</span>;
const Empty = ({ t = "Aucune donnée pour l'instant." }: { t?: string }) => <div className="fg-empty ink-card !m-0 p-8 text-center text-sm text-muted-foreground">{t}</div>;
const Card = ({ children, className }: { children: ReactNode; className?: string }) => <div className={cn("ink-card min-w-0 p-4 sm:p-5 [&>div+div]:border-t [&>div+div]:border-edge/15 [&>div+div]:pt-3", className)}>{children}</div>;
const Btn = ({ onClick, children, primary, danger, disabled }: { onClick: () => void; children: ReactNode; primary?: boolean; danger?: boolean; disabled?: boolean }) =>
  <button onClick={onClick} disabled={disabled} className={cn("ink-btn min-h-12 gap-2 px-4 text-xs font-bold disabled:opacity-40", primary ? "bg-fg-yellow text-ink" : danger ? "bg-card text-loss" : "bg-cream text-ink")}>{children}</button>;

function Dashboard({ go }: { go: (t: Tab) => void }) {
  const ps = useProfiles();
  const dep = useTable<{ amount: number; status: string }>("deposits", "amount, status, created_at");
  const wd = useTable<{ amount: number; status: string }>("withdrawals", "amount, status, created_at");
  const inv = useTable<{ amount: number }>("investments", "amount, created_at");
  const rounds = useTable<{ payout: number; stakes: number[] }>("game_rounds", "payout, stakes, created_at", 1000);
  const notif = useTable<{ read: boolean }>("admin_notifications", "read, created_at");
  const sum = (a: { amount: number }[] | undefined, f: (x: { amount: number; status?: string }) => boolean = () => true) => (a ?? []).filter(f).reduce((x, y) => x + y.amount, 0);
  const staked = (rounds.data ?? []).reduce((x, r) => x + (r.stakes ?? []).reduce((a, b) => a + (Number(b) || 0), 0), 0);
  const paid = (rounds.data ?? []).reduce((x, r) => x + (Number(r.payout) || 0), 0);
  const tiles: [string, string, Tab][] = [
    ["Utilisateurs", String(ps.data?.length ?? 0), "users"],
    ["Dépôts en attente", String(dep.data?.filter((d) => d.status === "pending").length ?? 0), "dep"],
    ["Dépôts acceptés", fmtF(sum(dep.data, (d) => d.status === "approved")), "dep"],
    ["Retraits à traiter", String(wd.data?.filter((d) => d.status === "pending" || d.status === "reviewing" || d.status === "approved").length ?? 0), "wd"],
    ["Investi au total", fmtF(sum(inv.data)), "inv"],
    ["Parties jouées", String(rounds.data?.length ?? 0), "rounds"],
    ["Mises / gains joueurs", `${fmtF(staked)} / ${fmtF(paid)}`, "rounds"],
    ["Notifications non lues", String(notif.data?.filter((n) => !n.read).length ?? 0), "notif"],
  ];
  return <div className="grid grid-cols-2 gap-4">{tiles.map(([l, v, t]) => (
    <button key={l} onClick={() => go(t)} className="ink-card press flex min-h-36 min-w-0 flex-col justify-between gap-5 p-4 text-left sm:p-5"><div className="eyebrow">{l}</div><div className="num break-words text-[clamp(20px,3vw,38px)] font-extrabold leading-tight tracking-tight">{v}</div></button>
  ))}</div>;
}

function ProofImg({ path }: { path: string }) {
  const q = useQuery({ queryKey: ["admin", "proof", path], queryFn: async () => (await supabase.storage.from("proofs").createSignedUrl(path, 600)).data?.signedUrl ?? null, staleTime: 500_000 });
  return <a href={q.data ?? undefined} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-lg border"><div className="aspect-[3/4] max-h-56 bg-elevated">{q.data && <img src={q.data} alt="Capture du paiement" className="size-full object-contain" />}</div></a>;
}

type Dep = { id: string; user_id: string; amount: number; fee: number; net: number; recipient_number: string | null; method: string; account: string | null; status: string; created_at: string; reviewed_at: string | null; proof_path: string | null; reference: string | null; review_level: string; purpose?: string | null; duration_days?: number | null };
function Deposits() {
  const ps = useProfiles(); const review = useReview();
  const q = useTable<Dep>("deposits");
  const [f, setF] = useState("pending");
  const [open, setOpen] = useState<string | null>(null);
  if (!q.data?.length) return <Empty />;
  const list = q.data.filter((r) => f === "all" || r.status === f);
  return <>
    <Filter value={f} set={setF} opts={["pending", "approved", "rejected", "all"]} />
    {list.map((r) => (
      <Card key={r.id}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2"><div className="min-w-0"><div className="truncate text-sm font-semibold">{nameOf(ps.data, r.user_id)}</div><div className="truncate text-xs font-semibold">Email : <span className="select-all font-bold">{emailOf(ps.data, r.user_id) ?? "non renseigné"}</span></div><div className="mt-0.5 flex items-center gap-1 text-xs"><Phone className="size-3 text-primary" />Numéro du joueur: <b className="num select-all">{r.account ?? "—"}</b></div><div className="truncate text-[11px] text-muted-foreground">ID {r.user_id.slice(0, 8)} · {r.method}{r.account ? ` · ${r.account}` : ""} · {dt(r.created_at)}</div><div className="truncate text-[11px]">Réf. <span className="num">{r.reference ?? "—"}</span> · {r.review_level === "normal" ? "procédure normale" : r.review_level === "extra" ? "vérification supplémentaire" : "vérification renforcée"}</div><div className="num text-[11px]">Brut {fmtF(r.amount)} · frais {fmtF(r.fee)} · net crédité <b>{fmtF(r.net)}</b>{r.recipient_number ? ` · reçu sur ${r.recipient_number}` : ""}</div></div><Badge s={r.status} /></div>
        <div className="mt-2 grid grid-cols-1 items-center gap-3 sm:grid-cols-[minmax(0,1fr)_auto]"><span className="num truncate text-2xl font-extrabold">{fmtF(r.amount)}</span>
          <div className="flex flex-wrap gap-1.5">
            {r.proof_path && <Btn onClick={() => setOpen(open === r.id ? null : r.id)}><Eye className="size-3.5" />Capture</Btn>}
            {r.status === "approved" && <Btn onClick={() => openAccountCapture(r.id, "saved")}><Camera className="size-3.5" />Capture du compte</Btn>}
            {r.status === "pending" && <><Btn onClick={() => review.mutate({ t: "deposit", id: r.id, ok: false })}><X className="size-3.5" />Refuser</Btn><Btn primary onClick={() => review.mutate({ t: "deposit", id: r.id, ok: true })}><Check className="size-3.5" />Accepter</Btn></>}
          </div>
        </div>
        {open === r.id && r.proof_path && <div className="mt-2"><ProofImg path={r.proof_path} /></div>}
        {r.reviewed_at && <div className="mt-1 text-[10px] text-muted-foreground">Traité le {dt(r.reviewed_at)}</div>}
      </Card>
    ))}
  </>;
}

function Filter({ value, set, opts }: { value: string; set: (v: string) => void; opts: string[] }) {
  return <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">{opts.map((o) => <button key={o} onClick={() => set(o)} className={cn("ink-btn shrink-0 px-4 text-xs", value === o ? "bg-fg-yellow text-ink" : "bg-card text-foreground")}>{o === "all" ? "Tous" : LABELS[o] ?? o}</button>)}</div>;
}

type Wd = { id: string; user_id: string; amount: number; fee: number; net: number; recipient_name: string | null; method: string; account: string | null; status: string; created_at: string; reviewed_at: string | null; source: string; extra_verification: boolean };
function Withdrawals() {
  const ps = useProfiles(); const review = useReview(); const qc = useQueryClient();
  const q = useTable<Wd>("withdrawals");
  const [f, setF] = useState("pending");
  const move = useMutation({
    mutationFn: async (v: { id: string; s: "reviewing" | "paid" }) => { const { error } = await db.rpc("admin_withdrawal_status", { _id: v.id, _status: v.s }); if (error) throw error; },
    onSuccess: (_, v) => { toast.success(v.s === "paid" ? "Retrait marqué comme payé" : "Statut mis à jour"); void qc.invalidateQueries({ queryKey: ["admin"] }); },
    onError: (e: unknown) => {
      const msg = errMsg(e);
      void qc.invalidateQueries({ queryKey: ["admin"] });
      toast.error("Paiement impossible", { description: /forbidden/i.test(msg) ? "Droits administrateur insuffisants." : /transition|already|déjà/i.test(msg) ? "Cette demande a déjà changé de statut. La liste vient d'être actualisée." : msg || "Erreur inconnue. Exécutez le script SQL 017 dans Supabase." });
      console.error("[admin_withdrawal_status]", e);
    },
  });
  if (!q.data?.length) return <Empty />;
  const list = q.data.filter((r) => f === "all" || r.status === f);
  return <>
    <Filter value={f} set={setF} opts={["pending", "reviewing", "approved", "paid", "rejected", "all"]} />
    {list.map((r) => {
      const prev = q.data!.filter((x) => x.user_id === r.user_id && x.id !== r.id);
      return (
        <Card key={r.id}>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2"><div className="min-w-0"><div className="truncate text-sm font-semibold">{nameOf(ps.data, r.user_id)}</div><div className="truncate text-xs font-semibold">Email : <span className="select-all font-bold">{emailOf(ps.data, r.user_id) ?? "non renseigné"}</span></div><div className="truncate text-[11px] text-muted-foreground">{r.source === "investment" ? "Portefeuille investissement" : "Portefeuille de jeu"} · {r.method}{r.account ? ` · ${r.account}` : ""} · {dt(r.created_at)}</div><div className="mt-0.5 flex items-center gap-1 text-xs"><Phone className="size-3 text-primary" />Envoyer à: <b className="num select-all">{r.account ?? "—"}</b>{r.recipient_name ? ` (${r.recipient_name})` : ""} · {r.method}</div><div className="num text-[11px]">Demandé {fmtF(r.amount)} · frais {fmtF(r.fee)} · net à payer <b>{fmtF(r.net || r.amount)}</b></div>
            <div className="text-[11px]">{r.extra_verification ? <span className="text-amber">Pièce d’identité validée requise avant acceptation</span> : "Procédure normale, sans pièce d’identité"} · {prev.length} autre(s) demande(s)</div></div><Badge s={r.status} /></div>
          <div className="mt-2 grid grid-cols-1 items-center gap-3 sm:grid-cols-[minmax(0,1fr)_auto]"><span className="num truncate text-2xl font-extrabold">{fmtF(r.amount)}</span>
            <div className="flex flex-wrap justify-end gap-1.5">
              {r.status === "pending" && <Btn onClick={() => move.mutate({ id: r.id, s: "reviewing" })}><Search className="size-3.5" />Examiner</Btn>}
              {(r.status === "pending" || r.status === "reviewing") && <><Btn onClick={() => review.mutate({ t: "withdrawal", id: r.id, ok: false })}><X className="size-3.5" />Refuser</Btn><Btn primary onClick={() => review.mutate({ t: "withdrawal", id: r.id, ok: true })}><Check className="size-3.5" />Accepter</Btn></>}
              {r.status === "approved" && <Btn primary disabled={move.isPending} onClick={() => move.mutate({ id: r.id, s: "paid" })}><Check className="size-3.5" />Marquer payé</Btn>}
            </div>
          </div>
        </Card>
      );
    })}
  </>;
}

type Inv = { id: string; user_id: string; amount: number; duration_days: number; rate_ppm: number; started_at: string; withdrawn: number; created_at: string };
function Investments() {
  const ps = useProfiles();
  const q = useTable<Inv>("investments");
  if (!q.data?.length) return <Empty />;
  return <>{q.data.map((i) => {
    const d = (Date.now() - new Date(i.started_at).getTime()) / 86_400_000;
    return (
      <Card key={i.id}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"><div className="min-w-0 truncate text-sm font-semibold">{nameOf(ps.data, i.user_id)}</div><span className="text-[11px] text-muted-foreground">{i.duration_days} j · {(i.rate_ppm / 10000).toFixed(2)} %/j</span></div>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-gain" style={{ width: `${Math.min(100, (d / i.duration_days) * 100)}%` }} /></div>
        <div className="mt-2 grid grid-cols-3 gap-2 text-[11px]"><div className="min-w-0"><div className="text-muted-foreground">Montant</div><div className="num truncate">{fmtF(i.amount)}</div></div><div className="min-w-0"><div className="text-muted-foreground">Retiré</div><div className="num truncate">{fmtF(i.withdrawn)}</div></div><div className="min-w-0"><div className="text-muted-foreground">Disponible</div><div className="num truncate">{fmtF(investAvailable(i.amount, i.rate_ppm, d, i.duration_days, i.withdrawn))}</div></div></div>
        <div className="mt-1 text-[10px] text-muted-foreground">Ouvert le {dt(i.created_at)}</div>
      </Card>
    );
  })}</>;
}

type Round = { id: string; user_id: string; game: string; started_at: string; ended_at: string; stakes: number[]; odds: number | null; multiplier: number | null; result: string; payout: number; events: { t: number; e: string; v?: number }[] };
function Rounds() {
  const ps = useProfiles();
  const q = useTable<Round>("game_rounds", "*", 300);
  const [open, setOpen] = useState<string | null>(null);
  const [g, setG] = useState("all");
  if (!q.data?.length) return <Empty t="Aucune partie enregistrée. Les parties des joueurs connectés apparaissent ici." />;
  const names = Array.from(new Set(q.data.map((r) => r.game).filter(Boolean)));
  return <>
    <Filter value={g} set={setG} opts={["all", ...names]} />
    {q.data.filter((r) => g === "all" || r.game === g).map((r) => {
      const stakes = r.stakes ?? [];
      const st = stakes.reduce((a, b) => a + (Number(b) || 0), 0);
      const events = r.events ?? [];
      return (
        <Card key={r.id}>
          <button onClick={() => setOpen(open === r.id ? null : r.id)} className="w-full text-left">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"><div className="min-w-0 truncate text-sm font-semibold">{r.game} · {nameOf(ps.data, r.user_id)}</div><span className={cn("text-xs font-semibold", r.result === "win" ? "text-gain" : "text-loss")}>{r.result === "win" ? `+${fmtF(r.payout - st)}` : `−${fmtF(st)}`}</span></div>
            <div className="num text-[11px] text-muted-foreground">{dt(r.started_at)} → {new Date(r.ended_at).toLocaleTimeString("fr-FR")} · mises {stakes.map((x) => fmtF(Number(x) || 0)).join(" + ")} · {r.multiplier ? `x${Number(r.multiplier).toFixed(2)}` : ""}{r.odds ? ` · cote ${r.odds}` : ""} · gain {fmtF(r.payout)}</div>
          </button>
          {open === r.id && <ol className="mt-2 space-y-0.5 border-l pl-3 text-[11px]">{events.map((e, i) => <li key={i} className="num"><span className="text-muted-foreground">+{(e.t / 1000).toFixed(1)} s</span> {e.e}{e.v !== undefined ? ` · ${e.v}` : ""}</li>)}</ol>}
        </Card>
      );
    })}
  </>;
}

type Com = { id: string; author: string; rating: number; body: string; status: string; is_demo: boolean; created_at: string };
function CommentsAdmin() {
  const qc = useQueryClient();
  const q = useTable<Com>("comments");
  const mod = useMutation({
    mutationFn: async (v: { id: string; a: "visible" | "hidden" | "delete" }) => { const { error } = await db.rpc("admin_moderate_comment", { _id: v.id, _action: v.a }); if (error) throw error; },
    onSuccess: () => { toast.success("Commentaire mis à jour"); void qc.invalidateQueries({ queryKey: ["admin", "comments"] }); void qc.invalidateQueries({ queryKey: ["comments"] }); }, onError: () => toast.error("Action impossible"),
  });
  return <>
    <SettingToggles k="comments" fields={[["enabled", "Section commentaires activée"], ["show_fiction_labels", "Afficher les mots « fictif » / « démo » (seuls les mots changent : les commentaires et joueurs fictifs restent TOUJOURS affichés)"]]} />
    {!q.data?.length ? <Empty t="Aucun avis de joueur." /> : q.data.map((c) => (
      <Card key={c.id}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"><div className="min-w-0 truncate text-sm font-semibold">{c.author} · {"★".repeat(c.rating)}</div><Badge s={c.status} /></div>
        <p className="mt-1 text-xs">{c.body}</p>
        <div className="mt-2 flex flex-wrap gap-1.5"><Btn onClick={() => mod.mutate({ id: c.id, a: "visible" })}><Eye className="size-3.5" />Publier</Btn><Btn onClick={() => mod.mutate({ id: c.id, a: "hidden" })}><EyeOff className="size-3.5" />Masquer</Btn><Btn danger onClick={() => mod.mutate({ id: c.id, a: "delete" })}><Trash2 className="size-3.5" />Supprimer</Btn></div>
      </Card>
    ))}
  </>;
}

type Notif = { id: string; kind: string; ref_id: string | null; user_id: string | null; amount: number | null; message: string; read: boolean; created_at: string };
function Notifications() {
  const ps = useProfiles();
  const qc = useQueryClient();
  const q = useTable<Notif>("admin_notifications", "id, kind, ref_id, user_id, amount, message, read, created_at", 100);
  const [tab, setTab] = useState<"all" | "dep" | "wd">("all");
  const [openId, setOpenId] = useState<string | null>(null);

  const markRead = async (id: string) => {
    await db.from("admin_notifications").update({ read: true }).eq("id", id);
    void qc.invalidateQueries({ queryKey: ["admin", "admin_notifications"] });
  };

  if (!q.data?.length) return <Empty t="Aucune notification." />;

  const list = q.data.filter((n) =>
    tab === "all" ? true : tab === "dep" ? n.kind === "deposit" : n.kind === "withdrawal"
  );
  const unread = q.data.filter((n) => !n.read).length;

  return <>
    <div className="flex items-center justify-between px-1">
      <span className="eyebrow">Notifications</span>
      {unread > 0 && <span className="ink-chip num bg-fg-yellow px-3 py-1 text-[10px] font-bold text-ink">{unread} non lues</span>}
    </div>
    <div className="flex gap-2 overflow-x-auto pb-2">
      {(["all", "dep", "wd"] as const).map((t) => (
        <button key={t} onClick={() => setTab(t)}
          className={cn("ink-btn shrink-0 px-4 text-xs", tab === t ? "bg-fg-yellow text-ink" : "bg-card text-foreground")}>
          {{all: "Toutes", dep: "Dépôts", wd: "Retraits"}[t]}
        </button>
      ))}
    </div>
    {list.map((n) => (
      <Card key={n.id} className={cn(!n.read && "border-primary/40 bg-primary/5")}>
        <button className="w-full text-left" onClick={() => { setOpenId(openId === n.id ? null : n.id); if (!n.read) void markRead(n.id); }}>
          <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
            <Bell className={cn("size-4", !n.read ? "text-primary" : "text-muted-foreground")} />
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">{n.message}</div>
              <div className="truncate text-[11px] text-muted-foreground">
                {n.user_id ? `${nameOf(ps.data, n.user_id)}${emailOf(ps.data, n.user_id) ? ` · ${emailOf(ps.data, n.user_id)}` : ""}` : ""} · {dt(n.created_at)}
              </div>
            </div>
            <span className="num text-sm font-semibold text-gain">{n.amount ? fmtF(n.amount) : ""}</span>
          </div>
        </button>
        {openId === n.id && n.ref_id && n.kind === "deposit" && (
          <div className="mt-3 border-t pt-3">
            <DepositDetail id={n.ref_id} ps={ps.data} />
          </div>
        )}
        {openId === n.id && n.ref_id && n.kind === "withdrawal" && (
          <div className="mt-3 border-t pt-3">
            <WithdrawalDetail id={n.ref_id} ps={ps.data} />
          </div>
        )}
      </Card>
    ))}
  </>;
}

function DepositDetail({ id, ps }: { id: string; ps: P[] | undefined }) {
  const review = useReview();
  const q = useQuery({ queryKey: ["admin", "dep-detail", id], queryFn: async () => {
    const { data, error } = await db.from("deposits").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    return data as Dep | null;
  }});
  if (q.isLoading) return <div className="text-xs text-muted-foreground">Chargement…</div>;
  if (q.error || !q.data) return <div className="text-xs text-loss">Détail introuvable (la demande peut être indisponible ou inaccessible).</div>;
  const r = q.data;
  const email = emailOf(ps, r.user_id);
  return (
    <div className="space-y-2">
      <div className="text-xs"><span className="text-muted-foreground">Joueur: </span><b>{nameOf(ps, r.user_id)}</b></div>
      <div className="text-xs"><span className="text-muted-foreground">Email: </span><b className="select-all">{email ?? "non renseigné"}</b></div>
      <div className="text-xs"><span className="text-muted-foreground">Montant: </span><b className="num">{fmtF(r.amount)}</b> → crédité <b className="num">{fmtF(r.net)}</b></div>
      <div className="text-xs"><span className="text-muted-foreground">Réseau: </span>{r.method}{r.account ? ` · ${r.account}` : ""}</div>
      <div className="text-xs"><span className="text-muted-foreground">Réf: </span><span className="num">{r.reference ?? "—"}</span></div>
      {r.proof_path && <ProofImg path={r.proof_path} />}
      {r.status === "pending" && (
        <div className="flex gap-2 pt-1">
          <Btn onClick={() => review.mutate({ t: "deposit", id: r.id, ok: false })}><X className="size-3.5" />Refuser</Btn>
          <Btn primary onClick={() => review.mutate({ t: "deposit", id: r.id, ok: true })}><Check className="size-3.5" />Accepter</Btn>
        </div>
      )}
      {r.status !== "pending" && <div className="flex items-center gap-2"><Badge s={r.status} />{r.reviewed_at && <span className="text-[10px] text-muted-foreground">le {dt(r.reviewed_at)}</span>}</div>}
      {r.status === "approved" && <Btn onClick={() => openAccountCapture(r.id, "saved")}><Camera className="size-3.5" />Capture du compte</Btn>}
    </div>
  );
}

function WithdrawalDetail({ id, ps }: { id: string; ps: P[] | undefined }) {
  const review = useReview();
  const q = useQuery({ queryKey: ["admin", "wd-detail", id], queryFn: async () => {
    const { data } = await db.from("withdrawals").select("*").eq("id", id).maybeSingle();
    return data as Wd | null;
  }});
  if (!q.data) return <div className="text-xs text-muted-foreground">Chargement…</div>;
  const r = q.data;
  return (
    <div className="space-y-2">
      <div className="text-xs"><span className="text-muted-foreground">Joueur: </span><b>{nameOf(ps, r.user_id)}</b></div>
      <div className="text-xs"><span className="text-muted-foreground">Email: </span><b className="select-all">{emailOf(ps, r.user_id) ?? "non renseigné"}</b></div>
      <div className="text-xs"><span className="text-muted-foreground">Envoyer: </span><b className="num">{fmtF(r.net || r.amount)}</b> → <b>{r.account}</b>{r.recipient_name ? ` (${r.recipient_name})` : ""}</div>
      <div className="text-xs"><span className="text-muted-foreground">Réseau: </span>{r.method}</div>
      {(r.status === "pending" || r.status === "reviewing") && (
        <div className="flex gap-2 pt-1">
          <Btn onClick={() => review.mutate({ t: "withdrawal", id: r.id, ok: false })}><X className="size-3.5" />Refuser</Btn>
          <Btn primary onClick={() => review.mutate({ t: "withdrawal", id: r.id, ok: true })}><Check className="size-3.5" />Accepter</Btn>
        </div>
      )}
      {r.status !== "pending" && r.status !== "reviewing" && <Badge s={r.status} />}
    </div>
  );
}

function useSaveSetting() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { key: keyof Settings; value: unknown }) => { const { error } = await db.rpc("admin_set_setting", { _key: v.key, _value: v.value }); if (error) throw error; },
    onSuccess: () => { toast.success("Paramètre enregistré"); void qc.invalidateQueries({ queryKey: ["settings"] }); void qc.invalidateQueries({ queryKey: ["admin", "activity_log"] }); },
    onError: () => toast.error("Enregistrement impossible"),
  });
}
function SettingToggles<K extends keyof Settings>({ k, fields }: { k: K; fields: [keyof Settings[K] & string, string][] }) {
  const s = useQuery(settingsQuery).data ?? DEFAULT_SETTINGS;
  const save = useSaveSetting();
  const cur = s[k] as Record<string, unknown>;
  return <Card className="space-y-2">{fields.map(([f, l]) => (
    <label key={f} className="flex items-center justify-between gap-3 text-sm"><span className="min-w-0">{l}</span>
      <input type="checkbox" checked={!!cur[f]} onChange={(e) => save.mutate({ key: k, value: { ...cur, [f]: e.target.checked } })} className="size-5 shrink-0 accent-[var(--color-primary)]" /></label>
  ))}</Card>;
}

function GamesSettings() {
  const s = useQuery(settingsQuery).data ?? DEFAULT_SETTINGS;
  const save = useSaveSetting();
  const set = (slug: string, patch: object) => save.mutate({ key: "games", value: { ...s.games, [slug]: { ...s.games[slug], ...patch } } });
  return <>
    <p className="px-1 text-[11px] text-muted-foreground">Les résultats sont tirés au hasard selon les probabilités annoncées, indépendamment de l'historique des joueurs. Le solde bonus ne se joue que sur les jeux cochés « Bonus ».</p>
    {games.map((g) => {
      const c = s.games[g.slug] ?? {};
      return (
        <Card key={g.slug} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
          <img src={g.img} alt="" className="size-10 rounded-lg object-cover" />
          <div className="min-w-0"><div className="truncate text-sm font-semibold">{g.name}</div><div className="text-[11px] text-muted-foreground">RTP annoncé {g.rtp} %</div>
            {g.kind === "penalty" && <div className="mt-1 flex gap-1">{(["easy", "normal", "hard"] as const).map((d) => <button key={d} onClick={() => set(g.slug, { difficulty: d })} className={cn("press rounded-full border px-2 py-0.5 text-[10px]", (c.difficulty ?? "normal") === d && "bg-foreground text-background")}>{{ easy: "Facile", normal: "Normal", hard: "Difficile" }[d]}</button>)}</div>}
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <label className="flex items-center gap-1.5 text-[10px]">Actif<input type="checkbox" aria-label={`Activer ${g.name}`} checked={c.enabled !== false} onChange={(e) => set(g.slug, { enabled: e.target.checked })} className="size-4 accent-[var(--color-primary)]" /></label>
            <label className="flex items-center gap-1.5 text-[10px]">Bonus<input type="checkbox" aria-label={`Bonus valable sur ${g.name}`} checked={c.bonus === true} onChange={(e) => set(g.slug, { bonus: e.target.checked })} className="size-4 accent-[var(--color-primary)]" /></label>
          </div>
        </Card>
      );
    })}
  </>;
}

function SettingsAdmin() {
  const s = useQuery(settingsQuery).data ?? DEFAULT_SETTINGS;
  const save = useSaveSetting();
  const [tg, setTg] = useState<Settings["telegram"] | null>(null);
  const t = tg ?? s.telegram;
  return <>
    <div className="eyebrow px-1">Limites (F CFA)</div>
    <Card className="space-y-1.5 text-xs">{Object.entries(s.limits).map(([k, v]) => (
      <div key={k} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"><span className="truncate">{({ min_deposit: "Dépôt minimum", min_withdraw: "Retrait minimum", wager_multiplier: "Condition de mise (× dépôt)", extra_verification_above: "Vérification supplémentaire au-delà de", invest_max: "Plafond par investissement", invest_withdraw_min: "Seuil de retrait investissement" } as Record<string, string>)[k] ?? k}</span><span className="num font-semibold">{k === "wager_multiplier" ? `×${v}` : fmtF(v)}</span></div>
    ))}<p className="pt-1 text-[10px] text-muted-foreground">Ces règles sont appliquées par le serveur; les modifier demande une mise à jour de la base.</p></Card>
    <div className="eyebrow px-1">Frais de dépôt et de retrait</div>
    <FeesAdmin />
    <div className="eyebrow px-1">Comptes de réception (Wave · MTN · Orange Money)</div>
    <AccountsAdmin />
    <div className="eyebrow px-1">Telegram</div>
    <Card className="space-y-2">
      <SettingToggles k="telegram" fields={[["enabled", "Carte Telegram visible"]]} />
      {(["name", "url", "description"] as const).map((f) => <input key={f} value={t[f]} onChange={(e) => setTg({ ...t, [f]: e.target.value })} className="h-10 w-full ink-card !bg-card min-h-12 min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-edge px-3 text-sm outline-hidden focus:border-primary" />)}
      <Btn primary onClick={() => { if (!/^https:\/\/t\.me\//.test(t.url)) { toast.error("Lien t.me invalide"); return; } save.mutate({ key: "telegram", value: t }); }}>Enregistrer</Btn>
    </Card>
    <div className="eyebrow px-1">Notifications administrateur</div>
    <SettingToggles k="notifications" fields={[["deposits", "Dépôts"], ["withdrawals", "Retraits"], ["investments", "Investissements"]]} />
    <div className="eyebrow px-1">Animations</div>
    <SettingToggles k="animations" fields={[["win", "Animation de gain"], ["loss", "Animation de perte"]]} />
    <div className="eyebrow px-1">Commentaires</div>
    <SettingToggles k="comments" fields={[["enabled", "Section activée"], ["show_fiction_labels", "Afficher les mots « fictif » / « démo » (seuls les mots changent : les commentaires et joueurs fictifs restent TOUJOURS affichés)"]]} />
  </>;
}

function AccountsAdmin() {
  const s = useQuery(settingsQuery).data ?? DEFAULT_SETTINGS;
  const save = useSaveSetting();
  const [draft, setDraft] = useState<Settings["accounts"] | null>(null);
  const a = draft ?? s.accounts;
  const set = (id: NetworkId, patch: Partial<Settings["accounts"][NetworkId]>) => setDraft({ ...a, [id]: { ...a[id], ...patch } });
  return <Card className="space-y-3">
    {NETWORKS.map((n) => (
      <div key={n.id} className="space-y-1.5">
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2"><PayLogo id={n.id} size={28} /><span className="truncate text-sm font-semibold">{n.name}</span>
          <label className="flex items-center gap-1.5 text-[11px]">Disponible<input type="checkbox" checked={a[n.id]?.enabled !== false} onChange={(e) => set(n.id, { enabled: e.target.checked })} className="size-4 accent-[var(--color-primary)]" /></label></div>
        <div className="grid grid-cols-2 gap-1.5">
          <input aria-label={`Numéro ${n.name}`} value={a[n.id]?.number ?? ""} onChange={(e) => set(n.id, { number: e.target.value.replace(/[^\d +]/g, "").slice(0, 20) })} placeholder="Numéro" className="num h-9 min-w-0 ink-card !bg-card min-h-12 min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-edge px-2 text-xs outline-hidden" />
          <input aria-label={`Bénéficiaire ${n.name}`} value={a[n.id]?.name ?? ""} onChange={(e) => set(n.id, { name: e.target.value.slice(0, 60) })} placeholder="Nom du bénéficiaire" className="h-9 min-w-0 ink-card !bg-card min-h-12 min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-edge px-2 text-xs outline-hidden" />
        </div>
      </div>
    ))}
    <Btn primary onClick={() => { save.mutate({ key: "accounts", value: a }); setDraft(null); }}>Enregistrer les comptes</Btn>
  </Card>;
}

/** Crédit du portefeuille : recherche par e-mail → montant → confirmation explicite → historique. */
function CreditAdmin() {
  const ps = useProfiles(); const qc = useQueryClient();
  const log = useTable<Log>("activity_log", "*", 300);
  const [term, setTerm] = useState("");
  const [who, setWho] = useState<P | null>(null);
  const [amt, setAmt] = useState("");
  const [confirm, setConfirm] = useState(false);
  const t = term.trim().toLowerCase();
  const found = t.length >= 3 ? (ps.data ?? []).filter((p) => (p.email ?? "").toLowerCase().includes(t)).slice(0, 6) : [];
  const n = Number(amt);
  const valid = !!who && Number.isInteger(n) && n > 0 && n <= 5_000_000;
  const credit = useMutation({
    mutationFn: async () => { const { error } = await supabase.rpc("admin_credit", { _user: who!.id, _amount: n, _label: "Crédit administrateur" }); if (error) throw error; },
    onSuccess: () => { toast.success(`${fmtF(n)} crédités à ${who!.email}`); setAmt(""); setConfirm(false); setWho(null); setTerm(""); void qc.invalidateQueries({ queryKey: ["admin", "activity_log"] }); },
    onError: () => { setConfirm(false); toast.error("Crédit impossible (droits ou montant invalides)"); },
  });
  const hist = (log.data ?? []).filter((l) => l.action === "user.credit");
  return <>
    <Card className="space-y-2">
      <div className="eyebrow">1 · Retrouver le compte par e-mail</div>
      <input value={term} onChange={(e) => { setTerm(e.target.value); setWho(null); setConfirm(false); }} type="email" autoComplete="off" placeholder="adresse@email.com" aria-label="E-mail de l'utilisateur" className="h-11 w-full ink-card !bg-card min-h-12 min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-edge px-3 text-sm outline-hidden focus:border-primary" />
      {t.length >= 3 && !found.length && <p className="text-xs text-muted-foreground">Aucun compte trouvé.</p>}
      {!who && found.map((p) => (
        <button key={p.id} onClick={() => { setWho(p); setTerm(p.email ?? ""); }} className="press flex w-full items-center justify-between gap-2 rounded-lg border p-2 text-left">
          <span className="min-w-0"><span className="block truncate text-sm font-semibold">{p.display_name ?? "—"}</span><span className="block truncate text-[11px] text-muted-foreground">{p.email}</span></span>
          <span className="text-[10px] text-primary">Choisir</span>
        </button>
      ))}
      {who && <div className="rounded-lg border border-gain/30 bg-gain/5 p-2 text-xs">Compte sélectionné: <b>{who.display_name ?? "—"}</b> · {who.email}{who.status === "blocked" && <span className="ml-1 font-semibold text-loss">(banni)</span>}</div>}
    </Card>
    <Card className="space-y-2">
      <div className="eyebrow">2 · Montant à créditer (F CFA)</div>
      <input value={amt} onChange={(e) => { setAmt(e.target.value.replace(/\D/g, "").slice(0, 7)); setConfirm(false); }} inputMode="numeric" placeholder="ex. 5000" aria-label="Montant à créditer" disabled={!who} className="num h-11 w-full ink-card !bg-card min-h-12 min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-edge px-3 text-sm outline-hidden focus:border-primary disabled:opacity-50" />
      {!confirm
        ? <Btn primary onClick={() => { if (valid) setConfirm(true); }}>Vérifier avant de créditer</Btn>
        : <div className="space-y-2 rounded-lg border border-amber/40 bg-amber/10 p-3 text-sm">
            <p>Créditer <b className="num">{fmtF(n)}</b> au portefeuille de <b>{who?.email}</b> ?</p>
            <div className="grid grid-cols-2 gap-2"><Btn onClick={() => setConfirm(false)}>Annuler</Btn><button disabled={credit.isPending || !valid} onClick={() => credit.mutate()} className="ink-btn min-h-12 h-10 bg-fg-yellow text-sm font-bold text-ink disabled:opacity-50">Confirmer le crédit</button></div>
          </div>}
      <p className="text-[10px] text-muted-foreground">Le montant est ajouté une seule fois; le joueur le reçoit à sa prochaine ouverture de l'application. L'opération est enregistrée ci-dessous.</p>
    </Card>
    <div className="eyebrow px-1">Historique des crédits administrateur</div>
    {!hist.length ? <Empty t="Aucun crédit enregistré." /> : hist.map((l) => {
      const d = (l.details ?? {}) as { email?: string; amount?: number; admin_email?: string };
      return <Card key={l.id} className="text-xs"><div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"><span className="truncate font-semibold">{d.email ?? "—"}</span><span className="num font-semibold text-gain">{(d.amount ?? 0) >= 0 ? "+" : ""}{fmtF(d.amount ?? 0)}</span></div><div className="mt-0.5 flex justify-between gap-2 text-[10px] text-muted-foreground"><span className="truncate">par {d.admin_email ?? ADMIN_EMAIL}</span><span>{dt(l.created_at)}</span></div></Card>;
    })}
  </>;
}

/** Frais de dépôt / retrait : pourcentage ou montant fixe, modifiables sans toucher au code. */
function FeesAdmin() {
  const s = useQuery(settingsQuery).data ?? DEFAULT_SETTINGS;
  const save = useSaveSetting();
  const [draft, setDraft] = useState<FeesConfig | null>(null);
  const f = draft ?? s.fees ?? DEFAULT_FEES;
  const num = (v: string) => Math.max(0, Math.min(1_000_000, Number(v.replace(/\D/g, "")) || 0));
  // Plain render helper (not a component) so inputs keep focus while typing.
  const row = (title: string, k: "deposit" | "withdraw") => (
    <div key={k} className="space-y-1.5">
      <div className="text-sm font-semibold">{title}</div>
      <div className="grid grid-cols-2 gap-1.5">
        <select aria-label={`Type de frais ${title}`} value={f[k].mode} onChange={(e) => setDraft({ ...f, [k]: { ...f[k], mode: e.target.value as "percent" | "fixed" } })} className="h-9 ink-card !bg-card min-h-12 min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-edge px-2 text-xs">
          <option value="percent">Pourcentage (%)</option><option value="fixed">Montant fixe (F CFA)</option>
        </select>
        <input aria-label={`Valeur ${title}`} inputMode="numeric" value={f[k].value} onChange={(e) => setDraft({ ...f, [k]: { ...f[k], value: num(e.target.value) } })} className="num h-9 min-w-0 ink-card !bg-card min-h-12 min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-edge px-2 text-xs" />
      </div>
    </div>
  );
  return <Card className="space-y-3">
    {row("Frais de dépôt", "deposit")}
    {row("Frais de retrait", "withdraw")}
    <label className="flex items-center justify-between gap-2 text-xs">Frais de retrait à partir de (F CFA)
 <input inputMode="numeric" value={f.withdraw.from} onChange={(e) => setDraft({ ...f, withdraw: { ...f.withdraw, from: num(e.target.value) } })} className="num h-9 w-28 ink-card !bg-card min-h-12 min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-edge px-2 text-right" /></label>
    <Btn primary onClick={() => {
      const bad = (r: { mode: string; value: number }) => r.mode === "percent" && r.value > 50;
      if (bad(f.deposit) || bad(f.withdraw)) { toast.error("Un pourcentage ne peut pas dépasser 50 %"); return; }
      save.mutate({ key: "fees", value: f }); setDraft(null);
    }}>Enregistrer les frais</Btn>
    <p className="text-[10px] text-muted-foreground">Le serveur recalcule les frais à chaque demande (jamais la valeur affichée par le navigateur). Nécessite la migration 0007.</p>
  </Card>;
}

type Log = { id: number; actor: string | null; action: string; details: unknown; created_at: string };
function ActivityLog() {
  const q = useTable<Log>("activity_log", "*", 300);
  if (!q.data?.length) return <Empty t="Aucune action enregistrée." />;
  return <>{q.data.map((l) => (
    <Card key={l.id} className="text-xs"><div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"><span className="font-semibold">{l.action}</span><span className="text-muted-foreground">{dt(l.created_at)}</span></div><code className="mt-1 block truncate text-[10px] text-muted-foreground">{JSON.stringify(l.details)}</code></Card>
  ))}</>;
}

function SecurityInfo() {
  return <Card className="space-y-1 text-xs">
    <div className="font-semibold">Contrôles actifs</div>
    <ul className="list-disc space-y-0.5 pl-4 text-muted-foreground">
      <li>Trois administrateurs autorisés, vérifiés côté serveur (e-mail confirmé requis).</li>
      <li>Chaque dépôt ne peut être crédité qu'une seule fois.</li>
      <li>Après une tentative de plus de 3 000 F, tous les retraits sont bloqués jusqu’à validation de l’identité, même les petits montants.</li>
      <li>Journal d'activité sans modification ni suppression possible.</li>
      <li>Montants stockés en entiers FCFA.</li>
    </ul>
  </Card>;
}

function KycImg({ path, label }: { path: string; label: string }) {
  const q = useQuery({ queryKey: ["admin", "kycimg", path], queryFn: async () => (await supabase.storage.from("kyc").createSignedUrl(path, 600)).data?.signedUrl ?? null, staleTime: 500_000 });
  return <a href={q.data ?? undefined} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-lg border"><div className="aspect-[1.58] bg-elevated">{q.data && <img src={q.data} alt={label} className="size-full object-cover" />}</div><div className="py-1 text-center text-[10px] text-muted-foreground">{label}</div></a>;
}
function KycList() {
  const ps = useProfiles();
  const review = useReview();
  const q = useQuery({ queryKey: ["admin", "kyc"], queryFn: async () => {
    const { data, error } = await supabase.from("kyc_requests").select("id, user_id, front_path, back_path, status, created_at").order("created_at", { ascending: false }).limit(100);
    if (error) throw error; return data ?? [];
  } });
  if (!q.data?.length) return <Empty />;
  return <>{q.data.map((r) => (
    <div key={r.id} className="ink-card p-3">
      <div className="flex items-center justify-between"><div className="truncate text-sm font-semibold">{nameOf(ps.data, r.user_id)}</div><Badge s={r.status} /></div>
      <div className="mt-2 grid grid-cols-2 gap-2"><KycImg path={r.front_path} label="Recto" /><KycImg path={r.back_path} label="Verso" /></div>
      {r.status === "pending" && <div className="mt-2 grid grid-cols-2 gap-1.5">
        <button onClick={() => review.mutate({ t: "kyc", id: r.id, ok: false })} className="ink-btn min-h-12 flex h-9 items-center justify-center gap-1 border text-xs"><X className="size-3.5" />Refuser</button>
        <button onClick={() => review.mutate({ t: "kyc", id: r.id, ok: true })} className="ink-btn min-h-12 bg-fg-yellow text-ink flex h-9 items-center justify-center gap-1 text-xs font-bold"><Check className="size-3.5" />Valider l'identité</button>
      </div>}
    </div>
  ))}</>;
}

function UsersList() {
  const ps = useProfiles();
  const [open, setOpen] = useState<string | null>(null);
  const [term, setTerm] = useState("");
  if (!ps.data?.length) return <Empty />;
  const t = term.trim().toLowerCase();
  const list = t ? ps.data.filter((p) => (p.email ?? "").toLowerCase().includes(t) || (p.display_name ?? "").toLowerCase().includes(t)) : ps.data;
  return <>
    <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Rechercher par e-mail ou nom…" aria-label="Rechercher un utilisateur" className="h-10 w-full ink-card !bg-card min-h-12 min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-edge px-3 text-sm outline-hidden focus:border-primary" />
    {!list.length && <Empty t="Aucun compte ne correspond." />}
    {list.map((p) => (
    <div key={p.id} className="ink-card">
      <button className="flex w-full items-center justify-between gap-2 p-3" onClick={() => setOpen(open === p.id ? null : p.id)}>
        <div className="min-w-0 text-left">
          <div className="truncate text-sm font-semibold">{p.display_name ?? "—"}</div>
          <div className="truncate text-[11px] text-muted-foreground">{p.email}</div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className={cn("ink-chip px-2.5 py-1 text-[10px] font-bold",
            p.status === "blocked" ? "bg-loss/15 text-loss" : "bg-gain/15 text-gain")}>
            {p.status === "blocked" ? "Banni" : "Actif"}
          </span>
          <ChevronDown className={cn("size-3.5 text-muted-foreground transition-transform", open === p.id && "rotate-180")} />
        </div>
      </button>
      {open === p.id && <UserDetail p={p} />}
    </div>
  ))}</>;
}

type UserDetailProps = { p: P };
function UserDetail({ p }: UserDetailProps) {
  const qc = useQueryClient();
  const [creditAmt, setCreditAmt] = useState("");
  const [debitAmt, setDebitAmt] = useState("");
  const [bonusAmt, setBonusAmt] = useState("");
  const [newPromo, setNewPromo] = useState("");
  const [promoUses, setPromoUses] = useState("1");

  // Solde et transactions
  const walletQ = useQuery({
    queryKey: ["admin", "wallet", p.id],
    queryFn: async () => {
      const { data } = await db.from("wallets").select("balance,bonus,wagered").eq("user_id", p.id).maybeSingle();
      return data;
    },
  });

  const txQ = useQuery({
    queryKey: ["admin", "txs", p.id],
    queryFn: async () => {
      const { data } = await db.from("transactions").select("id,kind,amount,status,note,created_at")
        .eq("user_id", p.id).order("created_at", { ascending: false }).limit(10);
      return data ?? [];
    },
  });

  const status = useMutation({
    mutationFn: async (s: string) => { const { error } = await supabase.rpc("admin_set_status", { _user: p.id, _status: s }); if (error) throw error; },
    onSuccess: () => { toast.success("Compte mis à jour"); void qc.invalidateQueries({ queryKey: ["admin", "profiles"] }); },
    onError: () => toast.error("Action impossible"),
  });

  const credit = useMutation({
    mutationFn: async ({ n, label }: { n: number; label: string }) => {
      const { error } = await supabase.rpc("admin_credit", { _user: p.id, _amount: n, _label: label });
      if (error) throw error;
    },
    onSuccess: (_, v) => {
      toast.success(`${fmtF(v.n)} ${v.label}`);
      setCreditAmt(""); setDebitAmt(""); setBonusAmt("");
      void qc.invalidateQueries({ queryKey: ["admin", "wallet", p.id] });
      void qc.invalidateQueries({ queryKey: ["admin", "txs", p.id] });
    },
    onError: () => toast.error("Action impossible"),
  });

  const createPromo = useMutation({
    mutationFn: async () => {
      const code = newPromo.trim().toUpperCase();
      if (!code) throw new Error("Code vide");
      const { error } = await db.from("promo_codes").insert({
        code,
        kind: "bonus",
        amount: Number(creditAmt) || 500,
        max_uses: Number(promoUses) || 1,
        uses: 0,
        active: true,
        min_deposit: 0,
        partner_id: null,
      });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Code promo créé !"); setNewPromo(""); void qc.invalidateQueries({ queryKey: ["admin", "promo_codes"] }); },
    onError: (e: Error) => toast.error(e.message.includes("unique") ? "Ce code existe déjà" : "Erreur création"),
  });

  const w = walletQ.data;

  return (
    <div className="border-t px-3 pb-3 space-y-3">
      {/* Solde actuel */}
      <div className="grid grid-cols-3 gap-2 pt-3">
        {[["Solde", fmtF(w?.balance ?? 0)], ["Bonus", fmtF(w?.bonus ?? 0)], ["Wagering", fmtF(w?.wagered ?? 0)]].map(([l, v]) => (
          <div key={l} className="ink-card p-3 text-center">
            <div className="eyebrow text-[9px]">{l}</div>
            <div className="num text-sm font-bold">{v}</div>
          </div>
        ))}
      </div>

      {/* Actions rapides */}
      <div className="space-y-2">
        {/* Créditer */}
        <div className="flex flex-wrap gap-1.5">
          <input inputMode="numeric" placeholder="Montant à créditer (F)"
            value={creditAmt} onChange={(e) => setCreditAmt(e.target.value.replace(/\D/g, ""))}
            className="num h-9 min-w-0 flex-1 ink-card !bg-card min-h-12 min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-edge px-2 text-sm outline-hidden focus:border-primary" />
          <button disabled={!Number(creditAmt) || credit.isPending}
            onClick={() => credit.mutate({ n: Number(creditAmt), label: "Crédit administrateur" })}
            className="ink-btn min-h-12 bg-fg-yellow text-ink flex h-9 items-center gap-1 px-3 text-xs font-bold disabled:opacity-40">
            <Plus className="size-3.5" />Créditer
 </button>
        </div>
        {/* Débiter */}
        <div className="flex flex-wrap gap-1.5">
          <input inputMode="numeric" placeholder="Montant à débiter (F)"
            value={debitAmt} onChange={(e) => setDebitAmt(e.target.value.replace(/\D/g, ""))}
            className="num h-9 min-w-0 flex-1 ink-card !bg-card min-h-12 min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-edge px-2 text-sm outline-hidden focus:border-primary" />
          <button disabled={!Number(debitAmt) || credit.isPending}
            onClick={() => credit.mutate({ n: -Number(debitAmt), label: "Débit administrateur" })}
            className="ink-btn min-h-12 flex h-9 items-center gap-1 border border-loss/40 px-3 text-xs font-bold text-loss disabled:opacity-40">
            <Minus className="size-3.5" />Débiter
 </button>
        </div>
        {/* Bonus */}
        <div className="flex flex-wrap gap-1.5">
          <input inputMode="numeric" placeholder="Bonus à offrir (F)"
            value={bonusAmt} onChange={(e) => setBonusAmt(e.target.value.replace(/\D/g, ""))}
            className="num h-9 min-w-0 flex-1 ink-card !bg-card min-h-12 min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-edge px-2 text-sm outline-hidden focus:border-primary" />
          <button disabled={!Number(bonusAmt) || credit.isPending}
            onClick={() => credit.mutate({ n: Number(bonusAmt), label: "Bonus administrateur" })}
            className="ink-btn min-h-12 flex h-9 items-center gap-1 border border-amber/40 px-3 text-xs font-bold text-amber disabled:opacity-40">
            <Gift className="size-3.5" />Bonus
 </button>
        </div>
      </div>

      {/* Code promo personnalisé pour cet utilisateur */}
      <div className="rounded-lg border bg-card/50 p-2.5 space-y-2">
        <div className="eyebrow text-[9px]">Créer un code promo pour cet utilisateur</div>
        <div className="flex flex-wrap gap-1.5">
          <input placeholder="VIPUSER50" value={newPromo}
            onChange={(e) => setNewPromo(e.target.value.toUpperCase())}
            className="min-w-0 flex-1 h-8 ink-card !bg-card min-h-12 min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-edge px-2 text-xs font-mono tracking-widest outline-hidden" />
          <input inputMode="numeric" placeholder="Utilisations" value={promoUses}
            onChange={(e) => setPromoUses(e.target.value.replace(/\D/g, ""))}
            className="num w-20 h-8 ink-card !bg-card min-h-12 min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-edge px-2 text-xs outline-hidden" />
          <button disabled={!newPromo.trim() || createPromo.isPending}
            onClick={() => createPromo.mutate()}
            className="ink-btn min-h-12 bg-primary/20 text-primary h-8 px-2 text-xs font-semibold disabled:opacity-40">
            Créer
 </button>
        </div>
      </div>

      {/* Statut */}
      <div className="flex gap-2">
        {p.status === "blocked"
          ? <button onClick={() => status.mutate("active")} className="ink-btn min-h-12 flex h-9 flex-1 items-center justify-center gap-1 border text-xs"><RotateCcw className="size-3.5" />Débannir</button>
          : <button onClick={() => status.mutate("blocked")} className="ink-btn min-h-12 flex h-9 flex-1 items-center justify-center gap-1 border border-loss/40 text-xs text-loss"><Ban className="size-3.5" />Bannir</button>
        }
        <button onClick={() => status.mutate("kyc_required")} className="ink-btn min-h-12 flex h-9 flex-1 items-center justify-center gap-1 border text-xs text-amber"><ShieldCheck className="size-3.5" />Exiger KYC</button>
      </div>

      {/* 10 dernières transactions */}
      {txQ.data?.length ? (
        <div className="space-y-1">
          <div className="eyebrow text-[9px]">Dernières transactions</div>
          {txQ.data.map((tx: { id: string; kind: string; amount: number; status: string; note: string | null; created_at: string }) => (
            <div key={tx.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-edge/20 px-1 py-3 text-xs">
              <span className="text-muted-foreground capitalize">{tx.kind}</span>
              <span className="num font-semibold">{tx.amount > 0 ? "+" : ""}{fmtF(tx.amount)}</span>
              <Badge s={tx.status} />
              <span className="text-muted-foreground">{dt(tx.created_at)}</span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

// ── Parrainage admin ──────────────────────────────────────────────────────────
type RefRow = { id: string; referrer_id: string; referred_id: string; status: string; reward: number; created_at: string };
function ReferralAdmin() {
  const ps = useProfiles();
  const q = useQuery({
    queryKey: ["admin", "referrals"],
    queryFn: async () => {
      const { data, error } = await db
        .from("referrals")
        .select("id, referrer_id, referred_id, status, reward, created_at")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) return [] as RefRow[];
      return (data ?? []) as RefRow[];
    },
  });

  const total = (q.data ?? []).reduce((a, r) => a + (r.reward ?? 0), 0);
  const paid = (q.data ?? []).filter((r) => r.status === "paid").length;
  const pending = (q.data ?? []).filter((r) => r.status !== "paid").length;

  return (
    <>
      {/* Stats globales */}
      <div className="grid grid-cols-3 gap-2">
        {[
          ["Filleuls total", String(q.data?.length ?? 0)],
          ["Payés", String(paid)],
          ["En attente", String(pending)],
        ].map(([l, v]) => (
          <div key={l} className="ink-card p-3 text-center">
            <div className="eyebrow text-[9px]">{l}</div>
            <div className="num text-3xl font-extrabold tracking-tight">{v}</div>
          </div>
        ))}
      </div>
      <div className="ink-card p-3 flex justify-between items-center">
        <span className="text-sm text-muted-foreground">Total récompenses versées</span>
        <span className="num font-bold text-gain">{fmtF(total)}</span>
      </div>

      {/* Liste */}
      {!q.data?.length
        ? <Empty t="Aucun parrainage enregistré." />
        : q.data.map((r) => (
          <Card key={r.id}>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
              <div className="min-w-0">
                <div className="truncate text-sm">
                  <span className="font-semibold">{nameOf(ps.data, r.referrer_id)}</span>
                  <span className="text-muted-foreground"> a parrainé </span>
                  <span className="font-semibold">{nameOf(ps.data, r.referred_id)}</span>
                </div>
                <div className="truncate text-[11px] text-muted-foreground">{dt(r.created_at)}</div>
              </div>
              <div className="flex flex-col items-end gap-1">
                <Badge s={r.status === "paid" ? "approved" : "pending"} />
                <span className="num text-xs font-semibold text-gain">{fmtF(r.reward ?? 0)}</span>
              </div>
            </div>
          </Card>
        ))}
    </>
  );
}

// ── Codes promo admin ─────────────────────────────────────────────────────────
type PC = { id: string; code: string; kind: string; amount: number; max_uses: number | null; uses: number; expires_at: string | null; active: boolean; partner_id: string | null; min_deposit: number; created_at: string };
function PromoAdmin() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["admin", "promo_codes"],
    queryFn: async () => {
      const { data } = await db.from("promo_codes").select("*").order("created_at", { ascending: false }).limit(200);
      return (data ?? []) as PC[];
    },
  });

  const [form, setForm] = useState({ code: "", kind: "bonus", amount: "500", max_uses: "10", expires_at: "", min_deposit: "0" });
  const [busy, setBusy] = useState(false);

  const create = async () => {
    if (!form.code.trim()) { toast.error("Code requis"); return; }
    setBusy(true);
    const { error } = await db.from("promo_codes").insert({
      code: form.code.trim().toUpperCase(),
      kind: form.kind,
      amount: Number(form.amount) || 500,
      max_uses: form.max_uses ? Number(form.max_uses) : null,
      uses: 0,
      active: true,
      min_deposit: Number(form.min_deposit) || 0,
      expires_at: form.expires_at || null,
      partner_id: null,
    });
    setBusy(false);
    if (error) { toast.error(error.message.includes("unique") ? "Ce code existe déjà" : "Erreur"); return; }
    toast.success("Code créé !");
    setForm({ code: "", kind: "bonus", amount: "500", max_uses: "10", expires_at: "", min_deposit: "0" });
    void qc.invalidateQueries({ queryKey: ["admin", "promo_codes"] });
  };

  const toggle = async (p: PC) => {
    await db.from("promo_codes").update({ active: !p.active }).eq("id", p.id);
    void qc.invalidateQueries({ queryKey: ["admin", "promo_codes"] });
  };

  const [edit, setEdit] = useState<{ id: string; amount: string; max_uses: string; min_deposit: string; expires_at: string } | null>(null);
  const startEdit = (p: PC) => setEdit({ id: p.id, amount: String(p.amount), max_uses: p.max_uses === null ? "" : String(p.max_uses), min_deposit: String(p.min_deposit), expires_at: p.expires_at ? p.expires_at.slice(0, 10) : "" });
  const saveEdit = async () => {
    if (!edit) return;
    const { error } = await db.from("promo_codes").update({
      amount: Number(edit.amount) || 0,
      max_uses: edit.max_uses.trim() === "" ? null : Number(edit.max_uses),
      min_deposit: Number(edit.min_deposit) || 0,
      expires_at: edit.expires_at || null,
    }).eq("id", edit.id);
    if (error) { toast.error("Modification impossible"); return; }
    toast.success("Code modifié");
    setEdit(null);
    void qc.invalidateQueries({ queryKey: ["admin", "promo_codes"] });
  };

  const del = async (id: string) => {
    if (!confirm("Supprimer ce code ?")) return;
    await db.from("promo_codes").delete().eq("id", id);
    void qc.invalidateQueries({ queryKey: ["admin", "promo_codes"] });
    toast.success("Supprimé");
  };

  return <>
    {/* Formulaire création */}
    <Card>
      <div className="eyebrow mb-3 flex items-center gap-1.5"><Tag className="size-3" />Nouveau code promo</div>
      <div className="space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <input placeholder="FREEGAIN50" value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
            className="h-9 ink-card !bg-card min-h-12 min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-edge px-2 text-sm font-mono tracking-widest outline-hidden" />
          <select value={form.kind} onChange={(e) => setForm((f) => ({ ...f, kind: e.target.value }))}
            className="h-9 ink-card !bg-card min-h-12 min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-edge px-2 text-sm outline-hidden">
            <option value="bonus">Bonus (F)</option>
            <option value="cashback">Cashback (%)</option>
            <option value="freespin">Tours gratuits</option>
            <option value="partner">Partenaire</option>
          </select>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <input inputMode="numeric" placeholder="Montant (F)" value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
            className="num h-9 ink-card !bg-card min-h-12 min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-edge px-2 text-sm outline-hidden" />
          <input inputMode="numeric" placeholder="Max utilisations" value={form.max_uses} onChange={(e) => setForm((f) => ({ ...f, max_uses: e.target.value }))}
            className="num h-9 ink-card !bg-card min-h-12 min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-edge px-2 text-sm outline-hidden" />
          <input inputMode="numeric" placeholder="Dépôt min (F)" value={form.min_deposit} onChange={(e) => setForm((f) => ({ ...f, min_deposit: e.target.value }))}
            className="num h-9 ink-card !bg-card min-h-12 min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-edge px-2 text-sm outline-hidden" />
        </div>
        <input type="date" value={form.expires_at} onChange={(e) => setForm((f) => ({ ...f, expires_at: e.target.value }))}
          className="h-9 w-full ink-card !bg-card min-h-12 min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-edge px-2 text-sm outline-hidden" />
        <Btn primary onClick={() => void create()} disabled={busy}><Plus className="size-3.5" />Créer le code</Btn>
      </div>
    </Card>

    {/* Statistiques rapides */}
    <div className="grid grid-cols-3 gap-2">
      {[["Total", String(q.data?.length ?? 0)], ["Actifs", String(q.data?.filter((p) => p.active).length ?? 0)], ["Utilisations", String(q.data?.reduce((a, p) => a + p.uses, 0) ?? 0)]].map(([l, v]) => (
        <div key={l} className="ink-card p-3 text-center">
          <div className="eyebrow text-[9px]">{l}</div>
          <div className="num text-3xl font-extrabold tracking-tight">{v}</div>
        </div>
      ))}
    </div>

    {/* Liste des codes */}
    {!q.data?.length ? <Empty t="Aucun code promo." /> : q.data.map((p) => (
      <Card key={p.id}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="num font-mono text-base font-black tracking-widest">{p.code}</div>
            <div className="mt-0.5 flex flex-wrap gap-1.5 text-[10px] text-muted-foreground">
              <span className="rounded bg-elevated px-1.5 py-0.5 capitalize">{p.kind}</span>
              <span className="num">{fmtF(p.amount)}</span>
              <span>{p.uses}/{p.max_uses ?? "∞"} utilisations</span>
              {p.expires_at && <span>Expire {dt(p.expires_at)}</span>}
              {p.min_deposit > 0 && <span>Dépôt min {fmtF(p.min_deposit)}</span>}
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 shrink-0">
            <button onClick={() => void toggle(p)}
              className={cn("ink-btn px-3 text-[10px] font-bold",
                p.active ? "bg-gain/20 text-gain" : "bg-muted text-muted-foreground")}>
              {p.active ? "Actif" : "Inactif"}
            </button>
            <button onClick={() => (edit?.id === p.id ? setEdit(null) : startEdit(p))} className="ink-btn bg-cream px-3 text-[10px] font-bold">Modifier</button>
            <button onClick={() => void del(p.id)} className="ink-btn size-11 shrink-0 bg-card text-loss" aria-label="Supprimer le code promo">
              <Trash2 className="size-3.5" />
            </button>
          </div>
        </div>
        {edit?.id === p.id && (
          <div className="mt-3 space-y-2 border-t pt-3">
            <div className="grid grid-cols-3 gap-2">
              {([["Montant (F)", "amount"], ["Max utilisations", "max_uses"], ["Dépôt min (F)", "min_deposit"]] as const).map(([l, k]) => (
                <label key={k} className="text-[10px] text-muted-foreground">{l}
                  <input inputMode="numeric" value={edit[k]} onChange={(e) => setEdit({ ...edit, [k]: e.target.value.replace(/[^\d]/g, "") })} className="num mt-0.5 h-9 w-full ink-card !bg-card min-h-12 min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-edge px-2 text-sm text-foreground outline-hidden" />
                </label>
              ))}
            </div>
            <label className="block text-[10px] text-muted-foreground">Expire le (vide = jamais)
 <input type="date" value={edit.expires_at} onChange={(e) => setEdit({ ...edit, expires_at: e.target.value })} className="mt-0.5 h-9 w-full ink-card !bg-card min-h-12 min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-edge px-2 text-sm text-foreground outline-hidden" />
            </label>
            <div className="flex justify-end gap-1.5"><Btn onClick={() => setEdit(null)}>Annuler</Btn><Btn primary onClick={() => void saveEdit()}><Check className="size-3.5" />Enregistrer</Btn></div>
          </div>
        )}
      </Card>
    ))}
  </>;
}

type BetRow = { id: string; user_id: string; kind: string; selections: { id: string; label: string; matchName: string; odd: number }[]; stake: number; odd: number; status: string; payout: number; settled_by: string | null; credited: boolean; created_at: string; settled_at: string | null };
const BET_LABELS: Record<string, string> = { open: "En cours", won: "Payé", lost: "Perdu", cashout: "Cash-out", refunded: "Mise remboursée", refused: "Refusé" };
function BetsAdmin() {
  const ps = useProfiles(); const qc = useQueryClient();
  const q = useTable<BetRow>("bets", "*", 300);
  const [f, setF] = useState("open");
  const [search, setSearch] = useState("");
  const act = useMutation({
    mutationFn: async (v: { id: string; a: "pay" | "refund" | "refuse" | "lose" }) => { const { error } = await db.rpc(v.a === "pay" ? "admin_pay_bet" : v.a === "refuse" ? "admin_refuse_bet" : v.a === "lose" ? "admin_lose_bet" : "admin_refund_bet", { _id: v.id }); if (error) throw error; },
    onSuccess: (_, v) => { toast.success(v.a === "pay" ? "Coupon payé, le joueur est crédité" : v.a === "refuse" ? "Coupon refusé et annulé" : v.a === "lose" ? "Coupon marqué perdu" : "Mise remboursée au joueur"); void qc.invalidateQueries({ queryKey: ["admin"] }); },
    onError: () => toast.error("Action impossible (coupon déjà réglé ?)"),
  });
  const editBet = async (r: BetRow) => {
    const st = prompt("Nouvelle mise (F), minimum 100", String(r.stake));
    if (st === null) return;
    const od = prompt("Nouvelle cote totale (ex. 3.25)", Number(r.odd).toFixed(2));
    if (od === null) return;
    const stake = Math.floor(Number(st)); const odd = Number(String(od).replace(",", "."));
    if (!(stake >= 100) || !(odd >= 1)) { toast.error("Valeurs invalides"); return; }
    const { error } = await db.rpc("admin_edit_bet", { _id: r.id, _stake: stake, _odd: odd });
    if (error) { toast.error("Modification impossible (coupon déjà réglé ? SQL-V10.sql exécuté ?)"); return; }
    toast.success("Coupon modifié");
    void qc.invalidateQueries({ queryKey: ["admin"] });
  };
  if (q.isLoading) return <Empty t="Chargement…" />;
  if (q.error) return <Empty t="Table des paris absente : exécute SQL-PARIS.sql dans Supabase." />;
  if (!q.data?.length) return <Empty t="Aucun pari enregistré pour l'instant." />;
  const s = search.trim().toLowerCase();
  const list = q.data.filter((r) => (f === "all" || r.status === f) && (!s || r.id.toLowerCase().includes(s) || nameOf(ps.data, r.user_id).toLowerCase().includes(s)));
  return <>
    <Filter value={f} set={setF} opts={["open", "won", "lost", "refunded", "refused", "cashout", "all"]} />
    <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Joueur ou n° de coupon" className="h-9 w-full ink-card !bg-card min-h-12 min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-edge px-3 text-xs outline-hidden" />
    {!list.length && <Empty t="Aucun coupon dans ce filtre." />}
    {list.map((r) => (
      <Card key={r.id}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
          <div className="min-w-0"><div className="truncate text-sm font-semibold">{nameOf(ps.data, r.user_id)}</div><div className="num truncate text-[11px] text-muted-foreground">{r.id} · {r.kind === "combi" ? `Combiné ${r.selections.length}` : "Simple"} · {dt(r.created_at)}</div></div>
          <span className="shrink-0 ink-chip bg-cream px-2.5 py-1 text-[10px] font-bold">{BET_LABELS[r.status] ?? r.status}</span>
        </div>
        {r.selections.map((x) => <div key={x.id} className="mt-1 grid grid-cols-[minmax(0,1fr)_auto] gap-2 text-xs"><span className="truncate">{x.label} <span className="text-muted-foreground">· {x.matchName}</span></span><span className="num">{Number(x.odd).toFixed(2)}</span></div>)}
        <div className="num mt-2 text-[11px]">Mise <b>{fmtF(r.stake)}</b> · cote {Number(r.odd).toFixed(2)} · gain possible <b className="text-gain">{fmtF(Math.floor(r.stake * Number(r.odd)))}</b>{r.status !== "open" ? ` · versé ${fmtF(r.payout)}` : ""}</div>
        {r.settled_by === "admin" && <div className="mt-0.5 text-[10px] text-muted-foreground">Réglé par l'admin le {r.settled_at ? dt(r.settled_at) : "—"} · {r.credited ? "ajouté au solde du joueur" : "en attente de connexion du joueur"}</div>}
        {r.status !== "refused" && <div className="mt-2 flex flex-wrap justify-end gap-1.5">
          {r.status === "open" && <Btn onClick={() => void editBet(r)}>Modifier le coupon</Btn>}
          <Btn onClick={() => { if (confirm(`Refuser le coupon ${r.id} ? Il est annulé, sans gain ni remboursement.`)) act.mutate({ id: r.id, a: "refuse" }); }}><X className="size-3.5" />Refuser</Btn>
          {(r.status === "open" || r.status === "lost") && <Btn onClick={() => { if (confirm(`Rembourser la mise de ${fmtF(r.stake)} ?`)) act.mutate({ id: r.id, a: "refund" }); }}><RotateCcw className="size-3.5" />Rembourser la mise</Btn>}
          {r.status === "open" && <Btn onClick={() => { if (confirm(`Marquer le coupon ${r.id} comme perdu ?`)) act.mutate({ id: r.id, a: "lose" }); }}><Ban className="size-3.5" />Perdu</Btn>}
          {(r.status === "open" || r.status === "lost") && <Btn primary onClick={() => { if (confirm(`Payer ${fmtF(Math.floor(r.stake * Number(r.odd)))} maintenant ?`)) act.mutate({ id: r.id, a: "pay" }); }}><Check className="size-3.5" />Payer</Btn>}
        </div>}
      </Card>
    ))}
  </>;
}

/** Cotes 1X2 modifiables à la main (de 1,02 à 9). Une cote saisie ici remplace celle de la source pour ce match. */
function OddsAdmin() {
  const s = useQuery(settingsQuery).data ?? DEFAULT_SETTINGS;
  const save = useSaveSetting();
  const { list } = useMatches();
  const [q, setQ] = useState("");
  const [draft, setDraft] = useState<Record<string, [string, string, string]>>({});
  const manual = s.match_odds ?? {};
  const dflt = s.default_odds ?? DEFAULT_SETTINGS.default_odds;
  const [dd, setDd] = useState<[string, string, string]>(dflt.odds.map(String) as [string, string, string]);
  const parse = (v: string) => Number(String(v).replace(",", "."));
  const valid = (a: [string, string, string]) => a.every((v) => parse(v) >= MIN_ODD && parse(v) <= MAX_ODD);
  const shown = list.filter((m) => `${m.home.name} ${m.away.name}`.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 40);
  const setManual = (next: typeof manual) => save.mutate({ key: "match_odds", value: next });
  // Générateur actif : les cotes saisies à la main et les cotes par défaut ne sont plus utilisées.
  if (s.odds_engine.enabled) return <>
    <OddsEngineAdmin />
    <p className="px-1 text-[11px] text-muted-foreground">Les cotes saisies match par match et les cotes par défaut sont en pause tant que la génération personnalisée est active.</p>
  </>;
  return <>
    <OddsEngineAdmin />
    <Card className="space-y-2">
      <div className="text-sm font-semibold">Cotes par défaut (matchs sans cotes)</div>
      <p className="text-[11px] text-muted-foreground">Appliquées seulement aux matchs que la source ne cote pas. Attention: des cotes fixes identiques pour tous les matchs peuvent être exploitées par les joueurs (ex. toujours parier sur le favori). Laissez désactivé si vous n'êtes pas sûr.</p>
      <div className="grid grid-cols-3 gap-1.5">{(["1", "X", "2"] as const).map((l, k) => (
        <label key={l} className="text-[11px] text-muted-foreground">{l}<input inputMode="decimal" value={dd[k]} onChange={(e) => setDd(dd.map((v, i) => (i === k ? e.target.value : v)) as [string, string, string])} className="num mt-0.5 h-9 w-full ink-card !bg-card min-h-12 min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-edge px-2 text-sm text-foreground" /></label>
      ))}</div>
      <label className="flex items-center justify-between text-sm"><span>Activer les cotes par défaut</span>
        <input type="checkbox" checked={!!dflt.enabled} onChange={(e) => {
          if (e.target.checked && !valid(dd)) { toast.error(`Chaque cote doit être entre ${MIN_ODD} et ${MAX_ODD}`); return; }
          save.mutate({ key: "default_odds", value: { enabled: e.target.checked, odds: dd.map((v) => capOdd(parse(v))) } });
        }} className="size-5 accent-[var(--color-primary)]" /></label>
      {dflt.enabled && <button onClick={() => valid(dd) ? save.mutate({ key: "default_odds", value: { enabled: true, odds: dd.map((v) => capOdd(parse(v))) } }) : toast.error(`Chaque cote doit être entre ${MIN_ODD} et ${MAX_ODD}`)} className="ink-btn min-h-12 h-9 w-full border text-xs">Enregistrer ces cotes</button>}
    </Card>
    <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher un match" className="h-9 w-full ink-card !bg-card min-h-12 min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-edge px-3 text-xs outline-hidden" />
    {!shown.length && <Empty t="Aucun match chargé." />}
    {shown.map((m) => {
      const cur = draft[m.id] ?? (m.odds ?? ["", "", ""]).map(String) as [string, string, string];
      const set = (k: number, v: string) => setDraft({ ...draft, [m.id]: cur.map((x, i) => (i === k ? v : x)) as [string, string, string] });
      return (
        <Card key={m.id} className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-sm"><span className="min-w-0 truncate font-medium">{m.home.name} – {m.away.name}</span><span className="shrink-0 text-[10px] text-muted-foreground">{manual[m.id] ? "cotes admin" : m.oddsFrom === "source" ? "source" : m.odds ? "défaut" : "sans cote"}</span></div>
          <div className="grid grid-cols-3 gap-1.5">{(["1", "X", "2"] as const).map((l, k) => (
            <label key={l} className="text-[11px] text-muted-foreground">{l}<input inputMode="decimal" value={cur[k]} onChange={(e) => set(k, e.target.value)} className="num mt-0.5 h-9 w-full ink-card !bg-card min-h-12 min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-edge px-2 text-sm text-foreground" /></label>
          ))}</div>
          <div className="flex flex-wrap gap-1.5">
            <button onClick={() => { if (!valid(cur)) { toast.error(`Chaque cote doit être entre ${MIN_ODD} et ${MAX_ODD}`); return; } setManual({ ...manual, [m.id]: cur.map((v) => capOdd(parse(v))) as [number, number, number] }); }} className="ink-btn min-h-12 h-9 flex-1 bg-fg-yellow text-xs font-bold text-ink">Enregistrer</button>
            {manual[m.id] && <button onClick={() => { const { [m.id]: _drop, ...rest } = manual; setManual(rest); setDraft({ ...draft, [m.id]: undefined as never }); }} className="ink-btn min-h-12 h-9 border px-3 text-xs">Rétablir</button>}
          </div>
        </Card>
      );
    })}
  </>;
}
