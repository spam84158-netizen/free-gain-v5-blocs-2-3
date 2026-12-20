# v72 — 20 décembre 2026

## Photos et vidéos adaptées à la taille de l'application
- `BroadcastMedia.tsx` : toute photo/vidéo d'annonce reste entière, jamais plus large que son cadre, hauteur max = moitié de l'écran (suit « Taille de l'application » du Profil), proportions respectées, aucune découpe.
- La fenêtre « Mise à jour » utilise le même composant ; les fenêtres d'annonce et de mise à jour défilent si l'écran est petit ou très agrandi.
- Cumulatif avec v71 (cloche, Notifications, Communauté, cash-out 98 %, mise à jour obligatoire). SQL facultatif : `sql/pending/021-mise-a-jour.sql` (build minimum 72).

## Version 72
`update.ts`, `public/version.json`, `public/sw.js` en **v72-2026-12-20** : mise à jour chez tous les joueurs à l'ouverture.

## Vérifié / NON vérifié
Vérifié : syntaxe. NON vérifié : build, tests, rendu sur téléphone.
