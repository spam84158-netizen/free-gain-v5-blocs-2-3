# v100 — 22 décembre 2026

- Connexion : s'adapte à la taille choisie (70 à 130 %) et aux grands écrans ; le sapin ne passe plus sur le formulaire.
- Nouveau mot de passe : email + mot de passe voulu, puis code reçu par email.
- Inscription : numéro confirmé d'abord, puis email, Google ou GitHub.
- Ouverture du compte : 2 cases (conditions, confidentialité), date de naissance à défiler, nom, puis page de bienvenue
  (elle s'affichait auparavant par-dessus ces étapes).
- Si la fonction `claim_phone` est absente de la base, l'inscription n'est plus bloquée.

## À régler dans Supabase
1. Authentication → Email Templates → **Reset Password** : ajouter `Votre code : {{ .Token }}`.
2. SQL Editor : exécuter `sql/pending/026-numeros-et-identite.sql` s'il ne l'a pas été
   (sans lui, les étapes cases / naissance / nom sont sautées).

## Non vérifié
`bun run test` et `bun run build` (dépendances absentes). Écrans essayés avec une fausse base ; aucun email réel envoyé.
