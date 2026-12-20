# v70 — 20 décembre 2026

## Membres fictifs dans la Communauté (nom + photo, jamais d'e-mail)
- Le groupe affiche maintenant **« N membres · voir la liste »** (vrais joueurs + 160 membres fictifs). Toucher ce texte ouvre la **liste des membres** : photo de profil + nom, rien d'autre. Aucun e-mail n'est lu ni affiché.
- Les membres fictifs ont chacun un nom (ex. « Koffi A. ») et un portrait dessiné de couleurs différentes ; ce sont toujours les mêmes à chaque ouverture. Ils restent TOUJOURS dans la liste ; la mention « fictif » n'apparaît que si la case de l'administration est cochée.
- Les messages du groupe montrent maintenant la **photo de profil** de leur auteur (logo pour les messages de l'administration, initiale si le joueur n'a pas de photo).
- Vrais joueurs dans la liste : fonction de base `group_members_list` (nom + photo seulement ; un nom contenant « @ » est remplacé par « Joueur »). **SQL à exécuter (facultatif) : `sql/pending/020-groupe-membres.sql`**, après 019. Sans lui, la liste montre seulement les membres fictifs et rien ne casse ; le nombre de membres compte les vrais joueurs comme avant.
- Fichiers : `src/lib/fiction-people.ts` (nouveau), `src/components/fg/GroupMembers.tsx` (nouveau), `src/routes/groupe.tsx`, `sql/pending/020-groupe-membres.sql`.
- Pas de messages écrits par les membres fictifs (ils sont présents dans la liste uniquement).

## Version 70
`update.ts`, `public/version.json`, `public/sw.js` en **v70-2026-12-20** : mise à jour chez tous les joueurs à l'ouverture.

## Vérifié / NON vérifié
Vérifié : syntaxe TypeScript. NON vérifié (pas de réseau ni de base) : build, tests, rendu, et le script 020 sur votre base.
