# v71 — 20 décembre 2026

## 1. Bouton « Messages » : plus de bouton flottant
- Le gros bouton jaune « Messages » qui masquait la page (voir capture) est supprimé.
- **Cloche en haut** (à côté de l'icône TV) avec pastille rouge du nombre de non lus. Toucher la cloche ouvre « Notifications ».
- **Mon compte → Préférences & aide → Notifications** : même fenêtre, avec le nombre de non lus.
- Fichiers : `BroadcastCenter.tsx`, `AppShell.tsx`, `profile.tsx`, `src/lib/messages-bus.ts` (nouveau).

## 2. Photos coupées
- Photos et vidéos des annonces (et de la mise à jour) s'affichent maintenant en entier (`object-contain`, hauteur automatique, max 40–60 % de l'écran) : plus de découpe quand on agrandit l'application.

## 3. Communauté dans Mon compte
- Nouvelle ligne **Communauté** dans « Mon compte » (lien vers `/groupe`).

## 4. Cash-out réduit
- `src/lib/rules.ts` : le cash-out ne dépasse jamais **98 % de la mise** (avant : jusqu'à la moitié du gain potentiel). Taux modifiable : `CASHOUT_RATE`.

## 5. Mise à jour obligatoire
- À l'ouverture, si une nouvelle version existe, la fenêtre de mise à jour s'affiche **sans bouton « Plus tard »** : le joueur doit faire la mise à jour (page de décompte, connexion conservée).
- SQL facultatif `sql/pending/021-mise-a-jour.sql` : impose aussi le build 72 côté serveur.

## Version 71
`update.ts`, `public/version.json`, `public/sw.js` en **v71-2026-12-20** : la mise à jour apparaît chez tous les joueurs à l'ouverture.

## Vérifié / NON vérifié
Vérifié : relecture du code. NON vérifié (pas de réseau) : build, tests, rendu sur téléphone.
