import { createFileRoute } from "@tanstack/react-router";
import { Copy, MessageSquare, Users, ArrowUpRight } from "lucide-react";
import { toast } from "sonner";
import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { fmtF } from "@/lib/format";
import { REFERRAL_REWARD } from "@/lib/rules";
import { SectionHead } from "@/components/fg/SectionHead";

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
const friends = [
  { n: "Aya K.", s: "Déposé", c: "text-gain" },
  { n: "Yao B.", s: "Vérifié", c: "text-sky" },
  { n: "Moussa T.", s: "Inscrit", c: "text-muted-foreground" },
];

function ReferralField({ label, value, onCopy }: { label: string; value: string; onCopy: () => void }) {
  return (
    <div className="ink-card flex min-w-0 items-center gap-3 p-3.5">
      <div className="min-w-0 flex-1">
        <div className="eyebrow">{label}</div>
        <div className={`num mt-1 truncate font-bold ${label === "Code" ? "text-xl tracking-wider" : "text-sm"}`} title={value}>
          {value}
        </div>
      </div>
      <button
        type="button"
        onClick={onCopy}
        aria-label={`Copier ${label}`}
        className="press flex size-12 shrink-0 items-center justify-center rounded-full border-2 border-edge bg-fg-yellow text-ink"
        style={{ boxShadow: "0 3px 0 var(--edge-shadow)" }}
      >
        <Copy className="size-5" />
      </button>
    </div>
  );
}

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
  const copy = (value: string) => {
    navigator.clipboard?.writeText(value);
    toast.success("Copié");
  };

  return (
    <div className="fg-content-page fg-stagger space-y-7 px-4 pb-10 pt-4">
      <section
        className="crossmarks rounded-[28px] border-2 border-edge bg-fg-yellow p-5 text-ink sm:p-7"
        style={{ boxShadow: "0 5px 0 var(--edge-shadow)" }}
        aria-labelledby="referral-title"
      >
        <div className="flex items-center justify-between gap-3">
          <span className="eyebrow">Parrainage · Le bon plan entre amis</span>
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-edge bg-cream">
            <Users className="size-5" />
          </span>
        </div>
        <h1 id="referral-title" className="mt-5 font-display font-extrabold leading-tight">
          Invitez vos amis.<br />Partagez le bon plan.
        </h1>
        <div className="num mt-5 text-[clamp(42px,10vw,76px)] font-extrabold leading-none tracking-[-0.06em]">
          {fmtF(REFERRAL_REWARD)}
        </div>
        <p className="mt-2 font-display text-lg font-bold">par ami vérifié.</p>
        <p className="mt-4 max-w-lg border-t-2 border-edge pt-4 text-sm leading-relaxed">
          Votre ami s'inscrit avec votre code, vérifie son identité et fait un premier dépôt.
        </p>
      </section>

      <section aria-label="Votre invitation">
        <SectionHead eyebrow="À copier, à partager" title="Votre invitation" />
        <div className="mt-2 grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
          <ReferralField label="Code" value={code} onCopy={() => copy(code)} />
          <ReferralField label="Lien" value={link} onCopy={() => copy(link)} />
        </div>
      </section>

      <section aria-label="Partager votre invitation">
        <SectionHead eyebrow="Faites passer le message" title="Invitez votre équipe" />
        <div className="mt-3 grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-6">
          {shares.map((share) => (
            <a
              key={share.name}
              href={share.href}
              target="_blank"
              rel="noreferrer"
              className="press flex min-h-24 flex-col items-center justify-center gap-2 text-center text-xs font-bold"
            >
              <span
                className="flex size-16 items-center justify-center rounded-full border-2 border-edge bg-ink"
                style={{ boxShadow: "0 4px 0 var(--edge-shadow)" }}
              >
                <img src={share.img} alt="" className="size-7" />
              </span>
              {share.name}
            </a>
          ))}
        </div>
        <a
          href={`sms:?body=${text}`}
          className="ink-btn mt-5 w-full bg-cream text-ink"
        >
          <MessageSquare className="size-5" />Envoyer par SMS<ArrowUpRight className="ml-auto size-5" />
        </a>
      </section>

      <section
        className="overflow-hidden rounded-[24px] border-2 border-edge bg-ink text-cream"
        style={{ boxShadow: "0 5px 0 var(--fg-yellow)" }}
        aria-label="Statistiques de parrainage"
      >
        <div className="eyebrow px-5 pb-3 pt-5">Votre cercle grandit</div>
        <div className="grid grid-cols-3">
          {[["Filleuls", "3"], ["Validés", "1"], ["Gagné", fmtF(REFERRAL_REWARD)]].map(([label, value], i) => (
            <div key={label} className={`min-w-0 px-2 pb-5 pt-1 text-center ${i ? "border-l border-cream/25" : ""}`}>
              <div className="text-[10px] font-bold uppercase tracking-wider opacity-70">{label}</div>
              <div className={`num mt-2 text-lg font-bold sm:text-2xl ${i === 2 ? "text-fg-yellow" : ""}`}>{value}</div>
            </div>
          ))}
        </div>
      </section>

      <section aria-label="Vos filleuls">
        <SectionHead eyebrow="Les amis ont répondu présent" title="Votre équipe" />
        <div className="ink-card mt-2 overflow-hidden">
          {friends.map((friend, i) => (
            <div key={friend.n} className={`flex items-center gap-3 p-4 ${i ? "border-t-2 border-edge" : ""}`}>
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-edge bg-cream font-display font-extrabold text-ink">
                {friend.n[0]}
              </span>
              <span className="flex-1 text-sm font-bold">{friend.n}</span>
              <span className={`rounded-full border-2 border-current px-2.5 py-1 text-[11px] font-bold ${friend.c}`}>
                {friend.s}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
