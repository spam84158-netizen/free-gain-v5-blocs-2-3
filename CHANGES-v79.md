# v79 — 20 décembre 2026

## Écran « Bon retour » : 10 secondes, nouveaux sons
- Les 10 anciens sons (`public/sounds/intro/intro-1…10.mp3`) sont supprimés. Ils sont remplacés par les 3 morceaux envoyés : `intro-1.mp3`, `intro-2.mp3`, `intro-3.mp3`.
- Chaque son dure maintenant **10 s** (extrait le plus fort du morceau, volume égal aux anciens : -16 LUFS). Un son différent à chaque ouverture, jamais le même deux fois de suite.
- L'écran « Bon retour » dure **10 s** (compte à rebours 10 → 1) au lieu de 7 s : `SHOW_SECS` dans `LaunchScreen.tsx`.
- La page de mise à jour attend la fin de l'intro de 10 s (avant, son repli à 6 s l'aurait fait passer par-dessus). Si l'intro n'est pas affichée, elle apparaît tout de suite au lieu d'attendre.
- Détail des extraits : `public/sounds/intro/COMMENT-NOMMER-LES-SONS.md`.

## Version 79
`update.ts`, `public/version.json`, `public/sw.js` en **v79-2026-12-20** (build 79) : la page de mise à jour part chez tous les appareils en v78 ou avant.

## Vérifié / NON vérifié
Vérifié : syntaxe, cohérence des 3 numéros de version, durée (10 s) et volume des 3 fichiers. NON vérifié : build, tests, écoute sur téléphone.
