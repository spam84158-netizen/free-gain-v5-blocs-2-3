/** Bandeau défilant affiché tout en haut de chaque page. */
export function NoticeBar() {
  const msg = "Ce site n'est pas fait pour blanchir de l'argent — toute opération suspecte est refusée et peut être signalée aux autorités.";
  return (
    <div role="note" aria-label="Avertissement" className="overflow-hidden border-b border-amber/40 bg-amber/15 py-1.5 text-[11px] font-medium text-foreground">
      <p className="mx-auto max-w-5xl px-4 text-center leading-relaxed">{msg}</p>
    </div>
  );
}
