# Free Gain v56 — déconnexions, vérification, profil, assistance, écran « Bon retour »

## 1. La mise à jour ne déconnecte plus les joueurs
- Nouvelle copie de secours de la connexion (`src/lib/session-backup.ts`) : le jeton de renouvellement est gardé dans IndexedDB **et** dans un cookie, mis à jour à chaque renouvellement.
- Au démarrage, si la session a disparu (navigateur qui vide le stockage au rechargement, onglet Chrome ouvert depuis Telegram/TikTok, WebView…), elle est reprise depuis cette copie **avant** d'envoyer le joueur sur /login (`src/lib/auth.tsx`).
- Avant tout rechargement de mise à jour (`version-guard.ts`, bouton « Mettre à jour »), on attend la fin d'un éventuel renouvellement de la connexion (3 s max) puis on la sauvegarde.
- Une déconnexion voulue (Profil → Se déconnecter) efface toujours la copie.
- NON vérifié sur un vrai téléphone (pas de réseau ici). Si des joueurs sont encore déconnectés après la v56, vérifier que `VITE_SUPABASE_URL` est bien identique à chaque compilation : une adresse différente change le nom de la session sur l'appareil.

## 2. Page « Vérification d'identité » (/verification)
- Profil → Vérification d'identité ouvre maintenant sa propre page (avant : le portefeuille).
- État du dossier (à faire / en cours / vérifié / refusé), les 4 étapes du processus, puis le formulaire d'envoi recto/verso (même `KycForm`, mêmes règles qu'avant).

## 3. Barre en haut / réglages
- La barre noire avec « X » et l'adresse est celle du **navigateur** (le site est ouvert dans un onglet Chrome, par exemple depuis Telegram) : un site ne peut pas la retirer. Elle disparaît quand l'application est **installée**.
- Profil → Préférences : « Installer l'application » (plein écran, sans cette barre) — rouvre l'écran d'installation même si le joueur avait choisi « Plus tard ».
- Profil → Préférences : interrupteur « Bandeau d'infos en haut » pour réduire/masquer le bandeau jaune défilant (gardé sur l'appareil).

## 4. Vrai profil (/edit-profile)
- Photo (prendre / galerie, recadrée en carré 256 px) et nom de profil (2 à 24 caractères). Accessible depuis la photo ou le bouton « Modifier mon profil ».
- **SQL à lancer : `sql/pending/011-profil-modifiable.sql`** (fonction sécurisée : seul le nom et la photo sont modifiables).

## 5. Assistance en pleine page (/assistant)
- Page plein écran (plus de petite carte), en-tête, messages et saisie plus grands, historique en panneau intégré, zones sûres du téléphone respectées.

## 6. Écran « Bon retour » (LaunchScreen)
- S'affiche quand le joueur revient après **3 minutes** d'absence (et à la 1re ouverture) ; dure **5 secondes** exactement, compte à rebours 5 → 1, anneau animé, halos, égaliseur, deux rangées de logos de clubs en bas qui défilent.
- Un son est joué à chaque ouverture, **jamais le même deux fois de suite** (`src/lib/intro-sound.ts`), au volume réglé dans le profil. Si le navigateur bloque le son : « Touchez l'écran pour activer le son ».
- **Sons à ajouter** : dossier `public/sounds/intro/`, noms `intro-1.mp3` … `intro-12.mp3` — voir `public/sounds/intro/COMMENT-NOMMER-LES-SONS.md`. Sans fichier, aucun son (l'écran marche quand même).

## Technique
- Version 56 (update.ts, version.json, sw.js synchronisés) ; routes `/verification` et `/edit-profile` ajoutées à `routeTree.gen.ts` (régénéré de toute façon à la compilation).
- NON vérifié ici : `bun install && bun run test && bun run build` non lancés (pas de réseau) ; syntaxe des fichiers modifiés contrôlée uniquement.
