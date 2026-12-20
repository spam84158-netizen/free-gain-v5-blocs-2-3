# v65 — 20 décembre 2026

## 1. Capture du compte du joueur, créée par l'application à l'acceptation d'un dépôt
- Quand l'administrateur clique **« Accepter »** sur un dépôt, **l'application crée elle-même** l'image du compte du joueur : nom, e-mail, numéro, **solde après le dépôt** (et solde bonus), réseau, référence, montant envoyé, commission, montant crédité, destination (jeu, batterie ou investissement), date d'acceptation.
- **L'administrateur la reçoit tout de suite à l'écran** (« Capture du compte du joueur ») : bouton « Enregistrer l'image » et bouton « Partager » (WhatsApp, Telegram…). Le joueur n'a **rien à faire** et ne reçoit rien.
- L'image est gardée dans le dossier privé « proofs » de l'administrateur (jamais visible des joueurs). Elle se rouvre depuis l'onglet **Dépôts** (et depuis le détail d'un dépôt dans les notifications) avec le bouton **« Capture du compte »** sur tout dépôt accepté.
- Dépôt accepté avant cette version (ou par un autre compte administrateur) : l'image est refaite à la demande avec le **solde actuel**, et elle l'indique clairement.
- **La capture d'écran que le joueur envoie au dépôt n'est pas touchée** : elle reste obligatoire, avec la référence, et l'administrateur la voit toujours avec le bouton « Capture ».
- Aucun script SQL à exécuter. Aucune bibliothèque ajoutée (image dessinée dans le navigateur).
- Fichiers : `src/lib/account-capture.ts` (dessin), `src/components/fg/AccountCapture.tsx` (fenêtre), `src/routes/_authenticated/admin.tsx` (branchement), `src/test/account-capture.test.ts`.

## 2. Version 65
`update.ts`, `public/version.json` et `public/sw.js` sont synchronisés en **v65-2026-12-20** : à l'ouverture, chaque joueur reçoit la mise à jour (nouveau cache, rechargement automatique ; pendant une partie de casino, seulement le bandeau « mise à jour »). La connexion est sauvegardée avant : personne n'est déconnecté. Le réglage `min_build` de la base n'est pas modifié.

## Vérifié / NON vérifié
- Vérifié ici : le dessin de l'image dans un vrai navigateur (cas complet et cas « données manquantes »), la vérification TypeScript stricte du module de dessin et de la fenêtre, la syntaxe de `admin.tsx`.
- NON vérifié ici (pas de réseau ni de base) : `bun install && bun run test && bun run build`, et un vrai « Accepter » sur votre base (lecture du solde du joueur, enregistrement dans « proofs »). À essayer avec un petit dépôt de test après le déploiement.
