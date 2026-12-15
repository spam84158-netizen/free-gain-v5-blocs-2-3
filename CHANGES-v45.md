# Free Gain v45 — étape 2 (points 1 et 2)

## 1. Mise à jour « souple »
- À l'ouverture, le téléphone lit `/api/min-build`. Si son build est sous le minimum de la base, une page « Mise à jour disponible » apparaît avec deux boutons : **Mettre à jour** et **Plus tard**. Elle ne revient pas pendant la session.
- Si le joueur ne met pas à jour, la lecture reste possible (pages, matchs en direct) mais le Worker refuse les actions qui écrivent : paris, dépôt Wave, assistance IA, cotes (HTTP 426). Dans ce cas la page de mise à jour se réaffiche.
- Limite : les retraits et les jeux du casino passent directement par Supabase, pas par le Worker, donc ils ne sont pas bloqués par ce mécanisme.
- Pour exiger une version : `update public.app_settings set value = '{"build": 45}' where key = 'min_build';` (SQL 006 fixe 43 au départ : personne n'est bloqué tant que vous ne changez pas ce chiffre).

## 2. Bonus quotidien rare
- Remis sur l'accueil, 500 F, **une seule fois tous les 3 jours**, après une 1re recharge validée.
- Contrôle par la base (SQL 007) : la date est enregistrée de façon atomique, donc sortir et revenir, ou cliquer deux fois, ne paie qu'une fois. Le bouton affiche « Dans N j » au retour dans l'application.
- SQL à exécuter : 005, 006 puis 007.

## Version 45 (update.ts, version.json, sw.js).
- NON vérifié : `bun test` et la compilation TypeScript n'ont pas pu être lancés ici (pas de dépendances ni de réseau). Lancez `bun install && bun run test && bun run build` avant `npx wrangler deploy`.
