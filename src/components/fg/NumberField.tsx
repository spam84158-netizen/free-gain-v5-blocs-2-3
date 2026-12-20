import { useState, type InputHTMLAttributes } from "react";

/** « 10000 » → « 10 000 » (espace insécable : jamais coupé en fin de ligne). */
const group = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "inputMode" | "type"> & {
  value: number;
  onValue: (n: number) => void;
  /** Valeur maximale : au-delà, elle est ramenée à ce maximum. */
  max?: number;
  /** Champ vide (au lieu de « 0 ») quand la valeur est 0. */
  blankZero?: boolean;
};

/**
 * Champ de montant : on peut TOUT effacer et retaper (le champ ne revient plus à 0 ou 1 tout seul),
 * les chiffres sont groupés par milliers (10 000) et le contenu est sélectionné au toucher pour être remplacé d'un coup.
 */
export function NumberField({ value, onValue, max, blankZero, onFocus, onBlur, ...rest }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const safe = Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
  const shown = draft ?? (blankZero && safe === 0 ? "" : group(String(safe)));
  return (
    <input
      {...rest}
      inputMode="numeric"
      autoComplete="off"
      value={shown}
      onFocus={(e) => { onFocus?.(e); const t = e.currentTarget; setTimeout(() => { try { t.select(); } catch { /* ignoré */ } }, 0); }}
      onChange={(e) => {
        let d = e.target.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 9);
        let n = Number(d || 0);
        if (max !== undefined && n > max) { n = max; d = String(max); }
        setDraft(group(d));
        onValue(n);
      }}
      onBlur={(e) => { setDraft(null); onBlur?.(e); }}
    />
  );
}
