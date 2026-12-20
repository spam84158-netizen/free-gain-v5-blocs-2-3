# v77 — 20 décembre 2026

## Nouveau nom : Christmas Free Gain
- Le nom « Free Gain » devient « Christmas Free Gain » dans l'application : titres des pages, écran de démarrage, connexion, menu, notifications, installation sur l'écran d'accueil (manifest), textes des pages (FAQ, conditions…), assistant.
- Le logo en texte affiche « CHRISTMAS » au-dessus de « FREEGAIN ».
- « Free Gain TV » garde son nom.

## Nouveau logo
- L'aigle au bonnet de Noël remplace l'ancien logo partout : `public/logo.webp`, icônes `icon-192.png` / `icon-512.png`, `apple-touch-icon.png`, `favicon.ico`, et l'emblème de l'écran de démarrage (`src/assets/hero-fox.webp`).
- Les navigateurs gardent parfois l'ancienne icône : réinstaller le raccourci sur l'écran d'accueil si besoin.

## En-tête et accueil
- Le solde est remis dans l'en-tête (avec l'œil pour le masquer), à côté de la cloche et de l'icône TV.
- La carte « Mon solde » de la première page est supprimée. Les boutons Déposer / Retirer restent.

## Version 77
`update.ts`, `public/version.json`, `public/sw.js` en **v77-2026-12-20**.

## Vérifié / NON vérifié
Vérifié : syntaxe, cohérence des 3 numéros de version. NON vérifié : build, tests, rendu sur téléphone.
