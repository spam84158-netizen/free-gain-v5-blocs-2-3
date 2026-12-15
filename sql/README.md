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
| 3 | `003-role-agent.sql` | Ajoute le rôle « agent » (support). À lancer seul, avant 004 | le type `app_role` existe |
| 4 | `004-assistance.sql` | Tickets d'assistance, messages, relais vers un agent, agents anonymes, gestion des agents | `profiles`, `is_admin()`, `log_action()` existent |

Une fois un script exécuté avec succès, déplacez-le dans `sql/executed/`.

## Limite
Ces scripts ont été écrits à partir des fichiers du projet, sans accès à votre base : ils n'ont pas été exécutés ici.
Si une erreur cite une table ou une fonction absente, ne forcez pas : envoyez le message d'erreur.
