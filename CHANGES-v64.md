# v64 — 20 décembre 2026

## 1. Pièce d'identité
- **Retraits et dépôts : plus aucune pièce demandée** (temporaire). Interrupteur unique : `KYC_FOR_WITHDRAWALS = false` dans `src/lib/rules.ts`.
- **La section « pièce d'identité » n'est pas supprimée** : elle reste obligatoire pour recevoir le bonus de 200 % (`KYC_FOR_BONUS`). Le formulaire s'affiche dans le Portefeuille, dans la carte « 200 % de bonus ».
- SQL 019 retire aussi le refus côté base (`withdrawal_before_insert`, `withdraw_kyc_10000`) et remet « En attente » les retraits qui attendaient une pièce.

## 2. Bonus de 200 % sur le 1er dépôt
- Parcours : créer le compte → confirmer la pièce d'identité → déposer dès 3 000 F → **200 % de bonus** après validation du dépôt.
- Petite page « 200 % de bonus » avant la création du compte (écran de connexion, une fois par session) : `BonusPromoSheet`.
- Le bonus arrive sur le **solde Bonus** (plus sur le solde disponible) : il se joue sur les jeux « bonus » du casino, les gains vont sur le solde disponible et se retirent.
- **Plus de bouton « Retirer » sur le bonus** : la notification de bonus propose « Jouer » ; la carte Bonus du Portefeuille propose « Jouer au casino ». Un retrait n'utilise plus que l'argent réel.
- SQL 019 : déclencheur `fg_welcome_bonus_200` (remplace le 15 % de 005 : 200 %, dès 3 000 F, pièce approuvée).

## 3. Capture de paiement et « payer »
- La capture d'écran et la référence sont obligatoires : le bouton reste grisé tant que l'une manque ; l'**aperçu de la capture** s'affiche avant l'envoi.
- **Jamais deux fois** : verrou immédiat sur « J'ai payé », sur les retraits et sur Wave ; verrou sur « Accepter/Refuser » dans l'administration ; SQL 019 refuse une même référence envoyée deux fois et empêche, côté base, de créditer deux fois le même dépôt, bonus ou recharge.

## 4. Annonces : photos et vidéos
- L'administration accepte les **vidéos** (mp4, webm, mov, 50 Mo max) en plus des photos (5 Mo). Les joueurs les lisent dans la fenêtre d'annonce, avec les commandes de lecture.
- SQL 019 autorise les vidéos dans le dossier `broadcast-media`.

## 5. « Petit groupe » (menu Groupe)
- Tous les joueurs y sont ajoutés d'office ; chacun peut **quitter** (et revenir).
- Les administrateurs écrivent en **anonyme** (signés « Petit groupe », jamais leur nom ; l'identité n'est lisible que par les administrateurs).
- **Badge bleu** certifié à côté du nom du groupe et sur les messages d'administration. Messages en direct (relève toutes les 6 s en secours).
- Accès : accueil (icône Groupe) et menu latéral.

## 6. Mise à jour
- À l'ouverture de l'application (après l'écran d'accueil), la mise à jour s'affiche comme une **notification de l'administrateur** : photo + message (réglés dans Administration → Annonces → « Notification de mise à jour ») + bouton « Faire la mise à jour ».
- Le bouton ouvre, **dans l'application**, une page blanche avec des nuages qui défilent, « Veuillez patienter » et un décompte de 0 à 100 %. La connexion est sauvegardée avant : **personne n'est déconnecté**. À 100 %, la nouvelle version se charge.

## Technique
Version 64 (update.ts, version.json, sw.js synchronisés). `src/routeTree.gen.ts` complété à la main avec `/groupe` (il est régénéré au build).
NON vérifié ici : `bun install && bun run test && bun run build` (pas de réseau) ; syntaxe contrôlée seulement.

À exécuter dans Supabase, dans l'ordre : `016`, `017`, `018` (si pas déjà faits) puis **`019-bonus-200-groupe-videos-maj.sql`**.
