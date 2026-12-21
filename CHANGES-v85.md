# v85 — 21 décembre 2026
- Coupons réglés automatiquement (payé / perdu / remboursé) : `src/lib/settle.server.ts`, route `/api/settle`.
- Lancer `sql/pending/024-reglement-auto.sql` pour le passage toutes les 2 minutes.
- Corrigé : un coupon perdu puis payé ou remboursé par l'admin n'était pas crédité.
- Corrigé : encaissement (cashout) possible sur un coupon déjà réglé.
- Prolongations, tirs au but, matchs reportés ou annulés : à régler dans l'admin.
