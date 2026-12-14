import { useSettings } from "@/lib/settings";

/** Telegram community card. A plain link opens the Telegram app on Android and t.me in a browser. */
export function TelegramCard() {
  const { telegram } = useSettings();
  if (!telegram.enabled) return null;
  return (
    <div className="ink-card flex flex-wrap items-center gap-3 p-4 text-foreground">
      <span className="flex size-12 shrink-0 items-center justify-center rounded-full border-2 border-edge bg-fg-yellow text-ink">
        <svg viewBox="0 0 24 24" className="size-5 fill-current" aria-hidden><path d="M9.78 15.32 9.4 20.6c.54 0 .78-.23 1.06-.51l2.55-2.44 5.28 3.87c.97.53 1.65.25 1.91-.89l3.46-16.24c.31-1.43-.52-1.99-1.46-1.64L1.85 10.6c-1.39.54-1.37 1.32-.24 1.67l5.2 1.62L18.9 6.27c.57-.38 1.09-.17.66.21z" /></svg>
      </span>
      <div className="min-w-0 flex-1 basis-32">
        <div className="break-words font-display text-base font-extrabold">{telegram.name}</div>
        <div className="mt-1 text-xs leading-relaxed text-muted-foreground">{telegram.description}</div>
      </div>
      <a href={telegram.url} target="_blank" rel="noopener noreferrer" className="ink-btn shrink-0 bg-cream px-4 text-xs text-ink">Rejoindre</a>
    </div>
  );
}
