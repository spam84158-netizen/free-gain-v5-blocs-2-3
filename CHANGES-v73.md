# v73 — 20 décembre 2026

## Correctif : la page de mise à jour s'affiche vraiment chez tous
- Avant : quand une nouvelle version était publiée, `src/lib/version-guard.ts` rechargeait l'application EN SILENCE (sans montrer la page de mise à jour, sauf si l'ancienne version revenait).
- Maintenant : dès que `/version.json` annonce une autre version, la page de mise à jour obligatoire (décompte 0-100 %, sans « Plus tard ») s'affiche à l'ouverture. Elle sauvegarde la connexion, vide les anciens fichiers puis recharge.
- Cumulatif avec v71 et v72. SQL facultatif : `sql/pending/021-mise-a-jour.sql` (build minimum 73).

## Version 73
`update.ts`, `public/version.json`, `public/sw.js` en **v73-2026-12-20**.

## Vérifié / NON vérifié
Vérifié : syntaxe, cohérence des 3 numéros de version. NON vérifié : build, tests, rendu sur téléphone.
