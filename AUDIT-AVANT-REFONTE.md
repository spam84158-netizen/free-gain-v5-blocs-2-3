# Free Gain — audit préalable et direction de refonte

## Périmètre confirmé

L’archive v36 contient une application React 19 / TypeScript utilisant TanStack Start, TanStack Router, React Query, Tailwind CSS v4 et des composants Radix. Les versions du routeur correspondent à celles du projet Lovable cible. Aucun code importé n’a été exécuté pendant cet audit.

18 écrans de contenu sont présents, dont deux chemins à paramètre :

| Écran | Chemin | Parcours à préserver |
| --- | --- | --- |
| Accueil | `/` | Solde, dépôt/retrait, bonus quotidien, sports, jeux, promotions, investissement, activité et avis |
| Connexion | `/login` | Téléphone, étape automatique de code, Google/GitHub, accès administrateur |
| Réinitialisation | `/reset-password` | Formulaire de nouveau mot de passe |
| Sports | `/sports` | Recherche, dates, direct, ligues repliables, sélection de cotes |
| Match | `/match/$id` | Informations, marchés, cotes, ticket |
| Mes paris | `/bets` | États des coupons, partage, encaissement et historique |
| Casino | `/casino/` | Recherche, catégories, nouveautés, pagination du catalogue |
| Jeu | `/casino/$slug` | 39 entrées du catalogue, 12 moteurs de jeu, règles, son, cashback, batterie |
| Gains du jour | `/daily` | Roue quotidienne, tours bonus, quiz |
| Portefeuille | `/wallet` | Soldes, conditions de mise, recharge, dépôt/retrait, historique et identité |
| Investissement | `/invest` | Dépôts dédiés, montant, durée, consentement au risque, positions et retraits |
| Promotions | `/promos` | Codes, offres et missions |
| Parrainage | `/referral` | Code, partage, filleuls et rémunération |
| Profil | `/profile` | Compte, vérification, préférences, liens et déconnexion |
| Administration | `/admin` | Gestion des comptes, demandes, crédits, paris, paramètres et contenus |
| FAQ | `/faq` | Aide et navigation retour |
| Conditions | `/terms` | Texte juridique existant |
| Confidentialité | `/privacy-policy` | Texte juridique existant |

Composants transversaux : ticket de paris, assistant Foxy, bienvenue, notification, installation, mise à jour, écran de lancement, identité, paiement à étapes, quiz, batterie et résultat de partie. Les 13 fichiers de jeux comprennent les 12 moteurs et leur panneau de mise partagé.

## Connexions à préserver

Le code utilise un client Supabase existant pour les comptes, profils, rôles, portefeuille, paris, crédits, promotions, investissements et justificatifs. Les appels existants doivent rester inchangés pendant la refonte visuelle. Les trois chemins HTTP existants concernent l’assistant, les codes promotionnels et le webhook Wave. Des fonctions serveur chargent les matchs, les détails des matchs, l’assistant et les sessions Wave.

L’archive ne contient pas d’export des comptes ni des données de production. Les connexions en service et les réglages des fournisseurs ne sont donc pas vérifiés par la seule lecture du code. Les fichiers d’environnement et métadonnées Git ne sont pas importés. Les secrets doivent rester dans les réglages sécurisés, jamais dans le code ni dans le chat.

## Observations visuelles

- L’identité existante est sombre, avec vert citron, or, violet et un aigle saisonnier. Elle est distincte de GBAIRAI DROME.
- La largeur principale est actuellement limitée à `max-w-md`, même sur ordinateur. La refonte doit créer une vraie présentation large tout en donnant la priorité au téléphone.
- Plusieurs textes utilisent 9 à 11 pixels, avec une taille globale de 14 pixels. Les informations de transaction et les actions doivent gagner en lisibilité.
- Les fonds de cartes, dégradés, halos et animations décoratives sont définis globalement, puis partiellement neutralisés par plusieurs correctifs successifs. Une consolidation visuelle ciblée réduira cette accumulation sans toucher aux moteurs de jeu.
- Les cartes de jeu superposent nom, statistiques et activité simulée à leur illustration. Une zone de texte solide, distincte de l’image, offrira une meilleure lisibilité.
- L’accueil empile de nombreux blocs similaires. Une séparation nette entre solde, actions, jeux et informations donnera une hiérarchie plus immédiate sans retirer de contenu.
- Plusieurs éléments administratifs et formulaires nécessitent une adaptation tactile et une hiérarchie plus nette, au-delà d’un changement de palette.

## Points fonctionnels préexistants à ne pas masquer

- `rules.ts` fixe le dépôt minimum à 3 000 F et le retrait du compte de jeu à 2 000 F, mais certains textes affichent d’autres montants. Ces divergences seront signalées plutôt que corrigées arbitrairement pendant une refonte visuelle.
- Le code de confirmation affiché à la connexion est généré localement et automatiquement accepté : il ne représente pas un SMS de vérification du numéro. Google/GitHub portent ensuite le compte.
- Les avis et activités simulées sont déjà identifiés comme exemples dans la v36. Ces mentions doivent rester lisibles.
- Le tournoi de l’accueil contient des chiffres directement inscrits dans le code. Aucun nouveau chiffre décoratif ne doit être ajouté.
- L’action « Jeu responsable » du profil affiche actuellement un message, pas un réglage effectif des limites ou de l’exclusion.
- Les résultats de casino sont calculés dans le navigateur puis synchronisés par le portefeuille. Une refonte UI ne peut pas être présentée comme une sécurisation des jeux d’argent.
- L’endpoint de code promotionnel accepte un identifiant de compte fourni par le demandeur et peut utiliser un client privilégié sans vérifier la session dans le handler. Ce point de sécurité préexistant est distinct du travail esthétique.
- Le catalogue contient 39 jeux alors que certains textes en annoncent 52. Les promotions et filleuls incluent également des valeurs statiques : elles ne prouvent pas une activité réelle.
- Les scripts SQL sont incrémentaux, et non une sauvegarde complète. Le schéma Drizzle est vide ; le script V23 contient des opérations de suppression et de remise à zéro. Aucun de ces scripts ne doit être exécuté pour cette refonte.
- Le contrôle des soldes et règlements dépend de fonctions serveur dont toutes les définitions ne sont pas fournies. L’état réel des autorisations et données de production reste à vérifier séparément.

## Direction artistique proposée : encre et citron

Conserver l’aigle, le nom et les illustrations du produit. Employer un fond encre opaque, un citron franc pour les actions principales, des surfaces claires dans le thème clair existant et l’or pour les récompenses. Violet et bleu restent des accents secondaires limités. Ne pas reprendre le rouge/jaune/crème de la référence.

Adapter les principes de la référence : contours affirmés, ombres courtes décalées, grandes actions tactiles, typographie forte, cartes qui varient selon leur contenu et fenêtres bien cadrées. Supprimer les effets de verre et les halos décoratifs génériques au profit de surfaces opaques rapides à afficher.

### Téléphone

En-tête compact, navigation basse des cinq destinations existantes, ticket accessible au pouce. Priorité au solde et aux actions, blocs courts et informations lisibles. Formulaires à labels visibles, choix de réseau et montants suffisamment grands, fenêtres bornées par la hauteur disponible et fermeture accessible.

### Ordinateur et tablette

Navigation persistante et largeur de lecture adaptée. L’accueil et le casino utilisent une grille plus généreuse ; le portefeuille sépare résumé et historique ; l’administration conserve les informations opérationnelles avec tableaux lisibles et présentation compacte sur téléphone.

## Vérification prévue après choix de livraison

Comparer la liste des routes avant/après et conserver les moteurs, règles, requêtes et callbacks. Exécuter les tests du projet, vérifier connexion et étapes sans envoyer de paiement, contrôler navigation, filtres, modales, clavier et débordement à 360/390 pixels et à 1280 pixels. Les parcours privés nécessitent un compte autorisé ; les paiements et réglages des fournisseurs resteront non vérifiés tant qu’ils ne peuvent pas être testés sans risque.

## Décision attendue

Le choix entre une refonte utilisable dans ce projet Lovable et une archive pour l’hébergement actuel détermine où apporter les modifications et comment vérifier les services. Aucun remplacement de backend, aucune migration de comptes et aucune écriture de données de production ne sont engagés.
