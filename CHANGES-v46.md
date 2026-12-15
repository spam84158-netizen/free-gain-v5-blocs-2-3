# Free Gain v46 — étape 3 (points 3 et 4)

## 3. Mission sécurisée
- La mission « 3 paris » rapporte **100 F** (solde bonus), **une fois tous les 3 jours**, après une 1re recharge.
- Vérifiée par la base (SQL 008) : il faut 3 vrais paris enregistrés ; sortir/revenir ou cliquer plusieurs fois ne paie qu'une fois.
- Missions Mines et Free Plane retirées (à ta demande). Reste « 3 paris » : 100 F, une fois tous les 3 jours, vérifiée sur de vrais paris. Promos (cashback, Crash Masters) conservées.
- SQL à exécuter : 005, 006, 007 puis **008**.

## 4. Installation facultative
- Plus de mention « Étape obligatoire ». Un seul bouton « Plus tard, continuer sur le site » : l'invitation ne revient plus.
- Recharge de la batterie : ne force plus l'installation (c'était le dernier blocage).

## Version 46 (update.ts, version.json, sw.js).
- NON vérifié : `bun test` et la compilation n'ont pas pu être lancés ici (pas de dépendances ni de réseau). Lancez `bun install && bun run test && bun run build` avant `npx wrangler deploy`.
- Reste : thème crème, vérification finale des sons.

## Étape 4
- Thème crème (#fff7ea) : déjà présent dans le code, choisissable dans Profil → Couleur. Test mis à jour (il attendait encore 5 couleurs).
- Vignettes de jeux plus compactes : image plus basse, textes plus petits, 3 par ligne sur téléphone (4 à 6 sur grand écran). Carte de solde et boutons Déposer / Retirer déjà nets, inchangés.

## Étape 4 (v47)
- Assistant IA : Groq (GROQ_API_KEY) en premier, Gemini en secours ; règles à jour (retrait 2 000 F, pièce dès 10 000 F, bonus 15 %, bonus tous les 3 jours, fidélité).
- Parrainage : le lien brut n'est plus affiché ; bouton « Copier mon lien ».
- Fichier IDENTIFIANTS-A-REMPLIR.env + installer-identifiants.sh : collez vos clés (Groq, Telegram, VAPID), lancez le script.
- Déjà en place (vérifié dans le code) : sons MP3 seuls, redirection workers.dev → richfreegain.com, /login sans en-tête ni admin, MIN_WITHDRAW = 2000, KYC dès 10 000 F, thème crème.
- ATTENTION : les pages /assistant et /agent, les tables de support et l'alerte Telegram ne sont PAS dans ce zip (non réalisées). Reste à faire à l'étape 5.
- NON testé : bun test / compilation impossibles ici.

## Étape 5 (v48) — Assistance
- Page `/assistant` (Profil → Assistance) : chat avec l'assistant IA, historique des conversations dans un tiroir, reprise de la conversation en cours, nouvelle conversation.
- Bouton « Parler à un agent » : met la demande en file, alerte Telegram, et après 20 secondes sans agent un message d'attente rassurant s'affiche.
- Espace `/agent` : En ligne / Hors ligne, file d'attente avec carillon et notification, prise en charge, discussion, transfert à un collègue, clôture. Le joueur ne voit que le prénom de l'agent.
- SQL `009-support-agents.sql` : tables, règles d'accès, fonctions sécurisées. Un agent n'a aucun droit administrateur. Ajouter un agent : `select public.admin_add_agent('email', 'Awa');`
- Plus de bouton d'assistance flottant ni dans l'en-tête : l'entrée unique est le Profil.
- Telegram : secrets TELEGRAM_BOT_TOKEN et TELEGRAM_SUPPORT_CHAT_ID (fichier IDENTIFIANTS-A-REMPLIR.env).
- Pas encore fait : notifications Web Push (VAPID) sur les téléphones des agents.
- NON testé : bun test / compilation impossibles ici (seule la syntaxe a été vérifiée).

## Étape 6 — Alerte Telegram
- Le message du bot contient maintenant le lien direct en texte ET le bouton « Répondre au joueur ».
- `./tester-telegram.sh` envoie un message d'essai dans le groupe ; `./tester-telegram.sh trouver-id` aide à trouver TELEGRAM_SUPPORT_CHAT_ID.

## FAQ
- Page FAQ mise à jour : dépôt min 3 000 F, retrait dès 2 000 F, pièce dès 10 000 F, bonus (15 %, tous les 3 jours, mission, parrainage), fidélité, assistance.

## Blocage des anciennes versions (retraits et casino)
- SQL `010-blocage-anciennes-versions.sql` : si le build du joueur est sous `min_build`, la création d'un retrait et l'enregistrement des parties du casino (`wallet_commit`) sont refusés (HTTP 426).
- L'application envoie son build à Supabase (en-tête `x-app-build`) ; sur un 426, la page « Mise à jour disponible » s'affiche (au plus toutes les 15 s).
- Activer : `update public.app_settings set value = '{"build": 48}' where key = 'min_build';` — Désactiver : mettre 0.
- À vérifier après déploiement : un appel Supabase normal (connexion, solde) fonctionne toujours (l'en-tête personnalisé doit être accepté par Supabase).

## Nuage animé
- Composant AnimatedCloud (src/components/AnimatedCloud.tsx + .css) : avatar de la page /assistant. Fixe si « Réduire les animations » est activé.

## Aucune URL visible / pas de navigateur externe
- Vérifié : aucune adresse écrite en clair dans l'interface ; manifeste PWA en standalone (scope /, start_url /).
- Retrait des boutons « Voir la rencontre sur ESPN » (page match) qui ouvraient un navigateur externe.
- Conservés volontairement : « Rejoindre » Telegram et les boutons de partage du parrainage (ils ouvrent l'application Telegram / WhatsApp, pas un site).
