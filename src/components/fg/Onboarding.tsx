import { useEffect, useRef, useState, type ReactNode } from "react";
import { AlertCircle, ArrowLeft, User } from "lucide-react";
import { db } from "@/lib/db";
import { setIdentityDone } from "@/lib/welcome";
import { Logo } from "./Logo";
import { Wordmark } from "./AuthScene";

const MONTHS = ["Janvier","Février","Mars","Avril","Mai","Juin","Juillet","Août","Septembre","Octobre","Novembre","Décembre"];
const ROW = 44;

/** Colonne à faire défiler (ou à toucher) pour choisir une valeur. */
function Wheel({ label, items, value, onChange }: { label: string; items: (string | number)[]; value: number; onChange: (i: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (box.current) box.current.scrollTop = value * ROW; // position de départ seulement
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="fgo-col">
      <small>{label}</small>
      <div ref={box} className="fgo-wheel" role="listbox" aria-label={label}
        onScroll={(e) => onChange(Math.max(0, Math.min(items.length - 1, Math.round(e.currentTarget.scrollTop / ROW))))}>
        {items.map((t, i) => <button type="button" role="option" aria-selected={i === value} key={t} onClick={() => box.current?.scrollTo({ top: i * ROW, behavior: "smooth" })}>{t}</button>)}
      </div>
    </div>
  );
}

function ageOn(y: number, m: number, d: number) {
  const now = new Date();
  return now.getFullYear() - y - (now.getMonth() < m || (now.getMonth() === m && now.getDate() < d) ? 1 : 0);
}

type Step = "load" | "terms" | "birth" | "name" | "ok";
const TITLES = { terms: "Avant de continuer.", birth: "Votre âge.", name: "Votre nom." };
const SUBTITLES = { terms: "Deux cases à cocher.", birth: "Faites défiler le jour, le mois et l’année.", name: "Dernière étape avant d’ouvrir votre compte." };

/** Ouverture du compte : conditions et confidentialité, date de naissance, puis nom. */
export function Onboarding({ userId, children }: { userId: string; children: ReactNode }) {
  const [step, setStep] = useState<Step>("load");
  const [name, setName] = useState("");
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const years = useRef(Array.from({ length: 90 }, (_, i) => new Date().getFullYear() - i)).current;
  const [d, setD] = useState(0);
  const [m, setM] = useState(0);
  const [y, setY] = useState(20);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void db.from("user_identity").select("full_name").eq("user_id", userId).maybeSingle()
      .then(({ data, error }) => {
        if (data && !error) { setIdentityDone(userId, (data as { full_name?: string } | null)?.full_name ?? null); setStep("ok"); }
        else setStep("terms");
      });
  }, [userId]);

  if (step === "ok") return <>{children}</>;
  if (step === "load") return <div className="min-h-screen bg-background" />;

  const year = years[y]!;
  const exists = new Date(year, m, d + 1).getMonth() === m;
  const age = ageOn(year, m, d + 1);
  const index = step === "terms" ? 0 : step === "birth" ? 1 : 2;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const full = name.trim();
    if (full.length < 2) { setErr("Entrez votre nom."); return; }
    setBusy(true); setErr("");
    const iso = `${year}-${String(m + 1).padStart(2, "0")}-${String(d + 1).padStart(2, "0")}`;
    const { error } = await db.rpc("save_identity", { _name: full, _birth: iso });
    setBusy(false);
    if (error) { setErr(/underage/.test(error.message) ? "Vous devez avoir au moins 18 ans." : error.code === "PGRST202" ? "Base non prête : exécutez le SQL 026 dans Supabase." : "Enregistrement impossible, réessayez."); return; }
    setIdentityDone(userId, full);
    setStep("ok");
  };

  return (
    <div className="fga" data-in="true">
      <header className="fga-head">
        <div className="fga-brand"><Logo size={34} /><Wordmark /></div>
        <h1 key={step}>{TITLES[step]}</h1>
        <p>{SUBTITLES[step]}</p>
      </header>
      <main className="fga-sheet">
        <div className="fgo-bar" role="img" aria-label={`Étape ${index + 1} sur 3`}>{[0, 1, 2].map((i) => <i key={i} data-on={i <= index} />)}</div>

        {step === "terms" && (
          <div key="terms" className="fga-step">
            <label className="fgo-box" data-on={terms}>
              <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} />
              <span>J’accepte les <a href="/terms" target="_blank" rel="noopener">conditions d’utilisation</a>.</span>
            </label>
            <label className="fgo-box" data-on={privacy}>
              <input type="checkbox" checked={privacy} onChange={(e) => setPrivacy(e.target.checked)} />
              <span>J’accepte la <a href="/privacy-policy" target="_blank" rel="noopener">politique de confidentialité</a>.</span>
            </label>
            <button type="button" className="fga-btn" disabled={!terms || !privacy} onClick={() => setStep("birth")}>Continuer</button>
          </div>
        )}

        {step === "birth" && (
          <div key="birth" className="fga-step">
            <div className="fgo-wheels">
              <Wheel label="Jour" items={Array.from({ length: 31 }, (_, i) => i + 1)} value={d} onChange={setD} />
              <Wheel label="Mois" items={MONTHS} value={m} onChange={setM} />
              <Wheel label="Année" items={years} value={y} onChange={setY} />
            </div>
            <p className="fgo-age" data-bad={!exists || age < 18} aria-live="polite">
              {!exists ? "Cette date n’existe pas." : age < 18 ? "Vous devez avoir au moins 18 ans." : `Vous avez ${age} ans`}
            </p>
            <button type="button" className="fga-btn" disabled={!exists || age < 18} onClick={() => setStep("name")}>Continuer</button>
            <button type="button" className="fga-back" onClick={() => setStep("terms")}><ArrowLeft />Retour</button>
          </div>
        )}

        {step === "name" && (
          <form key="name" className="fga-step" onSubmit={save} noValidate>
            <div className="fga-group">
              <label className="fga-field" data-bad={!!err}><User />
                <input autoComplete="name" maxLength={60} placeholder="Nom et prénom" aria-label="Nom et prénom" value={name} onChange={(e) => { setName(e.target.value); setErr(""); }} />
              </label>
              {err && <p className="fga-err" role="alert"><AlertCircle />{err}</p>}
            </div>
            <button type="submit" className="fga-btn" disabled={busy || name.trim().length < 2}>Ouvrir mon compte</button>
            <button type="button" className="fga-back" onClick={() => { setErr(""); setStep("birth"); }}><ArrowLeft />Retour</button>
          </form>
        )}
      </main>
    </div>
  );
}
