/** Bandeau défilant affiché tout en haut de chaque page. */
export function NoticeBar() {
  const msg = "Ce site n'est pas fait pour blanchir de l'argent — toute opération suspecte est refusée et peut être signalée aux autorités.";
  return (
    <div role="note" aria-label="Avertissement" className="overflow-hidden border-b border-amber/40 bg-amber/15 py-1.5 text-[11px] font-medium text-foreground">
      <style>{"@keyframes fg-notice{from{transform:translateX(0)}to{transform:translateX(-50%)}}"}</style>
      <div className="flex w-max whitespace-nowrap" style={{ animation: "fg-notice 28s linear infinite" }}>
        <span className="px-8">{msg}</span><span className="px-8" aria-hidden="true">{msg}</span>
        <span className="px-8" aria-hidden="true">{msg}</span><span className="px-8" aria-hidden="true">{msg}</span>
      </div>
    </div>
  );
}
