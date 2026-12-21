import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { db } from "@/lib/db";
import { useAuth } from "@/lib/auth";
import { Emo, EmoText } from "./Emo";
import { isVideoUrl } from "@/lib/media";
import { OPEN_MESSAGES_EVENT, setUnreadMessages } from "@/lib/messages-bus";
import {
  Heart,
  ExternalLink,
  X
} from "lucide-react";

type Item = {
  id: string;
  kind: string;
  title: string;
  body: string;
  image_url: string | null;
  link_url: string | null;
  link_label: string | null;
  created_at: string;
  expires_at: string;
};

export function BroadcastCenter() {
  const { session } = useAuth();

  const [items, setItems] = useState<Item[]>([]);
  const [read, setRead] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [liked, setLiked] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  const [doneCount, setDoneCount] = useState(0);
  const [archive, setArchive] = useState(false);

  useEffect(() => {
    const done = () => setIntroDone(true);

    window.addEventListener("fg:intro-finished", done);
    if ((window as unknown as { __fgIntroDone?: boolean }).__fgIntroDone) done();

    return () => {
      window.removeEventListener("fg:intro-finished", done);
    };
  }, []);

  useEffect(() => {
    const open = () => { setIndex(0); setElapsed(0); setArchive(true); };
    window.addEventListener(OPEN_MESSAGES_EVENT, open);
    return () => window.removeEventListener(OPEN_MESSAGES_EVENT, open);
  }, []);

  useEffect(() => {
    if (!session?.user.id) {
      setItems([]);
      setRead([]);
      setReady(true);
      return;
    }

    let active = true;

    async function load() {
      const now = new Date().toISOString();

      const [a, r] = await Promise.all([
        db
          .from("broadcasts")
          .select("*")
          .gt("expires_at", now)
          .order("created_at", { ascending: true }),

        db
          .from("broadcast_reads")
          .select("broadcast_id")
          .eq("user_id", session!.user.id)
      ]);

      if (!active) return;

      if (a.error || r.error) {
        console.error("[broadcasts]", a.error, r.error);
        setReady(true);
        return;
      }

      setItems((a.data ?? []) as Item[]);
      setRead((r.data ?? []).map(x => x.broadcast_id));
      setReady(true);
    }

    void load();

    const poll = window.setInterval(() => { if (document.visibilityState === "visible") void load(); }, 15000);
    const onShow = () => { if (document.visibilityState === "visible") void load(); };
    document.addEventListener("visibilitychange", onShow);

    const channel = supabase
      .channel("fg-broadcasts")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "broadcasts"
        },
        () => {
          void load();
        }
      )
      .subscribe();

    return () => {
      active = false;
      window.clearInterval(poll);
      document.removeEventListener("visibilitychange", onShow);
      void supabase.removeChannel(channel);
    };
  }, [session?.user.id]);

  const unread = items.filter(x => !read.includes(x.id));
  // Cloche : toutes les notifications (récentes d'abord). Automatique : les non lues, à la suite.
  const list = archive ? [...items].reverse() : unread;
  const current = archive ? list[index] : list[0];
  const open = !!current && (archive || introDone);
  const duration = current ? Math.min(20, Math.max(6, Math.ceil((current.title.length + current.body.length) / 15))) : 6;
  const canPass = archive || elapsed >= 5;

  useEffect(() => { setUnreadMessages(session?.user.id ? unread.length : 0); }, [unread.length, session?.user.id]);
  useEffect(() => { try { setLiked(JSON.parse(localStorage.getItem("fg-liked") || "[]")); } catch { /* rien */ } }, []);
  useEffect(() => { setElapsed(0); setPaused(false); }, [current?.id, archive]);

  useEffect(() => {
    if (!open || paused) return;
    const t = window.setInterval(() => {
      if (document.visibilityState === "visible") setElapsed(e => e + 0.1);
    }, 100);
    return () => window.clearInterval(t);
  }, [open, paused, current?.id]);

  async function markRead(id: string) {
    if (!session || read.includes(id)) return;
    setRead(old => [...old, id]);
    setDoneCount(n => n + 1);
    const { error } = await db.from("broadcast_reads").insert({ broadcast_id: id, user_id: session.user.id });
    if (error && error.code !== "23505") console.error(error);
  }

  function next() {
    if (!current || !canPass) return;
    setElapsed(0);
    void markRead(current.id);
    if (!archive) return;
    if (index >= list.length - 1) setArchive(false);
    else setIndex(index + 1);
  }

  // Défilement automatique ; la dernière annonce obligatoire attend le bouton « Terminer ».
  useEffect(() => {
    if (open && elapsed >= duration && (archive || unread.length > 1)) next();
  }, [elapsed]);

  // Cloche : ce qui est affiché est considéré comme lu.
  useEffect(() => { if (archive && current && elapsed >= 2) void markRead(current.id); }, [archive, current?.id, elapsed >= 2]);

  function like(id: string) {
    const n = liked.includes(id) ? liked.filter(x => x !== id) : [...liked, id];
    setLiked(n);
    try { localStorage.setItem("fg-liked", JSON.stringify(n)); } catch { /* rien */ }
  }

  if (!ready) return null;

  if (archive && !current) {
    return (
      <div className="fg-story">
        <button onClick={() => setArchive(false)} aria-label="Quitter" className="self-end rounded-lg border border-white/40 p-2"><X /></button>
        <div className="fg-story-body">Aucune notification pour le moment.</div>
      </div>
    );
  }
  if (!open || !current) return null;

  const total = archive ? list.length : doneCount + unread.length;
  const position = archive ? index : doneCount;

  return (
    <div className="fg-story" role="dialog" aria-modal="true">
      <div className="fg-story-bars">
        {Array.from({ length: total }, (_, i) => (
          <i key={i}><b style={{ width: i < position ? "100%" : i === position ? `${Math.min(100, (elapsed / duration) * 100)}%` : "0%" }} /></i>
        ))}
      </div>

      <div className="flex min-h-12 items-center justify-between">
        <span className="text-xs font-extrabold uppercase"><Emo e="📣" /> Christmas Free Gain · {position + 1}/{total}</span>
        {archive && (
          <button onClick={() => setArchive(false)} aria-label="Quitter" className="rounded-lg border border-white/40 p-2"><X size={18} /></button>
        )}
      </div>

      {/* Toucher à droite : suivant. À gauche : précédent (cloche). Maintenir : pause. */}
      <div
        className="fg-story-body"
        onPointerDown={() => setPaused(true)}
        onPointerUp={() => setPaused(false)}
        onPointerCancel={() => setPaused(false)}
        onClick={e => {
          if (e.clientX > window.innerWidth * 0.35) next();
          else if (archive) { setIndex(Math.max(0, index - 1)); setElapsed(0); }
        }}
      >
        {current.image_url && (isVideoUrl(current.image_url)
          ? <video key={current.id} src={current.image_url} autoPlay playsInline controls onClick={e => e.stopPropagation()} />
          : <img src={current.image_url} alt="" />)}
        <h2 className="text-2xl font-extrabold"><EmoText text={current.title} /></h2>
        <p className="whitespace-pre-wrap leading-relaxed"><EmoText text={current.body} /></p>
      </div>

      {current.link_url && (
        <a href={current.link_url} target="_blank" rel="noopener noreferrer" className="ink-btn mb-2 flex min-h-11 items-center justify-center gap-2 bg-fg-yellow text-ink">
          {current.link_label || "Découvrir"}
          <ExternalLink size={16} />
        </a>
      )}

      <div className="flex gap-2">
        <button disabled={!canPass} onClick={next} className="ink-btn min-h-12 flex-1 bg-fg-yellow font-bold text-ink disabled:opacity-50">
          {!canPass ? `Lecture obligatoire · ${Math.ceil(5 - elapsed)}s` : !archive && unread.length === 1 ? "J'ai lu · Terminer" : "Passer"}
        </button>
        <button onClick={() => like(current.id)} aria-label="J'aime" aria-pressed={liked.includes(current.id)} className="min-w-12 rounded-xl border border-white/40 px-3">
          <Heart className={liked.includes(current.id) ? "fill-red-500 text-red-500" : ""} />
        </button>
      </div>
    </div>
  );
}
