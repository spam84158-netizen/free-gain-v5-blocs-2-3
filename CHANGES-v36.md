# Free Gain v36 — corrections

## Jeux (résultats réels, retours conformes à l'annonce)
- Mines : suppression de la règle cachée qui transformait une case sûre en bombe après le 1er clic (40 %). Les bombes sont tirées une fois au départ. Retour 97 %.
- Slots : retour réel ~17 % -> 96 % (tableau de gains et lignes à 2 symboles revus).
- Lucky Wheel : retour réel 144 % -> 96 % (20 cases).
- Fox Tower : multiplicateur recalculé (96 % à chaque étage, avant 78 % à l'étage 8).
- Lion Jump : chances de réussite par flaque affichées, retour 96 % (avant ~30 %).
- Plinko : 98,9 % -> 96,4 %.
- Catalogue (games.ts) : RTP affichés alignés sur les calculs.

## Son / prélèvements après avoir quitté un jeu
- Cause : les relances automatiques (Dice, Coin, Wheel, Plinko, Roulette, Lion Jump) continuaient après la sortie de la page : mises débitées + sons.
- Maintenant : minuteries liées à la page (src/lib/use-timers.ts), coupure de tous les sons à la sortie (stopAllSfx), boucle de vol du Crash arrêtée.
- Quitter en pleine partie : le gain acquis est encaissé (ou la mise rendue si rien n'a encore été joué), plus de mise perdue en silence.
- Changer de jeu repart d'un état neuf.

## Navigation / lourdeur
- Version du code (v21) différente de version.json (v34) : à chaque session, caches vidés + rechargement + bandeau « mise à jour » permanent. Les deux sont maintenant v36.
- Plus de rechargement automatique de version pendant une partie.
- « Recharger » (solde insuffisant), Retour et pages FAQ/CGU/Confidentialité : navigation interne, sans recharger la page.
- Retour arrière : la position de défilement est retrouvée (le scroll forcé en haut est retiré).
- Écran de lancement : 0,9 s au lieu de 1,5 s, 12 flocons au lieu de 34, plus seulement après 30 min d'absence (avant 2 min).

## Données de démonstration
- Retraits/dépôts récents, activité, avis et joueurs du Crash : étiquetés « Simulation / exemples fictifs ».

## Limites connues
- Le tirage des jeux se fait toujours dans le navigateur et le solde est envoyé au serveur par wallet_commit. Pour de l'argent réel, il faut des tirages côté serveur (fonctions SQL), à faire avec le schéma Supabase complet (seuls 2 petits fichiers SQL sont dans l'archive).
- Non compilé ici (pas de réseau) : vérifier avec `bun run build` et `bun run test`.
