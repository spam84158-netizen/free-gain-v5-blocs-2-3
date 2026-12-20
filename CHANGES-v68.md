# v68 — 20 décembre 2026

## Mots « fictif » / « démo » : masqués, avec une case dans l'administration
- Les petites mentions « fictif » (sur les commentaires et dans le flux « En direct » du jeu d'avion) ne s'affichent plus. La phrase « aucune rencontre fictive… » de la page Sports et les mots « Aperçu de démonstration » (connexion non branchée) sont supprimés pour de bon.
- **Administration → Commentaires** (et **Réglages → Commentaires**) : nouvelle case **« Afficher les mots « fictif » / « démo » »**.
  - Décochée (état par défaut) : les mots disparaissent chez tous les joueurs.
  - Cochée : les mentions « fictif » réapparaissent.
  - Dans les deux cas, les commentaires et les joueurs fictifs RESTENT affichés : seule la mention change.
- Enregistrée dans le réglage existant `comments` (champ `show_fiction_labels`) : aucun SQL à exécuter. Tant que la case n'a jamais été touchée, c'est « masqué ».
- Pour que la valeur par défaut soit « affiché » : `src/lib/settings.ts`, `show_fiction_labels: false` → `true`.
- Fichiers : `settings.ts`, `Reviews.tsx`, `CrashCrowd.tsx`, `sports.tsx`, `login.tsx`, `_authenticated/route.tsx`, `_authenticated/admin.tsx`.

## Version 68
`update.ts`, `public/version.json`, `public/sw.js` en **v68-2026-12-20** : mise à jour chez tous les joueurs à l'ouverture.

## Vérifié / NON vérifié
Vérifié : syntaxe TypeScript. NON vérifié (pas de réseau) : `bun install && bun run test && bun run build`, et l'enregistrement de la case sur votre base (utilise l'RPC `admin_set_setting` déjà employée par les autres cases).
