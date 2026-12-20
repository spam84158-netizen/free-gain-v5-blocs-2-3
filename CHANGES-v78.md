# v78 — 20 décembre 2026

## Solde cliquable façon 1xBet : Déposer / Retirer
- Toucher le solde dans l'en-tête ouvre un petit panneau : montant du solde (œil pour le masquer / afficher), boutons **Déposer** et **Retirer**, et « Portefeuille et historique ».
- Le solde garde sa place dans l'en-tête, à côté de la TV et de la cloche : rien n'est enlevé, tout reste à un toucher.
- Retirer est maintenant accessible sur **tous** les téléphones. L'ancienne petite icône Retirer de l'en-tête n'apparaissait qu'au-dessus de 420 px de large ; elle est remplacée par le bouton du panneau.
- Le bouton rouge « Dépôt » de l'en-tête reste. Les boutons Déposer / Retirer de l'accueil restent.
- Si l'installation de l'application est demandée, elle passe d'abord (même règle qu'avant) depuis le panneau.
- Fichiers : `src/components/fg/BalanceMenu.tsx` (nouveau), `src/components/fg/AppShell.tsx`.

## Version 78 (page de mise à jour)
`src/lib/update.ts`, `public/version.json`, `public/sw.js` en **v78-2026-12-20** (build 78).
La page est aussi affichée chez les comptes bannis (avant, ils ne voyaient que l'écran de bannissement).
Au déploiement, chaque appareil encore en v77 ou avant voit la page « Mise à jour disponible » (obligatoire, décompte 0 → 100 %), puis l'application recharge, connexion conservée.

## Vérifié / NON vérifié
Vérifié : syntaxe, cohérence des 3 numéros de version. NON vérifié : build, tests, rendu sur téléphone, affichage de la page de mise à jour chez de vrais utilisateurs (impossible à tester ici).
