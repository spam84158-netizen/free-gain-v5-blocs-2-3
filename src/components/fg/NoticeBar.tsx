/** Bandeau défilant affiché tout en haut de chaque page. */
export function NoticeBar() {
  const msg = "Ce site n'est pas fait pour blanchir de l'argent — toute opération suspecte est refusée et peut être signalée aux autorités.";
  return (
    <div role="note" aria-label="Avertissement" className="overflow-hidden border-b-2 border-edge bg-fg-yellow py-2 text-[11px] font-semibold text-ink">
      <p className="mx-auto max-w-5xl px-4 text-center leading-relaxed sm:text-xs">{msg}</p>
    </div>
  );
}
