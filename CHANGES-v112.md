# v112

## À faire dans cet ordre
1. Supabase → SQL Editor → exécuter `sql/pending/027-penalty-serveur.sql`.
2. Déployer la v112. (Sans l'étape 1, le penalty affiche « en cours de mise à jour ».)

## Changements
- Joueurs refaits et retouchés : corps d'un seul tenant, maillot, short et chaussettes avec de vrais ourlets, col, crampons, gants à doigts, visage et cheveux. Gardien agrandi pour mieux remplir la cage.
- Les joueurs sont modelés par petites tranches : le stade s'affiche tout de suite, sans figer le téléphone.
- Interface penalty refaite : paliers de gains, gain en cours, choix du tir, « Tirer » (cible au hasard), encaissement.
- Penalty joué par le serveur : mise, tirage, multiplicateur et gain. La série est gardée si on quitte la page.
- Verrou : un compte sans dépôt validé ni crédit ne peut plus augmenter son solde lui-même.
- Crédit administrateur inchangé.
- `sql/controle-retraits.sql` : à lancer avant de payer des retraits.

## Pas encore protégé
Les autres jeux du casino, le quiz, et le règlement des paris sportifs modifient toujours le solde depuis le téléphone.
Un compte qui a déjà reçu de l'argent peut donc encore falsifier son solde.
