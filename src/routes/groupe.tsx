import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Loader2, LogOut, Send, Users } from "lucide-react";
import { db } from "@/lib/db";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { BlueBadge } from "@/components/fg/BlueBadge";
import { Logo } from "@/components/fg/Logo";
import { GroupMembers, MemberAvatar } from "@/components/fg/GroupMembers";
import { FICTION_MEMBER_COUNT } from "@/lib/fiction-people";

export const Route = createFileRoute("/groupe")({
  head: () => ({ meta: [
    { title: "Communauté — Christmas Free Gain" },
    { name: "description", content: "Le groupe de discussion de tous les joueurs Christmas Free Gain." },
    { property: "og:title", content: "Communauté — Christmas Free Gain" },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Groupe,
});

const GROUP_NAME = "Communauté Christmas Free Gain";
type Msg = { id: string; user_id: string | null; author_name: string; author_avatar: string | null; is_admin: boolean; body: string; created_at: string };
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

function Groupe() {
  const { session, ready } = useAuth();
  const uid = session?.user.id ?? null;
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [loading, setLoading] = useState(true);
  const [left, setLeft] = useState(false);
  const [members, setMembers] = useState(0);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [showMembers, setShowMembers] = useState(false);
  const mine = useRef(new Set<string>()); // messages que j'ai envoyés (les messages d'un administrateur restent anonymes)
  const sendLock = useRef(false);
  const bottom = useRef<HTMLDivElement>(null);
  const stick = useRef(true);

  const load = useCallback(async () => {
    const [st, list] = await Promise.all([
      db.rpc("group_status"),
      db.from("group_messages").select("id, user_id, author_name, author_avatar, is_admin, body, created_at").order("created_at", { ascending: false }).limit(150),
    ]);
    const s = st.data as { left?: boolean; members?: number } | null;
    if (s) { setLeft(!!s.left); setMembers(Number(s.members) || 0); }
    if (!list.error && list.data) setMsgs([...(list.data as Msg[])].reverse());
    setLoading(false);
  }, []);

  useEffect(() => { if (uid) void load(); else if (ready) setLoading(false); }, [uid, ready, load]);
  // Nouveaux messages : en direct, et relève toutes les 6 s au cas où la connexion en direct tombe.
  useEffect(() => {
    if (!uid || left) return;
    const ch = db.channel("fg-groupe").on("postgres_changes", { event: "INSERT", schema: "public", table: "group_messages" }, (p) => {
      const m = p.new as Msg;
      setMsgs((x) => (x.some((y) => y.id === m.id) ? x : [...x, m]));
    }).subscribe();
    const t = window.setInterval(() => { if (document.visibilityState === "visible") void load(); }, 6000);
    return () => { window.clearInterval(t); void db.removeChannel(ch); };
  }, [uid, left, load]);
  useEffect(() => { if (stick.current) bottom.current?.scrollIntoView({ block: "end" }); }, [msgs.length]);

  const send = async () => {
    const body = text.trim();
    if (!body || sendLock.current) return;
    sendLock.current = true; setSending(true);
    const { data, error } = await db.rpc("group_post", { _body: body.slice(0, 1000) });
    sendLock.current = false; setSending(false);
    if (error) { toast.error("Message non envoyé", { description: error.message }); return; }
    const m = data as Msg | null;
    if (m?.id) { mine.current.add(m.id); setMsgs((x) => (x.some((y) => y.id === m.id) ? x : [...x, m])); }
    setText(""); stick.current = true;
  };
  const leave = async () => {
    const { error } = await db.rpc("group_leave");
    if (error) { toast.error("Impossible de quitter le groupe", { description: error.message }); return; }
    setConfirmLeave(false); setLeft(true); setMsgs([]);
  };
  const join = async () => {
    const { error } = await db.rpc("group_join");
    if (error) { toast.error("Impossible de revenir dans le groupe", { description: error.message }); return; }
    setLeft(false); setLoading(true); void load();
  };

  const header = (
    <div className="flex items-center gap-3 border-b-2 border-edge bg-card px-4 py-3">
      <span className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-edge bg-cream"><Logo size={34} /></span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 font-display text-lg font-extrabold leading-tight"><span className="truncate">{GROUP_NAME}</span><BlueBadge size={19} /></div>
        <button type="button" onClick={() => setShowMembers((v) => !v)} aria-expanded={showMembers} className="flex items-center gap-1 text-xs text-muted-foreground underline-offset-2 hover:underline"><Users className="size-3.5" />{`${members + FICTION_MEMBER_COUNT} membres`} · voir la liste</button>
      </div>
      {!left && !confirmLeave && <button onClick={() => setConfirmLeave(true)} aria-label="Quitter le groupe" className="press flex size-10 items-center justify-center rounded-full border-2 border-edge bg-cream text-ink"><LogOut className="size-4" /></button>}
    </div>
  );

  if (ready && !uid) return <div className="fg-content-page p-6 text-center text-sm text-muted-foreground">Connectez-vous pour rejoindre le groupe.</div>;

  return (
    <div className="fg-content-page flex h-[calc(100dvh-9.5rem)] min-h-[420px] flex-col overflow-hidden lg:h-[calc(100dvh-7rem)]">
      {header}
      {confirmLeave && (
        <div className="flex items-center justify-between gap-3 border-b-2 border-edge bg-fg-amber/20 px-4 py-2.5 text-sm">
          <span className="font-semibold">Quitter le groupe ?</span>
          <span className="flex gap-2"><button onClick={() => setConfirmLeave(false)} className="ink-btn !min-h-9 bg-cream px-3 text-xs text-ink">Rester</button><button onClick={() => void leave()} className="ink-btn !min-h-9 bg-fg-red px-3 text-xs text-white">Quitter</button></span>
        </div>
      )}

      {loading ? <div className="flex flex-1 items-center justify-center"><Loader2 className="size-6 animate-spin text-muted-foreground" /></div>
        : left ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
            <p className="text-sm text-muted-foreground">Vous avez quitté le groupe. Vous ne recevez plus ses messages.</p>
            <button onClick={() => void join()} className="ink-btn min-h-12 bg-fg-yellow px-5 text-sm font-bold text-ink">Revenir dans le groupe</button>
          </div>
        ) : (
          showMembers ? <GroupMembers onBack={() => setShowMembers(false)} /> : <>
            <div className="flex-1 space-y-2 overflow-y-auto overscroll-contain bg-background px-3 py-3" onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }}>
              {msgs.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">Aucun message pour l'instant. Dites bonjour !</p>}
              {msgs.map((m) => {
                const me = (m.user_id && m.user_id === uid) || mine.current.has(m.id);
                const who = m.is_admin ? GROUP_NAME : m.author_name;
                return (
                  <div key={m.id} className={cn("flex items-end gap-2", me ? "justify-end" : "justify-start")}>
                    {!me && <MemberAvatar name={who} src={m.author_avatar} admin={m.is_admin} size={30} />}
                    <div className={cn("max-w-[78%] rounded-2xl border-2 border-edge px-3 py-2", me ? "bg-fg-yellow text-ink" : "bg-card text-foreground")}>
                      {!me && <div className="mb-0.5 flex items-center gap-1 text-[11px] font-extrabold">{who}{m.is_admin && <BlueBadge size={13} />}</div>}
                      <p className="whitespace-pre-wrap break-words text-sm leading-snug">{m.body}</p>
                      <div className="mt-0.5 text-right text-[10px] opacity-60">{hhmm(m.created_at)}</div>
                    </div>
                  </div>
                );
              })}
              <div ref={bottom} />
            </div>
            <form onSubmit={(e) => { e.preventDefault(); void send(); }} className="flex items-center gap-2 border-t-2 border-edge bg-card px-3 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]">
              <input value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder="Écrire un message…" aria-label="Message" className="h-11 min-w-0 flex-1 rounded-full border-2 border-edge bg-cream px-4 text-sm text-ink outline-hidden" />
              <button type="submit" disabled={sending || !text.trim()} aria-label="Envoyer" className="ink-btn !min-h-11 !w-11 shrink-0 !rounded-full bg-fg-red !p-0 text-white disabled:opacity-50">{sending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}</button>
            </form>
          </>
        )}
    </div>
  );
}
