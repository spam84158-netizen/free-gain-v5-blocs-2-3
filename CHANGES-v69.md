# v69 — 20 décembre 2026

## 1. Taille de l'application réglable (Mon compte)
- Nouvelle carte **« Taille de l'application »** juste sous « Volume des sons » : curseur de 70 % (tout plus petit) à 130 % (tout plus grand) par pas de 5, boutons **−** et **+**, et « Revenir à la taille normale (100 %) ».
- Le changement est immédiat, gardé sur l'appareil et réappliqué dès l'ouverture suivante (sans « saut » au chargement), y compris quand l'écran tourne.
- Téléphone / tablette : la largeur de la « fenêtre » (balise viewport) est modifiée, donc tout le site (textes, boutons, jeux) rétrécit ou grandit ensemble. Ordinateur : zoom de la page.
- Fichiers : `src/lib/ui-scale.ts` (nouveau), `src/routes/profile.tsx`, `src/routes/__root.tsx`.

## 2. Commentaires et joueurs fictifs : rien ne disparaît
- Précision confirmée dans le code : la case de l'administration ne règle que la petite MENTION « fictif ». Les commentaires fictifs et les joueurs fictifs du jeu d'avion restent TOUJOURS affichés, case cochée ou non. Le libellé de la case le dit maintenant en toutes lettres.

## Version 69
`update.ts`, `public/version.json`, `public/sw.js` en **v69-2026-12-20** : mise à jour chez tous les joueurs à l'ouverture. Aucun SQL.

## Vérifié / NON vérifié
Vérifié : syntaxe TypeScript. NON vérifié (pas de réseau, pas de téléphone) : build, tests, et le rendu réel de la taille sur Android/iPhone (la balise viewport modifiée à chaud est bien prise en compte par Chrome Android ; à contrôler sur iPhone). Si un téléphone ignore le réglage, le curseur n'a alors aucun effet mais ne casse rien.
