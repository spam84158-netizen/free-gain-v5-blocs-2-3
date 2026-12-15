# Free Gain v58 — profil, vérification d'identité, intro de connexion, outil Termux IA + Telegram

## 1. Profil
Le réglage « Bandeau d'infos en haut » (masquer/réduire) est supprimé : le bandeau défilant est toujours affiché (un ancien réglage « masqué » est effacé).

## 2. Vérification d'identité : « envoi de la photo impossible / règles »
- `sql/pending/012-kyc-envoi-photos.sql` (À EXÉCUTER dans Supabase → SQL Editor) : recrée les dossiers « kyc » et « proofs » (toute photo, 25 Mo) et leurs règles d'accès (chaque joueur écrit/lit dans son dossier, l'admin lit tout), + règles de la table kyc_requests.
- `KycForm.tsx` : envoi sans « upsert » (qui exigeait 3 règles à la fois), un 2e essai automatique après renouvellement de la connexion, et un message qui dit quoi faire (règles manquantes, photo trop lourde, réseau…).

## 3. « Connexion en cours… » remplacé par l'intro
Pendant la connexion, c'est l'écran d'intro avec la musique qui s'affiche (plus aucun texte « Connexion en cours »). Durée de l'intro : **7 secondes** (compte à rebours 7 → 1) ; les extraits audio font 7 s. Pas de double départ si l'intro est déjà à l'écran.

## 4. Assistant IA muet + alertes Telegram absentes : outil de diagnostic
- `termux-ia-telegram.sh` (Termux, racine du projet : `bash termux-ia-telegram.sh`) : teste chaque clé directement (Groq, Gemini, Telegram + message d'essai), envoie tous les secrets au Worker, propose de compiler/déployer, puis interroge `/api/diag`.
- `/api/diag` (src/lib/diag.server.ts) : le Worker dit lui-même ce qu'il voit (secrets présents, base trouvée, IA qui répond, Telegram qui envoie). Protégé par le secret `DIAG_KEY` (créé par le script) ; sans DIAG_KEY la page n'existe pas.
- NON vérifié ici : pas de réseau dans mon environnement, donc ni les clés ni Telegram n'ont pu être testés par moi.

## Technique
Version 58 (update.ts, version.json, sw.js synchronisés). SQL à exécuter : 012.
