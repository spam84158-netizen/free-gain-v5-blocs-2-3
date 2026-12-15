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
- Game sounds go through src/lib/sfx.ts (`sfx`); it only plays the MP3 files of public/sounds/ (one name per `SOUNDS` entry) and never synthesises audio or falls back to it; never create an AudioContext elsewhere. Why: owner wants real, clean sounds only, and sfx.ts owns the unlock-and-preload-on-first-touch logic.
- Production backend is the owner's existing Supabase, deployed by the owner from a ZIP to Cloudflare Workers (richfreegain.com); never migrate production to Lovable Cloud (Cloud may only ever be a test copy for the preview), add migrations or change business/financial rules unless the user asks. Why: explicit owner constraint.
- No drizzle/ or supabase/ folder in this project; schema changes are SQL files only (see Football odds). Why: the owner runs SQL by hand in their Supabase.
- Never show invented players, amounts, reviews, tournaments or activity. Why: owner asked to remove simulated social proof.

## Football odds
- Sports data and odds are separate: `src/lib/fixtures.server.ts` only reads real fixtures (provider prices stay in `provider`, server-only); `src/lib/odds-engine.ts` (pure, tested) is the only place odds are computed. Why: provider odds must never reach the client while the generator is on.
- Odds settings live in the `odds_engine` row of `app_settings`, written only through the `admin_set_odds_engine` RPC. Why: it versions every save for traceability.
- Coupons are placed through `placeBetFn` (src/lib/bets.functions.ts), which recomputes each odd server-side before calling `place_bet`; never call the `place_bet` RPC from the client. Why: the displayed odd must equal the stored one.
- Schema changes ship as a numbered file in `sql/pending/` (already-run scripts live in `sql/executed/`, never re-run; order in `sql/README.md`) that the owner runs in their Supabase, plus a `CHANGES-v<n>.md`; bump `APP_VERSION`, `public/version.json` and `public/sw.js` together. Why: the owner deploys from a ZIP.

## Referral and install
- Referral links always use `SITE_URL` from `src/lib/site.ts`; the code comes from the `my_referrals` RPC and attribution from `claim_referral`. Why: codes must be unique per account and recorded server-side, never a client fallback.
- Gate deposit/withdraw entry with `shouldInviteInstall()` from `src/lib/install.ts`, never a raw standalone check. Why: installing the app is optional.

## Server and deployment
- Server code reads the database URL and public key through `supabaseServerEnv()` (src/lib/supabase-env.server.ts), server functions authenticate with `requireUser` (src/lib/user-auth-middleware.ts) and privileged work uses `supabaseAdminClient()` (src/lib/supabase-admin.server.ts); never read `process.env.SUPABASE_URL` directly or use the generated `requireSupabaseAuth` / `client.server`. Why: the owner's Worker has no SUPABASE_URL binding, which broke odds and coupons.
- Hosts ending in `.workers.dev` are redirected (301) to the canonical domain at the top of `src/server.ts` via `legacyRedirectTarget` (src/lib/canonical-host.ts). Why: the old free URL must lead to the purchased domain.
- `wrangler.toml` holds no secret and no project id. Why: secrets live in the Worker's settings.
- The version lives in src/lib/update.ts (`APP_VERSION`, `APP_BUILD`) and must match public/version.json and public/sw.js; src/test/version-sync.test.ts enforces it. Why: the app compares them to detect updates.
- The admin signs in only at /admin (form rendered by src/routes/_authenticated/route.tsx); /login never links to it. Why: owner request.

## Assistant, IA et Telegram
- Les règles et connaissances de l'assistant Foxy sont dans src/lib/assistant-rules.ts (un seul fichier) ; `/assistant` et `/api/ai/chat` l'utilisent, le navigateur ne peut pas les remplacer. Why: une règle = un endroit.
- Les clés IA sont appelées dans src/lib/assistant.server.ts (Groq, Gemini, AI_API_KEY, Lovable, Anthropic) : un fournisseur qui échoue ne bloque pas les suivants. Why: une clé neuve ou refusée ne doit pas couper l'assistant.
- Tout secret (clé IA, jeton Telegram) se lit avec `secret()` (src/lib/secrets.server.ts), jamais `process.env[...]` directement. Why: les valeurs collées avec espace, guillemets ou retour à la ligne sont refusées par les services.
- Les messages Telegram passent par `sendTelegram` (src/lib/telegram.server.ts) ; l'onglet admin « Diagnostic » teste l'IA et Telegram et affiche l'erreur exacte. Why: remplace les scripts .sh de test.
