import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { db } from "@/lib/db";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";
import { ImagePlus, RefreshCw, Trash2 } from "lucide-react";
import { MAX_PHOTO_BYTES, MAX_VIDEO_BYTES, VIDEO_TYPES, isVideoUrl } from "@/lib/media";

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

/** Photo + message de la notification « Mise à jour disponible » montrée aux joueurs (SQL 019). */
const UPDATE_BC_KEY = "fg-update-broadcast-id";
const UPDATE_DEFAULT_TITLE = "Mise à jour disponible";
const UPDATE_DEFAULT_BODY = "Une nouvelle version de Christmas Free Gain est prête. Mettez à jour pour garder toutes les fonctions. Votre compte reste connecté et votre solde ne change pas.";

/** Envoie « Mise à jour disponible » en notification push à tous les appareils abonnés (même appli fermée), par paquets. */
async function pushUpdateToAll(title: string, body: string): Promise<{ sent: number; failed: number }> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token ?? "";
  let cursor: string | null = null, sent = 0, failed = 0, pages = 0;
  do {
    const r: Response = await fetch("/api/push/send-update", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify({ title, body, cursor }) });
    const j = (await r.json().catch(() => ({}))) as { ok?: boolean; reason?: string; sent?: number; failed?: number; cursor?: string | null };
    if (!r.ok || !j.ok) {
      const why = j.reason === "vapid-absent" ? "clés VAPID absentes du Worker (VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY)" : j.reason === "base" ? "table des abonnements absente : exécutez le SQL 022" : j.reason === "reserve-administrateur" ? "réservé à l'administrateur" : `erreur ${r.status}`;
      throw new Error(why);
    }
    sent += j.sent ?? 0; failed += j.failed ?? 0; cursor = j.cursor ?? null; pages++;
  } while (cursor && pages < 250);
  return { sent, failed };
}

function UpdateNoticeAdmin({ onPublished }: { onPublished?: () => void }) {
  const [pushing, setPushing] = useState(false);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void (async () => {
      const { data } = await db.rpc("get_update_notice");
      const n = (data ?? {}) as { title?: string; message?: string; image_url?: string };
      setTitle(n.title ?? ""); setMessage(n.message ?? ""); setImage(n.image_url ?? null);
    })();
  }, []);

  async function save() {
    if (busy) return;
    setBusy(true);
    try {
      let url = image;
      if (file) {
        if (!file.type.startsWith("image/") || file.size > MAX_PHOTO_BYTES) throw new Error("Photo invalide : image, 5 Mo maximum.");
        const ext = file.name.split(".").pop()?.replace(/[^a-z0-9]/gi, "").toLowerCase() || "jpg";
        const path = `updates/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage.from("broadcast-media").upload(path, file, { upsert: false, contentType: file.type });
        if (error) throw error;
        url = supabase.storage.from("broadcast-media").getPublicUrl(path).data.publicUrl;
      }
      const { error } = await db.rpc("admin_set_update_notice", { _title: title.trim(), _message: message.trim(), _image_url: url ?? "" });
      if (error) throw error;
      setImage(url); setFile(null);
      toast.success("Notification de mise à jour enregistrée.");
      // Le même texte part aussi dans les annonces (cloche + liste « Publications récentes »). L'annonce précédente de mise à jour est remplacée.
      if (title.trim() || message.trim()) {
        try {
          const { data: au, error: authErr } = await supabase.auth.getUser();
          if (authErr || !au.user) throw new Error("Session administrateur introuvable.");
          try { const prev = localStorage.getItem(UPDATE_BC_KEY); if (prev) await db.from("broadcasts").delete().eq("id", prev); } catch { /* rien */ }
          const { data: row, error: bErr } = await db.from("broadcasts").insert({
            created_by: au.user.id, kind: "announcement", title: title.trim() || UPDATE_DEFAULT_TITLE, body: message.trim() || UPDATE_DEFAULT_BODY,
            image_url: url, link_url: null, link_label: null,
          }).select("id").single();
          if (bErr) throw bErr;
          try { if (row?.id) localStorage.setItem(UPDATE_BC_KEY, String(row.id)); } catch { /* rien */ }
          toast.success("Texte aussi publié dans les annonces.");
          onPublished?.();
        } catch (e) {
          toast.error("Texte enregistré, mais pas publié dans les annonces", { description: e instanceof Error ? e.message : String(e) });
        }
      }
    } catch (e) {
      toast.error("Enregistrement impossible", { description: e instanceof Error ? e.message : String(e) });
    } finally { setBusy(false); }
  }

  return (
    <div className="ink-card space-y-3 p-4">
      <div className="flex items-center gap-2 text-sm font-bold"><RefreshCw className="size-4" />Notification de mise à jour</div>
      <p className="text-xs text-muted-foreground">Affichée aux joueurs à l'ouverture de l'application quand une nouvelle version existe, avec le bouton « Faire la mise à jour ». Le texte est aussi publié dans les annonces. Vide = texte par défaut.</p>
      <input value={title} onChange={e => setTitle(e.target.value)} maxLength={120} placeholder="Titre (ex. Nouvelle version disponible)" className="h-11 w-full rounded-lg border bg-card px-3 text-sm" />
      <textarea value={message} onChange={e => setMessage(e.target.value)} maxLength={600} rows={3} placeholder="Message pour les joueurs" className="w-full rounded-lg border bg-card p-3 text-sm" />
      {(file || image) && <img src={file ? URL.createObjectURL(file) : image!} alt="" className="max-h-40 w-full rounded-lg object-cover" />}
      <label className="flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm">
        <ImagePlus className="size-5" />{file ? file.name : image ? "Changer la photo" : "Ajouter une photo (5 Mo maximum)"}
        <input type="file" accept="image/*" className="hidden" onChange={e => setFile(e.target.files?.[0] ?? null)} />
      </label>
      {image && !file && <button type="button" onClick={() => setImage(null)} className="text-xs text-loss">Retirer la photo</button>}
      <button disabled={busy} type="button" onClick={() => void save()} className="ink-btn min-h-12 w-full bg-fg-yellow font-bold text-ink">{busy ? "Enregistrement..." : "Enregistrer"}</button>
      <div className="space-y-2 border-t pt-3">
        <p className="text-xs text-muted-foreground">Notification sur l'écran de tous les appareils abonnés, même application fermée. À envoyer quand le site est déjà en ligne avec la nouvelle version. Toucher la notification ouvre l'application sur la page de mise à jour.</p>
        <button disabled={pushing} type="button" onClick={() => {
          if (!window.confirm("Envoyer la notification de mise à jour à tous les appareils abonnés ?")) return;
          setPushing(true);
          void pushUpdateToAll(title.trim() || UPDATE_DEFAULT_TITLE, message.trim() || UPDATE_DEFAULT_BODY)
            .then((r) => toast.success(`Notification envoyée à ${r.sent} appareil${r.sent > 1 ? "s" : ""}`, { description: r.failed ? `${r.failed} échec(s) temporaire(s).` : undefined }))
            .catch((e) => toast.error("Envoi impossible", { description: e instanceof Error ? e.message : String(e) }))
            .finally(() => setPushing(false));
        }} className="ink-btn min-h-12 w-full bg-fg-red font-bold text-white">{pushing ? "Envoi en cours..." : "Envoyer la notification à tous"}</button>
      </div>
    </div>
  );
}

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
    const { data, error } = await db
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
        const isVideo = VIDEO_TYPES.includes(file.type) || /\.(mp4|webm|mov|m4v)$/i.test(file.name);
        if (!isVideo && !file.type.startsWith("image/")) {
          throw new Error("Fichier invalide : choisissez une photo ou une vidéo (mp4, webm, mov).");
        }
        if (!isVideo && file.size > MAX_PHOTO_BYTES) throw new Error("Photo trop lourde : 5 Mo maximum.");
        if (isVideo && file.size > MAX_VIDEO_BYTES) throw new Error("Vidéo trop lourde : 50 Mo maximum.");

        const ext = file.name.split(".").pop()?.replace(/[^a-z0-9]/gi, "").toLowerCase() || (isVideo ? "mp4" : "jpg");
        const path = `${crypto.randomUUID()}.${ext}`;

        const { error } = await supabase.storage
          .from("broadcast-media")
          .upload(path, file, { upsert: false, contentType: file.type || (isVideo ? "video/mp4" : "image/jpeg") });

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

      const { error } = await db.from("broadcasts").insert({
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
    const { error } = await db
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
          {file ? file.name : "Ajouter une photo ou une vidéo (photo 5 Mo, vidéo 50 Mo)"}
          <input
            type="file"
            accept="image/*,video/mp4,video/webm,video/quicktime"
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
            Retirer le fichier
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

      <UpdateNoticeAdmin onPublished={() => void load()} />

      <div className="eyebrow px-1">Publications récentes</div>

      {items.map(item => (
        <div
          key={item.id}
          className="ink-card flex items-start justify-between gap-3 p-3"
        >
          <div className="min-w-0">
            <div className="text-sm font-bold">{item.title}{isVideoUrl(item.image_url) && <span className="ml-2 rounded-full border px-2 py-0.5 text-[10px] font-semibold">Vidéo</span>}</div>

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
