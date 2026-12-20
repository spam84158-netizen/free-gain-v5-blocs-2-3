import { useEffect, useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { db } from "@/lib/db";
import { useSettings } from "@/lib/settings";
import { fictionalMembers, type GroupPerson } from "@/lib/fiction-people";
import { BlueBadge } from "@/components/fg/BlueBadge";
import { Logo } from "@/components/fg/Logo";

/** Photo de profil ronde : l'image du membre, sinon l'initiale de son nom. */
export function MemberAvatar({ name, src, size = 36, admin }: { name: string; src?: string | null | undefined; size?: number; admin?: boolean }) {
  const [bad, setBad] = useState(false);
  const box = { width: size, height: size };
  if (admin) return <span style={box} className="flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-edge bg-cream"><Logo size={Math.round(size * 0.78)} /></span>;
  return (
    <span style={box} className="flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-edge bg-fg-yellow text-xs font-extrabold text-ink">
      {src && !bad ? <img src={src} alt="" width={size} height={size} loading="lazy" decoding="async" onError={() => setBad(true)} className="size-full object-cover" /> : (name.trim()[0] ?? "?").toUpperCase()}
    </span>
  );
}

const PAGE = 60;

/**
 * Liste des membres de la Communauté : vrais joueurs (nom + photo, SANS e-mail) puis membres fictifs.
 * La liste des vrais joueurs vient de la fonction de base `group_members_list` (SQL 020) ; sans elle, seuls les membres fictifs s'affichent.
 */
export function GroupMembers({ onBack }: { onBack: () => void }) {
  const showTag = useSettings().comments.show_fiction_labels === true;
  const [real, setReal] = useState<GroupPerson[]>([]);
  const [shown, setShown] = useState(PAGE);
  useEffect(() => {
    let dead = false;
    void (async () => {
      const { data, error } = await db.rpc("group_members_list");
      if (dead || error || !Array.isArray(data)) return;
      setReal((data as { name?: string; avatar?: string | null }[]).map((m, i) => ({ id: `real-${i}`, name: String(m.name ?? "Joueur").slice(0, 40), avatar: m.avatar ?? null })));
    })();
    return () => { dead = true; };
  }, []);
  const all = useMemo(() => [...real, ...fictionalMembers()], [real]);
  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-background">
      <div className="flex items-center gap-2 border-b-2 border-edge bg-card px-3 py-2">
        <button onClick={onBack} aria-label="Retour au groupe" className="press flex size-10 items-center justify-center rounded-full border-2 border-edge bg-cream text-ink"><ArrowLeft className="size-4" /></button>
        <div className="font-display text-sm font-extrabold">Membres · <span className="num">{all.length}</span></div>
      </div>
      <ul className="flex-1 divide-y divide-edge/30 overflow-y-auto overscroll-contain px-3">
        <li className="flex items-center gap-3 py-2.5">
          <MemberAvatar name="Communauté" admin size={40} />
          <span className="flex min-w-0 items-center gap-1 text-sm font-bold"><span className="truncate">Communauté Christmas Free Gain</span><BlueBadge size={14} /></span>
        </li>
        {all.slice(0, shown).map((m) => (
          <li key={m.id} className="flex items-center gap-3 py-2.5">
            <MemberAvatar name={m.name} src={m.avatar} size={40} />
            <span className="min-w-0 truncate text-sm font-semibold">{m.name}{showTag && m.fictive && <span className="ml-1.5 align-middle text-[9px] font-normal opacity-40">fictif</span>}</span>
          </li>
        ))}
        {shown < all.length && <li className="py-3 text-center"><button onClick={() => setShown((n) => n + PAGE)} className="ink-btn !min-h-10 bg-cream px-4 text-xs text-ink">Afficher plus</button></li>}
      </ul>
    </div>
  );
}
