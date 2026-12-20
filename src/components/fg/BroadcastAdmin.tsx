import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";
import { Bell, MessageSquare, ImagePlus, Trash2, ExternalLink } from "lucide-react";

type Broadcast = {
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

export function BroadcastAdmin() {
  const { isAdmin } = useAuth();
  const [kind, setKind] = useState<"announcement" | "notification" | "message">("announcement");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [link, setLink] = useState("");
  const [linkLabel, setLinkLabel] = useState("Découvrir");
  const [file, setFile] = useState<File | null>(null);
  const [items, setItems] = useState<Broadcast[]>([]);
  const [busy, setBusy] = useState(false);

  async function load() {
    const { data, error } = await supabase
      .from("broadcasts")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) {
      toast.error("Impossible de charger les publications", {
        description: error.message
      });
      return;
    }

    setItems((data ?? []) as Broadcast[]);
  }

  useEffect(() => {
    if (isAdmin) void load();
  }, [isAdmin]);

  async function publish() {
    if (!isAdmin || busy) return;

    if (!title.trim() || !body.trim()) {
      toast.error("Ajoute un titre et un message.");
      return;
    }

    if (link && !/^https?:\/\//i.test(link)) {
      toast.error("Le lien doit commencer par https:// ou http://");
      return;
    }

    setBusy(true);

    try {
      let imageUrl: string | null = null;

      if (file) {
        if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) {
          throw new Error("Image invalide : formats image, 5 Mo maximum.");
        }

        const ext = file.name.split(".").pop()?.replace(/[^a-z0-9]/gi, "") || "jpg";
        const path = `${crypto.randomUUID()}.${ext}`;

        const { error } = await supabase.storage
          .from("broadcast-media")
          .upload(path, file, { upsert: false });

        if (error) throw error;

        imageUrl = supabase.storage
          .from("broadcast-media")
          .getPublicUrl(path).data.publicUrl;
      }

      // CORRECTION : récupérer l'utilisateur connecté.
      // created_by est obligatoire dans la migration SQL.
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        throw new Error("Session administrateur introuvable.");
      }

      const { error } = await supabase.from("broadcasts").insert({
        created_by: authData.user.id,
        kind,
        title: title.trim(),
        body: body.trim(),
        image_url: imageUrl,
        link_url: link.trim() || null,
        link_label: link.trim() ? linkLabel.trim() || "Découvrir" : null
      });

      if (error) throw error;

      toast.success("Publication envoyée à tous les utilisateurs.");

      setTitle("");
      setBody("");
      setLink("");
      setLinkLabel("Découvrir");
      setFile(null);

      await load();
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      toast.error("Publication impossible", { description: message });
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    const { error } = await supabase
      .from("broadcasts")
      .delete()
      .eq("id", id);

    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Publication supprimée.");
      await load();
    }
  }

  if (!isAdmin) return null;

  return (
    <section className="space-y-3">
      <div className="eyebrow px-1">Messages et annonces générales</div>

      <div className="ink-card space-y-3 p-4">
        <p className="text-xs text-muted-foreground">
          Une publication est diffusée à tous les comptes.
          Les annonces expirent automatiquement après 72 heures.
        </p>

        <div className="grid grid-cols-3 gap-2">
          {([
            ["announcement", "Annonce"],
            ["notification", "Notification"],
            ["message", "Message"]
          ] as const).map(([v, label]) => (
            <button
              key={v}
              type="button"
              onClick={() => setKind(v)}
              className={`rounded-lg border p-2 text-xs font-bold ${
                kind === v ? "bg-fg-yellow text-ink" : ""
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <input
          value={title}
          onChange={e => setTitle(e.target.value)}
          placeholder="Titre de la publication"
          maxLength={120}
          className="h-11 w-full rounded-lg border bg-card px-3 text-sm"
        />

        <textarea
          value={body}
          onChange={e => setBody(e.target.value)}
          placeholder="Écris ton message..."
          maxLength={3000}
          rows={5}
          className="w-full rounded-lg border bg-card p-3 text-sm"
        />

        <label className="flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm">
          <ImagePlus className="size-5" />
          {file ? file.name : "Ajouter une photo (5 Mo maximum)"}
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={e => setFile(e.target.files?.[0] ?? null)}
          />
        </label>

        {file && (
          <button
            type="button"
            onClick={() => setFile(null)}
            className="text-xs text-loss"
          >
            Retirer la photo
          </button>
        )}

        <input
          value={link}
          onChange={e => setLink(e.target.value)}
          placeholder="Lien de destination (facultatif)"
          className="h-11 w-full rounded-lg border bg-card px-3 text-sm"
        />

        {link && (
          <input
            value={linkLabel}
            onChange={e => setLinkLabel(e.target.value)}
            placeholder="Texte du bouton"
            className="h-11 w-full rounded-lg border bg-card px-3 text-sm"
          />
        )}

        <button
          disabled={busy}
          type="button"
          onClick={() => void publish()}
          className="ink-btn min-h-12 w-full bg-fg-yellow font-bold text-ink"
        >
          {busy ? "Publication..." : "Publier pour tous les utilisateurs"}
        </button>
      </div>

      <div className="eyebrow px-1">Publications récentes</div>

      {items.map(item => (
        <div
          key={item.id}
          className="ink-card flex items-start justify-between gap-3 p-3"
        >
          <div className="min-w-0">
            <div className="text-sm font-bold">{item.title}</div>

            <p className="mt-1 line-clamp-3 text-xs text-muted-foreground">
              {item.body}
            </p>

            <p className="mt-2 text-[10px] text-muted-foreground">
              Expiration : {new Date(item.expires_at).toLocaleString("fr-FR")}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void remove(item.id)}
            aria-label="Supprimer"
            className="rounded-lg border p-2 text-loss"
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      ))}
    </section>
  );
}
