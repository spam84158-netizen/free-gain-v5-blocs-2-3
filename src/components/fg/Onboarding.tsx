import { useEffect, useState, type ReactNode } from "react";
import { db } from "@/lib/db";

const MONTHS = ["Janvier","Février","Mars","Avril","Mai","Juin","Juillet","Août","Septembre","Octobre","Novembre","Décembre"];
const Y = new Date().getFullYear();

function Wheel({ items, value, onChange }: { items: (string | number)[]; value: number; onChange: (i: number) => void }) {
  return (
    <div ref={(el) => { if (el && !el.dataset.init) { el.dataset.init = "1"; el.scrollTop = value * 44; } }}
      onScroll={(e) => onChange(Math.max(0, Math.min(items.length - 1, Math.round(e.currentTarget.scrollTop / 44))))}
      className="h-[132px] flex-1 snap-y snap-mandatory overflow-y-auto rounded-xl border-2 border-edge py-[44px]">
      {items.map((t, i) => <div key={t} className={`flex h-11 snap-center items-center justify-center ${i === value ? "bg-fg-yellow font-bold text-ink" : "opacity-50"}`}>{t}</div>)}
    </div>
  );
}

export function Onboarding({ userId, children }: { userId: string; children: ReactNode }) {
  const [step, setStep] = useState<"load" | "name" | "terms" | "birth" | "ok">("load");
  const [name, setName] = useState("");
  const [a, setA] = useState(false);
  const [b, setB] = useState(false);
  const [d, setD] = useState(0);
  const [m, setM] = useState(0);
  const [y, setY] = useState(20);
  const [err, setErr] = useState("");
  useEffect(() => {
    void db.from("user_identity").select("user_id").eq("user_id", userId).maybeSingle()
      .then(({ data, error }) => setStep(data || error ? "ok" : "name"));
  }, [userId]);
  if (step === "ok") return <>{children}</>;
  if (step === "load") return <div className="min-h-screen bg-background" />;
  const years = Array.from({ length: 90 }, (_, i) => Y - i);
  const save = async () => {
    const day = new Date(years[y]!, m, d + 1);
    if (day.getMonth() !== m) return setErr("Cette date n’existe pas.");
    const iso = `${years[y]}-${String(m + 1).padStart(2, "0")}-${String(d + 1).padStart(2, "0")}`;
    const { error } = await db.rpc("save_identity", { _name: name, _birth: iso });
    if (error) return setErr(/underage/.test(error.message) ? "Vous devez avoir au moins 18 ans." : "Enregistrement impossible, réessayez.");
    setStep("ok");
  };
  const btn = "ink-btn min-h-12 w-full bg-fg-yellow text-ink disabled:opacity-40";
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4 text-foreground">
      <div className="w-full max-w-sm space-y-4 rounded-3xl border-2 border-edge bg-card p-5">
        {step === "name" && <>
          <h1 className="text-xl font-bold">Comment vous appelez-vous ?</h1>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nom et prénom" className="min-h-12 w-full rounded-xl border-2 border-edge bg-background px-3" />
          <button className={btn} disabled={name.trim().length < 2} onClick={() => setStep("terms")}>Continuer</button>
        </>}
        {step === "terms" && <>
          <h1 className="text-xl font-bold">Avant de continuer</h1>
          <label className="flex gap-3"><input type="checkbox" checked={a} onChange={(e) => setA(e.target.checked)} /><span>J’accepte les <a className="underline" href="/terms">conditions d’utilisation</a> et la <a className="underline" href="/privacy-policy">politique de confidentialité</a>.</span></label>
          <label className="flex gap-3"><input type="checkbox" checked={b} onChange={(e) => setB(e.target.checked)} /><span>Je certifie avoir 18 ans ou plus.</span></label>
          <button className={btn} disabled={!a || !b} onClick={() => setStep("birth")}>Continuer</button>
        </>}
        {step === "birth" && <>
          <h1 className="text-xl font-bold">Votre date de naissance</h1>
          <div className="flex gap-2">
            <Wheel items={Array.from({ length: 31 }, (_, i) => i + 1)} value={d} onChange={setD} />
            <Wheel items={MONTHS} value={m} onChange={setM} />
            <Wheel items={years} value={y} onChange={setY} />
          </div>
          {err && <p role="alert" className="text-sm text-fg-amber">{err}</p>}
          <button className={btn} onClick={save}>Confirmer</button>
        </>}
      </div>
    </div>
  );
}
