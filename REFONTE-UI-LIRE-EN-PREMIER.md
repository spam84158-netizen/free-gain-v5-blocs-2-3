# Free Gain — première livraison UI/UX

Cette archive est une première refonte des sources v36. Elle conserve le produit, ses routes, son authentification, ses moteurs de jeu, ses règles financières et les connexions de services existantes. Elle ne remplace pas votre backend et ne contient aucune migration à exécuter.

## Changements

- Direction « Encre & Citron » : surfaces opaques, contrastes plus lisibles, contours renforcés et ombres courtes décalées.
- Accueil : titre et aigle, portefeuille dédié, actions dépôt/retrait, raccourcis tactiles et promotions avec pause.
- Casino : illustrations séparées des informations, cartes plus lisibles, deux colonnes sur téléphone et quatre sur ordinateur, état sans résultat.
- Connexion : présentation des étapes, formulaire et boutons Google/GitHub, mécanisme existant inchangé.
- Navigation : nom Free Gain visible, barre basse persistante, état actif, contrôles de solde et adaptation large.
- Administration : les 17 sections conservées, navigation latérale sur ordinateur et contrôles agrandis.
- Portefeuille, investissement, profil, promotions, parrainage, sports, matchs, coupons, gains du jour et pages légales : styles partagés, meilleure lisibilité et champs tactiles.
- Dialogues et tiroirs : surfaces opaques, contours, hauteur limitée et boutons de fermeture du ticket/assistant.
- Avertissement antiblanchiment statique et lisible ; activité simulée pouvant être mise en pause ; écran de lancement allégé.
- Aucune nouvelle bibliothèque ajoutée. Illustrations originales conservées.

## Contrôles effectués

- `bun run test --maxWorkers=2` : 48 tests réussis, dont les 47 tests d’origine.
- `tsgo --noEmit` : aucune erreur.
- `bun run build` : compilation de production réussie.
- Contrôles navigateur : connexion téléphone jusqu’au choix Google/GitHub, ouverture de l’accès administrateur, FAQ/conditions/confidentialité, accueil, recherche casino et état vide, sports, coupons, gains du jour, portefeuille, investissement, profil, promotions et parrainage.
- Ticket, assistant et fenêtre dépôt : ouverture/fermeture vérifiées.
- 17 sections administrateur : navigation vérifiée avec réponses réseau de test.
- Accueil : vérifié à 360 et 390 pixels ; présentation ordinateur à 1280 × 1800.
- Comparaison des sources : toutes les routes présentes, 12 moteurs inchangés, fichiers de règles/état financier/authentification/fonctions serveur et trois endpoints inchangés.

Les contrôles des pages privées ont utilisé des réponses réseau locales et un compte de test dans un navigateur isolé. Ces données de contrôle ne sont PAS incluses dans l’archive. Aucun paiement, aucune inscription réelle et aucune écriture sur votre base de production n’ont été réalisés.

## Installation

1. Sauvegarder votre application et vos données avant de remplacer les sources.
2. Restaurer vos fichiers d’environnement existants dans votre environnement sécurisé : ils ne sont volontairement pas inclus dans ce ZIP.
3. Installer les dépendances avec `bun install`.
4. Vérifier avec `bun run test --maxWorkers=2`, puis `bun run build`.
5. Utiliser votre procédure d’hébergement habituelle. La compilation principale a été vérifiée ; le mode `build:standalone` et le déploiement sur votre hébergement ne sont pas vérifiés ici.

Ne rejouez pas les scripts SQL : ils sont historiques, incomplets et certains contiennent des suppressions de données. Ils sont conservés uniquement pour préserver vos sources.

## Ce qui reste à vérifier chez vous

Connexion Google/GitHub et administrateur avec vos comptes, données et autorisations réelles, dépôts/retraits et webhook Wave, pièces d’identité, réglages des fournisseurs IA, matchs réels, installation Android et notifications. Les états contenant des données de production et les parties complètes des 12 moteurs n’ont pas été exercés ici.

## Limites préexistantes, non corrigées silencieusement

Le document AUDIT-AVANT-REFONTE.md détaille les divergences entre textes et règles, le code téléphonique automatique sans SMS, les exemples statiques de promotions/parrainage/tournoi et les risques financiers du calcul dans le navigateur. L’endpoint promotionnel et les soldes nécessitent une vérification de sécurité séparée avant une exploitation avec argent réel. Cette livraison améliore la présentation ; elle ne constitue pas une certification de sécurité ni une validation de toutes les fonctionnalités en production.
