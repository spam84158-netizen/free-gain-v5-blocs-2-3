# Free Gain v39 — rapport d'avancement (travail interrompu : crédits épuisés)

Base : votre V38, importée telle quelle. Production inchangée : votre Supabase, Cloudflare, richfreegain.com. Rien n'a été migré.

## FAIT
- Sons réels (public/sounds/, packs Kenney CC0, licence jointe) : win, lose, cashout, crash, click, end, notify (+ tick). Branchés sur les 12 types de jeux, déverrouillage mobile au premier appui, curseur de volume 0–100 % (jeu, en-tête, Profil). L'ancien son synthétisé reste en secours.
- Assistance : accès unique Profil → Assistance (boutons d'en-tête et flottant retirés), historique des conversations, IA Groq côté serveur (GROQ_API_KEY) avec les nouvelles règles, bouton « Parler à un agent », alerte Telegram (TELEGRAM_BOT_TOKEN, TELEGRAM_GROUP_CHAT_ID) avec le lien richfreegain.com/agent?ticket=ID, messages d'attente (second message après 18 s), agent affiché « Agent : Pseudo » uniquement.
- Espace Agent /agent : file d'attente, « Prendre en charge », réponse, clôture. Onglet « Agents » dans /admin (rôle sans aucun droit financier).
- Animations : vraie page animée à la place de « Connexion en cours », transition d'entrée dans l'application, entrée immersive de chaque jeu, discussion animée.
- Page de connexion : barre Français / Assistance / Logo supprimée.
- Scripts SQL : 003-role-agent.sql, 004-assistance.sql (ordre dans sql/README.md).
- Version passée en v39 (version.ts, version.json, sw.js).

## Contrôles
- 61 tests automatiques réussis, vérification des types sans erreur.
- Essai à 360 px (aucun débordement) : connexion, Assistance (IA, attente, agent), Espace Agent, Profil — avec des données simulées.
- NON vérifié : réponse réelle de Groq, envoi réel Telegram, scripts SQL (pas d'accès à vos clés ni à votre base), écoute des sons à l'oreille.

## RESTE À FAIRE (non commencé ou non terminé)
Taille Small/Medium et thème épuré · bandeau Flash info défilant · flux dépôts/retraits continu sans pause, noms/montants variables, étiquettes « Démo », avis repositionnés, joueurs actifs · vignettes de jeux compactes · retrait dès 100 F et KYC dès 10 000 F (interface + serveur) · suppression des bonus 1er dépôt / cashback / quotidien / roue · niveaux Cuivre → VIP avec jauge · redirection *.workers.dev / *.pages.dev · mise à jour obligatoire bloquée côté serveur · mention « sous une semaine » sur l'investissement · nettoyage des textes longs · finitions du mode application installée.
Déjà présents depuis la V38 et conservés : moteur de cotes avec min/max admin et contrôle dans placeBetFn, coupons cliquables, parrainage par code unique.

## À configurer chez vous
Variables Cloudflare : GROQ_API_KEY, TELEGRAM_BOT_TOKEN, TELEGRAM_GROUP_CHAT_ID. Puis exécuter 001 → 004 dans Supabase.
