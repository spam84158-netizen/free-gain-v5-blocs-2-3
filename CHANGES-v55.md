# Free Gain v55 — jeux d'avion : étapes 1 et 2

## Étape 1 — mise en page compacte (src/components/games/Crash.tsx)
- Scène plus basse (16/9 au lieu de 4/3) : l'avion qui décolle et monte, les deux mises et la relance se voient en même temps.
- Mise 1 et Mise 2 toujours côte à côte, version compacte (champ, ½ / x2 / +500 / Max, retrait auto, bouton).
- Relance automatique : une case « Relance auto » (marche / arrêt) + un bouton réglages (parties, budget, pertes, objectif). Phrase explicative supprimée.
- L'avion est maintenant visible posé sur la piste pendant le compte à rebours, puis décolle depuis ce point.

## Étape 2 — silhouettes
- Pendant le compte à rebours, 6 silhouettes marchent sur la piste et montent dans l'appareil par une petite passerelle.

## Technique
- StakePanel.tsx : `StakeInput` et `ActionButton` acceptent `compact` (les autres jeux ne changent pas).
- styles.css : animations `board` et `pbob`.

## Étape 3 — sons du jeu d'avion
- Pendant le vol : battement (tick.mp3) qui s'accélère quand l'avion monte ; coupé à l'encaissement final / à la sortie de la page.
- Explosion (crash.mp3) quand l'appareil explose, son d'encaissement (cashout.mp3) à chaque retrait.
- Compte à rebours : un tick pour les 3 dernières secondes avant le décollage.
- Sons pris uniquement dans public/sounds (aucun son fabriqué).

## Étape 4 — sons de tous les jeux (sons de public/sounds uniquement)
- Plinko : tick à chaque clou touché par la bille, puis son de résultat (gain / petit retour / perte).
- Slots : son de départ, ticks pendant que les rouleaux tournent, son de résultat.
- Mines : départ, case sûre, explosion (crash.mp3) sur une bombe, encaissement.
- Tower : départ, étage réussi, piège, sommet, encaissement.
- Dice : tick au lancer (gain/perte déjà sonores).
- Lucky Wheel : tics qui ralentissent jusqu'à l'arrêt de la roue.
- Roulette : tics de la bille pendant le tour.
- Penalty : son au tir, son quand c'est arrêté / à côté, encaissement.
- Coin, HiLo, LionJump : déjà sonores, inchangés.

## Étape 5 — joueurs fictifs (jeux d'avion / fusée)
- Nouveau composant src/components/games/CrashCrowd.tsx, affiché sous les mises.
- En-tête : « En direct » avec une petite étiquette discrète « fictif », et à droite le nombre de joueurs en ligne (qui bouge chaque seconde).
- À chaque tour, jusqu'à 45 joueurs fictifs (nom masqué, mise variable) arrivent en quelques secondes ; en vol ils s'arrêtent chacun à leur cote (« Arrêté x1.84 · +gain »), au crash ceux encore en vol « Perdu x2.31 ».
- Aucun code de mise n'est affiché.

## Commentaires fictifs (src/components/fg/Reviews.tsx)
- Environ 150 commentaires fictifs sur les 30 derniers jours (4 à 7 par jour), chacun avec la petite étiquette « fictif » et sa date (Aujourd'hui, Hier, Il y a 3 j…).
- Chaque jour de nouveaux commentaires apparaissent automatiquement (générés à partir de la date, sans base de données) ; les plus récents en premier, 40 affichés.
- Les vrais avis des joueurs restent mélangés par date, sans étiquette.

## Nouveau logo : l'aigle couronné
- Image recadrée en carré (tête + couronne) et réduite : public/logo.webp (192 px, ~8 Ko) utilisé par le composant Logo (menu, en-tête, connexion).
- Icônes régénérées : favicon.ico, apple-touch-icon.png (180), icon-192.png, icon-512.png (installation de l'application).
- src/assets/hero-fox.webp remplacé (écran de lancement, installation, assistant).

## Mise à jour : plus de demande à chaque entrée
- Quand le joueur appuie sur « Mettre à jour », la mise à jour concernée (version du serveur ou build minimum) est notée sur son appareil (localStorage « fg-update-done »).
- Tant que le serveur ne publie pas une nouvelle version ou un nouveau minimum, ni le bandeau ni l'écran « Mise à jour disponible » ne reviennent, même après avoir fermé et rouvert l'application.
- Une vraie nouvelle mise à jour s'affiche normalement. Un refus du serveur (426) réaffiche toujours l'écran.
- Version passée en v55 (update.ts, version.json, sw.js synchronisés) : les joueurs actuels verront la mise à jour une seule fois.
