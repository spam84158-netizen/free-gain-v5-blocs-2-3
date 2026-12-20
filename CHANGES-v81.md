# v81 — 20 décembre 2026

## Solde : on enlève ce que la v80 avait ajouté, et on retire un doublon
Tu demandais **pourquoi le solde apparaît partout** ; la v80 en avait ajouté encore. Corrigé :
- **Annulé** : l'en-tête avec solde sur Aide / Conditions / Confidentialité pour un joueur connecté (ces pages redeviennent comme avant).
- **Annulé** : la pastille « Solde » en haut du dépôt / retrait.
- **Retiré** : la pastille « Solde » dans la fiche de chaque jeu du casino (elle répétait le solde de l'en-tête, juste au-dessus).
- Fichiers : `src/components/fg/AppShell.tsx`, `src/components/fg/PayFlow.tsx`, `src/routes/casino.$slug.tsx`.

Le solde reste affiché à : l'en-tête (toucher = Déposer / Retirer), la page Portefeuille (carte « Solde total »), la ligne « Portefeuille » du Profil, la mention du solde dans Investissement et « Solde disponible » à l'étape retrait.

## Version 81
`update.ts`, `public/version.json`, `public/sw.js` en **v81-2026-12-20** (build 81). Les changements de la v80 (page de mise à jour chez tous, texte de mise à jour publié dans les annonces) sont conservés.

## Vérifié / NON vérifié
Vérifié : syntaxe, cohérence des 3 numéros de version. NON vérifié : build, tests, affichage sur téléphone.
