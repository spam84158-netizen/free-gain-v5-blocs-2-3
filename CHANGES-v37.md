# Free Gain v37 — finition, couleurs, Noël, tous téléphones

Aucune règle métier, aucun calcul financier, aucune route, aucune dépendance et aucune configuration (Supabase, Cloudflare, variables d'environnement) n'a été modifiée. Aucun script SQL à exécuter.

## Couleurs de l'application
- Cinq couleurs au choix dans Profil → « Couleur de l'application » : noir (par défaut), blanc, bleu, vert, jaune. Le choix est gardé sur l'appareil et appliqué avant le premier affichage.
- Correction de fond des éléments invisibles : les contours et ombres suivent maintenant la couleur choisie (`border-edge`, `--edge`, `--edge-shadow`), et le texte reste lisible sur chaque surface (blocs jaunes/verts/crème toujours en texte foncé, blocs noirs/rouges/bleus toujours en texte clair).
- La barre du navigateur (theme-color) suit la couleur choisie.

## Noël
- Neige légère sur toute l'application et guirlande sous l'en-tête, du 1er décembre au 6 janvier, puis retrait automatique. Désactivées si le téléphone demande « réduire les animations ».

## Introduction cinématique
- Nouvel écran d'entrée plein écran (noir, rouge, jaune, or) : aigle, anneau de progression, compte à rebours, barre de progression, bouton « Passer », transition vers l'accueil.
- Première ouverture : environ 3 s. Ouvertures suivantes : environ 1 s. La barre attend les vraies ressources (polices, logo, page). Connexion lente : message dédié. Dans tous les cas l'accès est donné au bout de 9 s maximum.

## Tous les téléphones
- Zones sûres (encoche, barre de gestes, boutons du bas, bords arrondis, paysage) pour l'en-tête, la barre du bas, les fenêtres plein écran, les tiroirs et les notifications.
- Hauteurs d'écran compatibles Safari iPhone et anciens navigateurs.

## Proportions
- Taille intermédiaire sur mobile : en-tête, barre du bas, boutons, cartes de l'accueil, portefeuille, raccourcis, cartes de jeu, profil, page de jeu (retour / son / règles harmonisés, carte cashback sur une ligne).
- Débordement horizontal corrigé sur la page Parrainage (lien d'invitation).
- Accueil : les deux grandes cartes passent en deux colonnes sur tablette.

## Sons des jeux
Causes trouvées dans `src/lib/sfx.ts` :
1. le son n'était jamais « débloqué » par un toucher quand le premier son venait d'un minuteur (décollage, résultat) : il est maintenant débloqué au premier toucher de l'écran ;
2. le son restait coupé après un passage de l'application en arrière-plan : il reprend au retour ;
3. volume très faible et sons graves (78 Hz) inaudibles sur un haut-parleur de téléphone : volume général relevé avec limiteur, harmoniques ajoutées au moteur de l'avion ;
4. Safari iPhone ancien (préfixe webkit) non pris en charge : corrigé.

## Investissement : nouvelles durées
- Durées proposées : **1 semaine, 2 semaines, 3 semaines ou 1 mois** (à la place de 30 / 90 / 180 jours), sur la page Investissement et dans le dépôt direct en investissement. Montants et taux inchangés.
- Les placements déjà ouverts sur 90 ou 180 jours continuent jusqu'à leur terme.
- **À faire avant de publier : exécuter une fois `SQL-V37-DUREES-INVESTISSEMENT.sql` dans l'éditeur SQL de votre Supabase.** Sans cela, seule la durée « 1 mois » est acceptée par la base ; les autres sont refusées (le montant est alors rendu au solde).
- Champ « Montant » redevenu lisible en couleur noire.

## Contrôles effectués
- 53 tests réussis (48 d'origine + 5 nouveaux : couleurs, période de Noël, durées d'investissement).
- Compilation de production réussie.
- Navigateur de test (Chrome, 390×844, 360×740, tablette, ordinateur), avec des réponses réseau factices non incluses ici : accueil, profil, casino, page Mines, matchs, portefeuille, gains du jour, coupons, promotions, parrainage, investissement, connexion, FAQ, dans les couleurs concernées ; introduction (compte à rebours, sortie, pas de répétition) ; son réellement lancé après un toucher sur « Jouer ».

## Non vérifié ici
- Sons sur un vrai téléphone Android et un vrai iPhone (l'interrupteur silencieux de l'iPhone coupe toujours les sons de jeu).
- Panneau administrateur, paiement, parties complètes de chaque jeu, avec vos comptes et données réels.
- Mode `build:standalone` et déploiement sur votre hébergement.
