# Free Gain v44 — étape 1

- Bonus du 1er dépôt : 15 % du dépôt, dès 5 000 F, uniquement si la pièce d'identité est approuvée (`rules.ts`, PayFlow, test, SQL 005 qui applique la règle côté base).
- Retirés : bonus quotidien (accueil, page Promos, base), roue gratuite (page `/daily` : il ne reste que le quiz foot payant), cashback casino (jeu, vignettes). Les missions de la page Promos créditent encore un bonus côté téléphone : à traiter si tu veux les supprimer.
- Mise à jour obligatoire côté serveur : le Worker lit `min_build` dans `app_settings` (SQL 006), refuse les appels des anciens clients (HTTP 426) et le téléphone affiche l'écran « Mise à jour obligatoire ». Le build envoyé accompagne chaque appel.
- Version 44 (update.ts, version.json, sw.js).
- NON vérifié : `bun test` et la compilation TypeScript n'ont pas pu être lancés ici (pas de dépendances installées, pas d'accès réseau). Lance `bun install && bun run test && bun run build` avant `npx wrangler deploy`.
- SQL à exécuter : 005 puis 006 (après 001 à 004).
