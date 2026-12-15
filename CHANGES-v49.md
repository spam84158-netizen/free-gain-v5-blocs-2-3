# Free Gain v49 — étape 1 : page de connexion + guide vocal

## Ce qui change
- **Page de connexion refaite** (`src/routes/login.tsx` + styles `.fg-lg-*` en bas de `src/styles.css`) : fond animé (lueurs, grille, pièces qui tombent), carte en verre, barre de progression à 3 étapes (Numéro → Code → Compte), puis un écran **Terminé** avec coche animée.
- **Débordement corrigé** : la page ne dépasse plus de l'écran (largeur bloquée à 100 %, hauteur `100dvh`, zones sûres de l'encoche), et elle s'adapte aux petits écrans.
- **Guide vocal « Foxy »** (`src/lib/voice-guide.ts`) : à chaque étape, le renard écrit la consigne dans une bulle et la **dit à voix haute en français** (voix du téléphone, sans clé ni serveur). Il réagit aussi aux erreurs (numéro trop court, numéro déjà pris, échec Google/GitHub).
- Bouton haut-parleur pour couper ou remettre la voix (choix gardé sur l'appareil). Les téléphones n'autorisent la voix qu'après un premier toucher : le guide relit alors la consigne.
- La logique de connexion n'a pas changé (numéro → code automatique → Google/GitHub → `claim_phone`).

## À savoir
- Aucun SQL à exécuter pour cette étape.
- La voix dépend des voix installées sur le téléphone ; sans voix française, la bulle écrite reste affichée.
- NON vérifié ici : `bun install && bun run test && bun run build` n'ont pas pu être lancés (pas de dépendances ni de réseau). À lancer avant `npx wrangler deploy`.
- Version 49 (update.ts, version.json, sw.js).

## v50 — retouches de la page de connexion
- Phrases d'accroche qui s'écrivent, s'effacent et se remplacent en boucle sous le logo (sans chiffre ni gain annoncé).
- Titres avec reflet doré qui passe, sous-titres écrits lettre par lettre, bulle du guide avec sa pointe, carte avec halo doré.
- Les animations s'arrêtent pour les personnes qui ont réduit les animations dans leur téléphone.
- Version 50 (update.ts, version.json, sw.js).

## v51 — voix du guide toujours en français
- Le guide choisit une vraie voix française (fr-FR de préférence, sinon fr-CA, fr-BE, fr-CH) et attend le chargement des voix du téléphone.
- Sans aucune voix française sur l'appareil, le guide ne parle pas (pas de français lu avec une voix étrangère) et un message explique comment ajouter la voix (réglages du téléphone, Synthèse vocale). La bulle écrite reste.
- Version 51 (update.ts, version.json, sw.js).

## v52 — animations jamais réduites
- Toutes les règles « réduire les animations » du téléphone ont été retirées (styles.css, AnimatedCloud.css, page de connexion, écran de lancement, coupon) : les animations tournent toujours, sur tout le site, même si le téléphone est réglé pour les réduire.
- La page de connexion garde donc ses phrases qui s'écrivent, le reflet des titres et les pièces qui tombent en toutes circonstances.
- Version 52 (update.ts, version.json, sw.js).

## v53 — voix française sur Android, iPhone et autres mobiles
- La langue demandée est toujours le français (fr-FR). Le nom de langue « fr_FR » d'Android est normalisé.
- Sur certains Android, la liste des voix reste vide alors que le français fonctionne : le guide parle quand même en imposant le français, au lieu de se taire.
- Le guide ne se tait que si l'appareil déclare des voix et qu'aucune n'est française ; le message indique alors où installer le français (Android et iPhone).
- iPhone : petite pause avant chaque phrase pour qu'elle ne soit pas avalée.
- Limite : la voix vient du téléphone ; sans français installé, il n'y a pas de voix. Des fichiers audio enregistrés (voix identique partout) demandent un outil de voix que je n'ai pas ici.
- Version 53 (update.ts, version.json, sw.js).
