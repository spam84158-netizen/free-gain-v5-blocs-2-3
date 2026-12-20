# v80 — 20 décembre 2026

## 1) La page de mise à jour s'affiche enfin chez tout le monde
Cause trouvée : les pages viennent toujours du réseau. Un joueur qui rouvre l'application après une livraison charge DIRECTEMENT la nouvelle version ;
`version.json` (serveur) était alors égal au code chargé et l'ancien contrôle ne proposait rien. La page n'apparaissait que chez ceux qui avaient l'application
déjà ouverte pendant la livraison.
- Maintenant, **chaque appareil déjà utilisé voit la page « Mise à jour disponible » une fois par version** (texte par défaut si l'admin n'a rien écrit), puis la page avec les nuages et le décompte, puis rechargement. Connexion conservée.
- Un appareil neuf (première ouverture) n'est pas dérangé. Une fois la mise à jour faite, elle n'est plus jamais redemandée pour cette version.
- Si `/version.json` est illisible, la page s'affiche quand même ; seul le « hors ligne » complet attend la connexion.
- Fichier : `src/lib/version-guard.ts`.

## 2) Le texte de mise à jour va aussi dans les annonces
- Administration → Annonces → « Notification de mise à jour » : en enregistrant, le même titre / message / photo est **publié automatiquement comme annonce** (cloche des joueurs + liste « Publications récentes »).
- Enregistrer à nouveau remplace l'annonce de mise à jour précédente (pas de doublons depuis cet appareil). Champs vides : pas d'annonce, la page de mise à jour garde le texte par défaut.
- Fichier : `src/components/fg/BroadcastAdmin.tsx`.

## 3) Le solde apparaît sur plus d'écrans
- Pages **Aide, Conditions, Confidentialité** : un joueur connecté garde maintenant l'en-tête (solde cliquable Déposer / Retirer) et la barre du bas. Les visiteurs non connectés ne changent pas.
- **Dépôt et retrait** (plein écran) : le solde est affiché en haut, entre Retour et Fermer.
- Déjà présent : toutes les pages du site (en-tête) et chaque jeu du casino. Non modifié : l'écran plein écran de l'Assistance, la connexion et la réinitialisation du mot de passe.
- Fichiers : `src/components/fg/AppShell.tsx`, `src/components/fg/PayFlow.tsx`.

## Version 80
`update.ts`, `public/version.json`, `public/sw.js` en **v80-2026-12-20** (build 80).

## Vérifié / NON vérifié
Vérifié : syntaxe, cohérence des 3 numéros de version. NON vérifié : build, tests, affichage sur téléphone, publication réelle de l'annonce (dépend de la table `broadcasts` et de ses droits côté base).
