# Scripts SQL Free Gain

## `sql/executed/` — NE PAS RELANCER
Scripts historiques déjà exécutés dans votre Supabase (PARIS, V10 à V37). Ils sont gardés pour mémoire uniquement.
Certains sont incomplets ou remplacés par des versions plus récentes : ne les rejouez pas.

## `sql/pending/` — À exécuter, dans cet ordre
Supabase → SQL Editor → coller le fichier → Run. Chaque script peut être relancé sans risque et ne supprime aucune donnée.

| Ordre | Fichier | Rôle | À vérifier dans la base avant |
|---|---|---|---|
| 1 | `001-generateur-cotes.sql` | Réglages du générateur de cotes, historique, contrôle des limites dans `place_bet` | `app_settings`, `wallet_state`, `wallet_credits`, `bets`, `is_admin()`, `log_action()` existent (V12, V27/V28) |
| 2 | `002-parrainage.sql` | Code de parrainage unique par compte, attribution du parrain, tableau de bord | `profiles`, `kyc_requests`, `wallet_credits` existent ; état réel de la table `referrals` (voir l'en-tête du script) |
| 3 | `003-retrait-minimum-2000.sql` | Retrait minimum à 2 000 F : réglage `limits.min_withdraw` et refus par la base des demandes de retrait de jeu inférieures à 2 000 F | `app_settings` et `withdrawals` existent (colonnes `amount`, `source`) |
| 4 | `004-kyc-10000.sql` | Pièce d'identité dès 10 000 F (retraits) : réglage et déclencheur | `app_settings` et `withdrawals` existent (colonnes `amount`, `status`, `extra_verification`) |
| 5 | `005-bonus-1er-depot-15.sql` | Bonus 1er dépôt = 15 % dès 5 000 F, compte vérifié ; bonus quotidien désactivé | `wallet_credits`, `deposits`, `profiles.welcome_bonus`, `kyc_requests` existent |
| 6 | `006-mise-a-jour-forcee.sql` | Build minimum exigé (le Worker refuse les paris, dépôts et assistance des anciennes versions ; la lecture reste possible) | `app_settings` existe |
| 7 | `007-bonus-quotidien-3-jours.sql` | Bonus quotidien 500 F, une seule fois tous les 3 jours (après 005) | `profiles.last_daily`, `wallet_credits` existent |
| 8 | `008-mission-paris.sql` | Mission « 3 paris » : 100 F de bonus, une fois tous les 3 jours, vérifiée par la base | `bets`, `wallet_credits`, `profiles` existent |
| 9 | `009-support-agents.sql` | Assistance : conversations, messages, agents humains (voir l'en-tête pour ajouter un agent) | `is_admin()`, `profiles` existent |
| 10 | `010-blocage-anciennes-versions.sql` | Retraits et jeux du casino refusés (HTTP 426) pour une version sous `min_build` ; l'app affiche alors « Mise à jour disponible » | 006, SQL-V24 (`wallet_commit`), `withdrawals` existent |
| 11 | `011-profil-modifiable.sql` | Le joueur peut changer son nom de profil et sa photo (fonction `update_my_profile`, rien d'autre n'est modifiable) | `profiles` existe |
| 12 | `012-kyc-envoi-photos.sql` | Envoi des photos de vérification d'identité | voir CHANGES-v58 |
| 13 | `013-equipe-support-complet.sql` | Équipe d'assistance complète : agents anonymes (nom au hasard), nommés par e-mail depuis l'admin | `is_admin()`, `profiles` existent |

Une fois un script exécuté avec succès, déplacez-le dans `sql/executed/`.

## Limite
Ces scripts ont été écrits à partir des fichiers du projet, sans accès à votre base : ils n'ont pas été exécutés ici.
Si une erreur cite une table ou une fonction absente, ne forcez pas : envoyez le message d'erreur.
- 014-free-gain-tv.sql — FREE GAIN TV : table tv_streams (catalogue des diffusions officielles) + réglage tv_config.
- 016-annonces-globales.sql — Annonces et messages de l'administrateur à tous les joueurs.
- 017-correctifs-admin-bannissement-pays.sql — Correctif « Marquer payé », e-mail des déposants, blocage des comptes bannis, numéros de plusieurs pays, annonces en temps réel. À exécuter après 016.
- 018-correctif-acceptation-depot.sql — Corrige « déjà traité » à l'acceptation d'un dépôt (bonus non éligible). À exécuter après 017.
- 019-bonus-200-groupe-videos-maj.sql — Bonus 200 % (dès 3 000 F, pièce approuvée), identité coupée pour les retraits, anti-doublon des dépôts, vidéos dans les annonces, Petit groupe, notification de mise à jour. À exécuter après 018.
- 020-groupe-membres.sql — Liste des membres de la Communauté (nom + photo, jamais l'e-mail). Facultatif : sans lui, seuls les membres fictifs sont listés. À exécuter après 019.
- 027-penalty-serveur.sql — Penalty joué par le serveur + verrou contre le solde inventé. À exécuter AVANT de déployer la v112. Testé sur PostgreSQL 16 avec des tables simulées.
