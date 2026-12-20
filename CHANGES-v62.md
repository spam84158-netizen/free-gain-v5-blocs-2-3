# v62 — 20 décembre 2026

- **Annonces** : les composants utilisaient le client Supabase typé, ce qui faisait échouer la vérification TypeScript (donc le déploiement). Ils passent maintenant par `db`.
- **Administration, « Marquer payé » / « Examiner »** : le message réel de l'erreur s'affiche (au lieu de « Action impossible »), la liste est rechargée, le bouton se verrouille pendant l'envoi. SQL 017 réécrit `admin_withdrawal_status`.
- **Bannissement** : un compte banni (`profiles.status = 'blocked'`) ne voit que la page « Compte banni » avec un bouton pour contacter l'assistance. Dépôts et retraits refusés aussi côté base (SQL 017).
- **Pays** : dépôts et retraits acceptent CI, Sénégal, Mali, Burkina Faso, Bénin, Togo, Cameroun, Guinée. Liste modifiable dans `src/lib/countries.ts`.
- **Onglet « Annonces »** dans l’administration (à côté de Dashboard). SQL 018 corrige l’acceptation des dépôts (faux « déjà traité »).
- **E-mail du déposant** visible dans les dépôts, retraits et notifications de l'administration.
- Banni : bouton « Se déconnecter » pour changer de compte, 3 comptes maximum par appareil.
- Version 63 (nouveau cache pour tous les joueurs).

À exécuter dans Supabase, dans l'ordre : `016-annonces-globales.sql` (si pas déjà fait) puis `017-correctifs-admin-bannissement-pays.sql`, puis `018-correctif-acceptation-depot.sql`.
