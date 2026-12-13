import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Gift } from "lucide-react";
import { useStore } from "@/lib/store";
import { fmtF } from "@/lib/format";
import { DAILY_PRIZES } from "@/lib/rules";
import { Quiz } from "@/components/fg/Quiz";

export const Route = createFileRoute("/daily")({
  head: () => ({ meta: [
    { title: "Gains du jour — Free Gain" },
    { name: "description", content: "Roue gratuite quotidienne et quiz foot avec côtes." },
    { property: "og:title", content: "Gains du jour — Free Gain" },
    { property: "og:description", content: "Une roue gratuite chaque jour et un quiz foot avec côtes." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Daily,
});

function Daily() {
  const { lastSpin, set, addBonus, spins, battery, hasDeposit, deposited } = useStore();
  const [today, setToday] = useState("");
  useEffect(() => setToday(new Date().toDateString()), []);

  // ── Roue ──────────────────────────────────────────────────────────────────
  const [rot, setRot] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const spun = today !== "" && lastSpin === today;
  // Les tours bonus (« chances ») ne fonctionnent que si la batterie n'est pas vide.
  const bonusUsable = spins > 0 && battery > 0;
  const canSpin = !spun || bonusUsable;
  const seg = 360 / DAILY_PRIZES.length;

  const spin = () => {
    if (!hasDeposit && deposited <= 0) { toast.error("Rechargez d'abord", { description: "La roue s'active après votre première recharge validée." }); return; }
    if (!canSpin || spinning || today === "") return;
    const useExtra = spun;
    const i = Math.floor(Math.random() * DAILY_PRIZES.length);
    setSpinning(true);
    setRot((r) => r + 360 * 5 + (360 - i * seg - seg / 2) - (r % 360));
    setTimeout(() => {
      const p = DAILY_PRIZES[i]!;
      addBonus(p, "Roue du jour");
      set(useExtra ? { spins: Math.max(0, spins - 1) } : { lastSpin: today });
      setSpinning(false);
      toast.success(`🎁 Vous gagnez ${fmtF(p)} de bonus`);
    }, 3200);
  };

  return (
    <div className="fg-content-page space-y-3 p-3">
      <h1 className="font-display px-1 pt-1 text-2xl font-semibold">Gains du jour</h1>
      <p className="px-1 text-sm text-muted-foreground">Revenez chaque jour pour la roue gratuite, et tentez le quiz foot : chaque bonne réponse multiplie votre mise par la côte.</p>

      {/* ── Roue gratuite ── */}
      <section className="crossmarks rounded-lg border bg-card p-4">
        <div className="mb-3 flex items-center gap-2">
          <Gift className="size-4 text-primary" />
          <span className="font-semibold">Roue gratuite</span>
          <span className="ml-auto text-xs text-muted-foreground">1 gratuit / jour · {spins} bonus</span>
        </div>
        <div className="relative mx-auto size-56">
          <div className="absolute left-1/2 top-0 z-10 -translate-x-1/2 border-x-8 border-t-[14px] border-x-transparent border-t-foreground drop-shadow" />
          <div
            className="size-full rounded-full border-[6px] border-elevated shadow-card"
            style={{
              transform: `rotate(${rot}deg)`,
              transition: "transform 3s cubic-bezier(0.23,1,0.32,1)",
              background: `conic-gradient(${DAILY_PRIZES.map((_, i) => `${["var(--primary)", "var(--violet)", "var(--amber)", "var(--sky)", "var(--flame)", "var(--gain)"][i % 6]} ${i * seg}deg ${(i + 1) * seg}deg`).join(",")})`,
            }}
          >
            {DAILY_PRIZES.map((p, i) => (
              <span
                key={i}
                className="num absolute left-1/2 top-1/2 text-[12px] font-black text-background"
                style={{ transform: `rotate(${i * seg + seg / 2}deg) translateY(-90px) translateX(-50%)`, transformOrigin: "0 0" }}
              >
                {p}
              </span>
            ))}
          </div>
        </div>
        <p className="mt-3 text-center text-[11px] text-muted-foreground">Chaque recharge de batterie (dépôt dès 500 F) offre des tours bonus, utilisables tant que la batterie n'est pas vide.</p>
        <button
          onClick={spin}
          disabled={!canSpin || spinning}
          className="press shine bg-grad-primary mt-3 h-12 w-full rounded-xl font-bold disabled:opacity-40"
        >
          {spinning ? "La roue tourne…" : !spun ? "Tourner gratuitement" : bonusUsable ? `Utiliser un tour bonus (${spins})` : spins > 0 ? "Batterie vide : rechargez (dépôt dès 500 F)" : "Revenez demain"}
        </button>
      </section>

      <Quiz />
    </div>
  );
}
