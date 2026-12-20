import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { db } from "@/lib/db";
import { useAuth } from "@/lib/auth";
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  MessageSquare,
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
  const [seconds, setSeconds] = useState(5);
  const [ready, setReady] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  const [archive, setArchive] = useState(false);
  const [revisit, setRevisit] = useState<Item | null>(null);

  useEffect(() => {
    const done = () => setIntroDone(true);

    window.addEventListener("fg:intro-finished", done);

    return () => {
      window.removeEventListener("fg:intro-finished", done);
    };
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
      void supabase.removeChannel(channel);
    };
  }, [session?.user.id]);

  const unread = items.filter(x => !read.includes(x.id));
  const current = unread[index];

  useEffect(() => {
    if (!current) return;

    setSeconds(5);

    const timer = setInterval(() => {
      setSeconds(s => Math.max(0, s - 1));
    }, 1000);

    return () => clearInterval(timer);
  }, [current?.id]);

  async function markRead() {
    if (!current || seconds > 0 || !session) return;

    const { error } = await db
      .from("broadcast_reads")
      .insert({
        broadcast_id: current.id,
        user_id: session.user.id
      });

    if (error && error.code !== "23505") {
      console.error(error);
      return;
    }

    setRead(old => [...old, current.id]);
    setIndex(i => Math.min(i, Math.max(0, unread.length - 2)));
    setSeconds(5);
  }

  if (!ready) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setArchive(true)}
        className="fixed bottom-24 right-3 z-[80] flex items-center gap-2 rounded-full border-2 border-edge bg-fg-yellow px-4 py-3 text-xs font-bold text-ink shadow-xl"
      >
        <MessageSquare className="size-4" />
        Messages

        {unread.length > 0 && (
          <span className="rounded-full bg-fg-red px-2 py-0.5 text-white">
            {unread.length}
          </span>
        )}
      </button>

      {archive && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 p-4">
          <div className="max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-2xl border bg-background p-4">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-bold">Messages et annonces</h2>
              <button onClick={() => setArchive(false)}>
                <X />
              </button>
            </div>

            {items.length === 0 && (
              <p className="text-sm text-muted-foreground">
                Aucune annonce disponible.
              </p>
            )}

            {items.map(item => (
              <button
                key={item.id}
                onClick={() => setRevisit(item)}
                className="mb-2 block w-full rounded-xl border p-3 text-left"
              >
                <span className="text-[10px] uppercase text-primary">
                  {item.kind}
                </span>

                <span className="block font-bold">{item.title}</span>

                <span className="line-clamp-2 text-xs text-muted-foreground">
                  {item.body}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {revisit && (
        <div className="fixed inset-0 z-[125] flex items-center justify-center bg-black/85 p-4">
          <article className="max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-2xl border bg-background p-4">
            <button
              className="float-right"
              onClick={() => setRevisit(null)}
            >
              <X />
            </button>

            <h2 className="mb-3 text-xl font-extrabold">
              {revisit.title}
            </h2>

            {revisit.image_url && (
              <img
                src={revisit.image_url}
                alt=""
                className="mb-3 max-h-56 w-full rounded-xl object-cover"
              />
            )}

            <p className="whitespace-pre-wrap text-sm">
              {revisit.body}
            </p>

            {revisit.link_url && (
              <a
                href={revisit.link_url}
                target="_blank"
                rel="noopener noreferrer"
                className="ink-btn mt-4 flex min-h-11 items-center justify-center gap-2 bg-fg-yellow text-ink"
              >
                {revisit.link_label || "Découvrir"}
                <ExternalLink size={16} />
              </a>
            )}
          </article>
        </div>
      )}

      {introDone && !archive && !revisit && current && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/90 p-4">
          <article className="w-full max-w-md overflow-hidden rounded-2xl border-2 border-edge bg-background shadow-2xl">
            <div className="flex items-center justify-between bg-fg-yellow p-3 text-ink">
              <span className="flex items-center gap-2 text-xs font-extrabold uppercase">
                <Bell size={16} />
                Annonce importante
              </span>

              <span className="text-xs font-bold">
                {index + 1}/{unread.length}
              </span>
            </div>

            {current.image_url && (
              <img
                src={current.image_url}
                alt=""
                className="max-h-52 w-full object-cover"
              />
            )}

            <div className="space-y-4 p-5">
              <h2 className="text-xl font-extrabold">
                {current.title}
              </h2>

              <p className="whitespace-pre-wrap text-sm leading-relaxed">
                {current.body}
              </p>

              {current.link_url && (
                <a
                  href={current.link_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ink-btn flex min-h-11 items-center justify-center gap-2 bg-fg-yellow text-ink"
                >
                  {current.link_label || "Découvrir"}
                  <ExternalLink size={16} />
                </a>
              )}

              <div className="flex items-center justify-between gap-2 border-t pt-3">
                <button
                  disabled={index === 0}
                  onClick={() => {
                    setIndex(i => i - 1);
                    setSeconds(5);
                  }}
                  className="rounded-lg border p-3 disabled:opacity-30"
                  aria-label="Précédent"
                >
                  <ChevronLeft />
                </button>

                <button
                  disabled={seconds > 0}
                  onClick={() => void markRead()}
                  className="ink-btn min-h-12 flex-1 bg-fg-yellow font-bold text-ink disabled:opacity-50"
                >
                  {seconds > 0
                    ? `Lecture obligatoire · ${seconds}s`
                    : unread.length > 1
                      ? "J'ai lu · Continuer"
                      : "J'ai lu · Terminer"}
                </button>

                <button
                  disabled={index >= unread.length - 1}
                  onClick={() => {
                    setIndex(i => i + 1);
                    setSeconds(5);
                  }}
                  className="rounded-lg border p-3 disabled:opacity-30"
                  aria-label="Suivant"
                >
                  <ChevronRight />
                </button>
              </div>
            </div>
          </article>
        </div>
      )}
    </>
  );
}
