# Blocs 2 et 3 — ce qui a été fait, ce qu'il faut configurer

Le projet existant a été conservé (aucune page, jeu ni méthode de connexion supprimé). Beaucoup de choses du cahier des charges
existaient déjà ; ce document dit précisément **ce qui était déjà là** et **ce qui a été ajouté**.

## À FAIRE AVANT DE DÉPLOYER (dans cet ordre)

1. **Supabase → SQL Editor** : exécuter `drizzle/migrations/0007_configurable_fees_admin_credit.sql`
   (après 0000 → 0006). Sans elle : les frais restent à 15 % / 20 %, l'onglet « Frais » ne s'enregistre pas,
   et les crédits ne sont pas protégés au niveau base contre le double crédit.
2. **Admin → Paramètres → Comptes de réception** : saisir VOS vrais numéros Wave, MTN Mobile Money, Orange Money
   (champs vides par défaut — aucun faux numéro dans le code).
3. **Supabase → Authentication → URL Configuration** : *Site URL* = l'adresse de votre site Cloudflare ;
   *Redirect URLs* : ajouter `https://VOTRE-DOMAINE/reset-password`.
4. **E-mails (mot de passe oublié, confirmation)** : Supabase envoie les e-mails avec son SMTP intégré, gratuit mais
   limité à quelques e-mails par heure. Pour un vrai usage, brancher un SMTP gratuit (Brevo, Resend…) dans
   Supabase → Authentication → SMTP Settings. Rien n'est inventé dans le code : c'est une configuration à faire chez vous.

## Bloc 2

| Point | État |
|---|---|
| 50 commentaires fictifs | **Ajouté** : `src/lib/demo-reviews.ts` — 50 noms différents, 50 textes différents, notes 1 à 5 mélangées (6×1★, 7×2★, 9×3★, 14×4★, 14×5★). Chaque carte porte « Exemple fictif » + bandeau explicatif. Désactivable : Admin → Paramètres → Commentaires. |
| Joueurs fictifs (50 à 100) | **Ajouté** : pool fixe de 80 joueurs (`src/lib/sim-names.ts`). Chaque jeu en tire un sous-ensemble différent (`tilePlayers`). Chaque carte de jeu affiche une ligne d'activité propre (mention « fictif » au survol/titre). Le fil « Activité en direct » n'utilise jamais un nom vu dans les 25 derniers événements, avec mises, gains (= mise × multiplicateur, cohérent), pertes et un code de partie. Toujours étiqueté « Joueurs fictifs · démonstration ». |
| Créditer depuis l'admin | **Ajouté** : onglet **Créditer** (recherche par e-mail → montant → confirmation explicite → historique avec montant, date, e-mail du compte et administrateur). La recherche par e-mail/nom a aussi été ajoutée à l'onglet Utilisateurs. Le crédit passe par `admin_credit` (serveur, réservé à l'admin, montant borné). |
| Mot de passe oublié | **Existait** (lien « Mot de passe oublié ? » → e-mail Supabase). **Amélioré** : la page `/reset-password` attend la session du lien, affiche « lien invalide/expiré » au lieu d'échouer en silence, et demande la confirmation du mot de passe. |

## Bloc 3

| Point | État |
|---|---|
| Dépôt Wave / MTN / Orange | **Existait** (PayFlow : choix du réseau, numéro, montant, capture, demande « en attente »). Wave peut aussi passer par Wave Checkout si `WAVE_API_KEY` est renseignée. |
| Numéros configurables | **Existait** (Admin → Paramètres → Comptes de réception). Moov et Celpaid restent présents (non supprimés). |
| Frais en % ou fixe | **Ajouté** : Admin → Paramètres → « Frais de dépôt et de retrait ». Le serveur recalcule toujours (`deposit_fee` / `withdraw_fee` lisent le réglage). Valeurs par défaut = comportement précédent (15 % dépôt, 20 % retrait dès 3 000 F). L'écran joueur affiche montant, frais, net (libellés dynamiques). |
| Validation admin des dépôts | **Existait** : jamais de crédit automatique ; `admin_review` ne passe que `pending → approved` une fois. **Renforcé** (0007) : chaque crédit porte `source_id` + index unique → un dépôt ne peut techniquement pas être crédité deux fois. |
| Retraits (statuts, refus, remboursement) | **Existait** : en attente / en vérification / approuvé / payé / refusé ; refus = remboursement unique. |
| Historique | `activity_log` (actions admin avec date + acteur), `deposits`, `withdrawals`, `wallet_credits` (+ `created_by`). |
| Captures protégées | **Existait** : bucket privé `proofs`, lecture réservée au propriétaire ou à l'admin (URL signée 10 min). |

## ⚠️ Limite importante à connaître (non corrigée, volontairement signalée)

Le **solde de jeu est stocké dans le navigateur** (`src/lib/store.tsx`, localStorage, départ à 0 F),
et les jeux sont calculés côté navigateur. Conséquences :

- Le retrait est **débité côté navigateur** après l'enregistrement de la demande ; le serveur ne peut pas vérifier que le
  solde annoncé est réel. Un utilisateur technique pourrait modifier son solde local puis demander un retrait.
- Les montants de frais, le statut et les crédits (dépôts, refunds, crédits admin) sont eux bien calculés/validés côté serveur.
- L'administrateur reste le dernier contrôle : il paie à la main, donc ne doit **jamais payer sans avoir vérifié** que
  le joueur a réellement déposé/gagné.

La vraie correction (solde serveur + jeux réglés côté serveur, réservation du montant en base) est un chantier à part
entière : à faire en priorité avant un usage avec de l'argent réel.

Autre point : l'onglet détail utilisateur (admin) interroge des tables `wallets` / `transactions` qui n'existent dans aucune
migration ; ces lignes restent vides (sans conséquence, mais à nettoyer ou à créer).

## Tests
Les tests unitaires (`npm test` / `bun test`) ont été complétés (frais fixes, pool de joueurs, cohérence des événements).
**Je n'ai pas pu lancer `build` ni `vitest` ici** (pas d'accès réseau pour installer les dépendances). Les fichiers modifiés
ont été vérifiés pour la syntaxe avec `tsc`, et la logique pure (frais, joueurs, événements) a été exécutée directement.
Merci de lancer `bun install && bun run build && bun run test` avant de déployer.
