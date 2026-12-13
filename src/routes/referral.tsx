import { createFileRoute } from "@tanstack/react-router";
import { Copy, MessageSquare } from "lucide-react";
import { toast } from "sonner";
import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { fmtF } from "@/lib/format";
import { REFERRAL_REWARD } from "@/lib/rules";

export const Route = createFileRoute("/referral")({
  head: () => ({ meta: [
    { title: "Parrainage — Free Gain" },
    { name: "description", content: "Invitez vos amis et gagnez 1 000 F par filleul vérifié." },
    { property: "og:title", content: "Parrainage Free Gain" },
    { property: "og:description", content: "1 000 F par ami vérifié." },
  ] }),
  component: Referral,
});

const icon = (slug: string, color: string) => `https://cdn.simpleicons.org/${slug}/${color}`;
const friends = [{ n: "Aya K.", s: "Déposé", c: "text-gain" }, { n: "Yao B.", s: "Vérifié", c: "text-sky" }, { n: "Moussa T.", s: "Inscrit", c: "text-muted-foreground" }];

function Referral() {
  const { user } = useStore();
  const code = user?.code ?? "FOX-7A21";
  const [origin, setOrigin] = useState("https://freegain.ci");
  useEffect(() => setOrigin(window.location.origin), []);
  const link = `${origin}/login?ref=${code}`;
  const text = encodeURIComponent(`Rejoins-moi sur Free Gain avec mon code ${code} : ${link}`);
  const shares = [
    { name: "WhatsApp", href: `https://wa.me/?text=${text}`, img: icon("whatsapp", "25D366") },
    { name: "Telegram", href: `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${text}`, img: icon("telegram", "26A5E4") },
    { name: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`, img: icon("facebook", "0866FF") },
    { name: "X", href: `https://x.com/intent/post?text=${text}`, img: icon("x", "ffffff") },
    { name: "Messenger", href: `fb-messenger://share?link=${encodeURIComponent(link)}`, img: icon("messenger", "00B2FF") },
    { name: "TikTok", href: `https://www.tiktok.com/`, img: icon("tiktok", "ffffff") },
  ];
  const copy = (v: string) => { navigator.clipboard?.writeText(v); toast.success("Copié"); };
  return (
    <div className="fg-content-page">
      <section className="border-b p-4">
        <div className="eyebrow">Parrainage</div>
        <h1 className="font-display mt-1 text-2xl font-semibold leading-tight">Gagnez {fmtF(REFERRAL_REWARD)} par ami vérifié.</h1>
        <p className="mt-2 text-sm text-muted-foreground">Votre ami s'inscrit avec votre code, vérifie son identité et fait un premier dépôt.</p>
      </section>
      <div className="space-y-3 p-3">
        {[["Code", code], ["Lien", link]].map(([k, v]) => (
          <div key={k} className="flex items-center gap-2 rounded-lg border bg-card p-3">
            <div className="min-w-0 flex-1"><div className="eyebrow">{k}</div><div className="num truncate text-sm">{v}</div></div>
            <button onClick={() => copy(v!)} aria-label={`Copier ${k}`} className="press flex size-10 items-center justify-center rounded-md bg-secondary"><Copy className="size-4" /></button>
          </div>
        ))}
        <div className="grid grid-cols-3 gap-2">
          {shares.map((s) => (
            <a key={s.name} href={s.href} target="_blank" rel="noreferrer" className="press flex flex-col items-center gap-1.5 rounded-lg border bg-card py-3 text-xs">
              <img src={s.img} alt="" className="size-7" />{s.name}
            </a>
          ))}
          <a href={`sms:?body=${text}`} className="press col-span-3 flex items-center justify-center gap-2 rounded-lg border bg-card py-3 text-xs"><MessageSquare className="size-4" />Envoyer par SMS</a>
        </div>
      </div>
      <div className="grid grid-cols-3 divide-x border-y text-center">
        {[["Filleuls", "3"], ["Validés", "1"], ["Gagné", fmtF(REFERRAL_REWARD)]].map(([k, v]) => <div key={k} className="p-3"><div className="eyebrow">{k}</div><div className="num font-semibold">{v}</div></div>)}
      </div>
      {friends.map((f) => <div key={f.n} className="flex justify-between border-b px-4 py-3 text-sm"><span>{f.n}</span><span className={f.c}>{f.s}</span></div>)}
    </div>
  );
}
