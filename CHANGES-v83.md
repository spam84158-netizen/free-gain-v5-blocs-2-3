# v83 — 20 décembre 2026

## Barre de solde : seulement où l'on mise
Fichier : `src/components/fg/AppShell.tsx` (liste `BALANCE_PAGES`).
- **Affichée** : Accueil, Matchs et détail d'un match, Casino (liste et jeux).
- **Masquée partout ailleurs** : Portefeuille, Profil, Investissement (ces pages ont déjà leur propre carte de solde), Mes coupons, Vérification, TV,
  Communauté, Promotions, Parrainage, Quiz, Modification du profil, Assistance, Administration.
- Le bouton rouge « Dépôt », la TV et la cloche restent sur toutes les pages. Pour changer : modifier `BALANCE_PAGES`.

## Version 83
`update.ts`, `public/version.json`, `public/sw.js` en **v83-2026-12-20** (build 83). Reprend tout le contenu de la v82 (voir `CHANGES-v82.md` :
3 intros, notifications push, mise à jour obligatoire). Le SQL d'imposition de version est maintenant `sql/pending/023-imposer-v84.sql`.

## Vérifié / NON vérifié
Vérifié : syntaxe, cohérence des 3 numéros de version. NON vérifié : compilation, tests, affichage sur téléphone.
