<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## FREE GAIN design system
- Shared "Maquis" component classes (fg-dock, fg-rail, fg-odd, fg-match, fg-tab, ink-card, ink-btn) live in src/styles.css; reuse them instead of per-page styles. Why: one coherent look across all pages.
- Unlayered fg-* classes beat Tailwind utilities; toggle their visibility with a wrapper (`hidden lg:contents`), not on the element.
- The coupon opens from any page via `window.dispatchEvent(new Event("fg:open-slip"))`. Why: AppShell owns the slip drawer.
- App colours are `data-theme` values on `<html>`, listed in src/lib/theme.ts and defined as token blocks in src/styles.css; add a colour in both. Why: one switch recolours every page.
- `--ink`/`--cream` never change with the theme (text on bright or dark fixed surfaces). Outlines use `border-edge` / `var(--edge)`, hard shadows `var(--edge-shadow)`, inverted pills `bg-strong text-strong-foreground`; never `border-ink`. Why: ink outlines vanish on dark themes.
- Text on a theme surface (page, bg-card, ink-card) uses `text-foreground`, never `text-ink`. Fixed-colour surfaces (bg-fg-yellow, bg-cream, bg-ink, bg-fg-red…) re-scope `--foreground`, `--muted-foreground` and `--edge` in the base layer of src/styles.css. Why: keeps every block readable in all themes.
- In CSS write `var(--foreground)`, not `var(--color-foreground)`. Why: the `--color-*` aliases ignore that re-scoping.
- Fixed or sticky chrome offsets by `var(--safe-top|bottom|left|right)`. Why: notches, gesture bars and bottom-button phones.
- Seasonal decor comes from src/components/fg/Festive.tsx and is date-gated by `isFestiveSeason`. Why: it must disappear by itself after the holidays.
- Game sounds go through src/lib/sfx.ts (`sfx`, `startFlyLoop`); never create an AudioContext elsewhere. Why: it owns the mobile unlock-on-first-touch and resume logic.
- This project imports an app whose backend is the owner's existing Supabase; do not enable Lovable Cloud, add migrations or change business/financial rules unless the user asks. Why: explicit owner constraint.

## Football odds
- Sports data and odds are separate: `src/lib/fixtures.server.ts` only reads real fixtures (provider prices stay in `provider`, server-only); `src/lib/odds-engine.ts` (pure, tested) is the only place odds are computed. Why: provider odds must never reach the client while the generator is on.
- Odds settings live in the `odds_engine` row of `app_settings`, written only through the `admin_set_odds_engine` RPC. Why: it versions every save for traceability.
- Coupons are placed through `placeBetFn` (src/lib/bets.functions.ts), which recomputes each odd server-side before calling `place_bet`; never call the `place_bet` RPC from the client. Why: the displayed odd must equal the stored one.
- Schema changes ship as a numbered file in `sql/pending/` (already-run scripts live in `sql/executed/`, never re-run; order in `sql/README.md`) that the owner runs in their Supabase, plus a `CHANGES-v<n>.md`; bump `APP_VERSION`, `public/version.json` and `public/sw.js` together. Why: the owner deploys from a ZIP.

## Referral and install
- Referral links always use `SITE_URL` from `src/lib/site.ts`; the code comes from the `my_referrals` RPC and attribution from `claim_referral`. Why: codes must be unique per account and recorded server-side, never a client fallback.
- Gate deposit/withdraw entry with `shouldInviteInstall()` from `src/lib/install.ts`, never a raw standalone check. Why: installing the app is optional.
