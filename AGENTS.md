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
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Demo state (balance, bet slip, bets, transactions) lives in `src/lib/store.tsx` (localStorage) so the app runs with no backend; swap to a server later behind the same API.
- Business limits (min deposit/withdraw/stake, referral reward, insurance) live in `src/lib/rules.ts` and are covered by `src/test/rules.test.ts`.
- The AI assistant calls Claude through a server function (`src/lib/assistant.functions.ts`) and falls back to `src/lib/assistant-local.ts` when the server is unreachable.
- Each casino game is one component in `src/components/games/`, registered in `src/lib/games.ts` and mapped in `src/routes/casino.$slug.tsx`.
- Football fixtures/scores/1X2 odds come from ESPN's public scoreboard via `src/lib/live.functions.ts` (needs a browser User-Agent); `useMatches()` falls back to demo fixtures in `src/lib/sports.ts` so the app works offline.
- ESPN scoreboard is called once per day (`dates=YYYYMMDD`); a date range returns 400 and empties the match list.
- Payment brand marks live in `src/components/fg/PayLogo.tsx` (brand colours allowed there only).

## Platform overhaul rules (migration 0001)
- Admin access is decided only by `public.is_admin()` (official email, confirmed) — never by a profile field or client check.
- Business rules live in `src/lib/rules.ts` and are mirrored in SQL triggers; change both together and keep `src/test/rules.test.ts` in sync.
- Deposits are credited only through `admin_review` (pending → approved once), so a deposit can never be credited twice.
- Withdrawals up to 3 000 F normally need no ID. An attempt above 3 000 F sets the server-side verification flag immediately; until KYC is approved, block every later withdrawal, including small ones, and never reset the flag automatically.
- Tables added in 0001 are accessed through `src/lib/db.ts` (untyped) until Supabase types are regenerated.
- Game outcomes use fixed published probabilities (RTP), independent of a player's history; finished rounds go to `game_rounds` via `recordRound`.
- Amounts are integer FCFA; display them with `<Amount>` so they stay on one line.
- Deposit (15 %) and withdrawal (20 % from 3 000 F) commissions live in `src/lib/rules.ts` and are mirrored by `deposit_fee`/`withdraw_fee` triggers; deposits credit `net` once on approval.
- Receiving accounts per network are the `accounts` app setting (admin-edited); deposit/withdraw UI is the step flow in `src/components/fg/PayFlow.tsx`.
- Game sounds are synthesised in `src/lib/sfx.ts` (no audio files); store debit/credit/lose trigger play/win/lose sounds.
- AI assistant uses any OpenAI-compatible API when `AI_API_KEY` (+ optional `AI_BASE_URL`, `AI_MODEL`) is set, else the Lovable gateway, else the local fallback — so it runs on any host.
- Wave deposits use Wave Business Checkout (`src/lib/wave.functions.ts`, secret `WAVE_API_KEY`); `/api/public/wave-webhook` verifies `WAVE_WEBHOOK_SECRET` and credits only via `wave_confirm_deposit` (service role, pending → approved once). Other networks keep the manual proof flow until an aggregator is added.
- Per-title look (slot symbols, mine icons, skies, kits, scenes) lives in `src/lib/game-themes.ts`, read via the `GameSlug` context; it never changes odds, so variants stay on the shared engine and RTP.
- Sign-in offers email/password (with reset at `/reset-password`), Google with `prompt: select_account` so any Google account can be chosen, and Apple.

- Bets are placed only through the `place_bet` RPC (SQL-V14.sql), which requires an approved deposit/admin credit and enough server balance and debits it; never re-grant direct inserts on `bets`. Why: players were creating coupons without money.
- Admin can refuse a coupon at any status (cancelled, no payout; a credited win is clawed back server-side); finished coupons are settled by admin with Payer/Perdu (SQL-V23.sql). Admins get no automatic balance top-up. Why: user rules.
