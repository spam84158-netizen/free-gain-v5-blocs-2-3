# v66 — 20 décembre 2026

## 1. Jeu d'avion (Crash) : la cote « Retrait auto » s'efface et se retape normalement
- Avant : effacer la cote (ex. 1,5) remettait aussitôt 1,01 et tout le champ était perdu.
- Maintenant : on peut tout effacer et taper sa cote (virgule ou point acceptés). Le minimum 1,01 (maximum 1000) n'est appliqué qu'en quittant le champ ou avec « Entrée ». Si le champ reste vide, l'ancienne cote est gardée.
- Fichier : `src/components/games/Crash.tsx` (composant `AutoOddInput`).

## 2. Capture du compte envoyée dans le groupe Telegram des notifications
- Quand l'administrateur accepte un dépôt, l'image est envoyée automatiquement dans le MÊME groupe que les alertes du bot, avec la légende : nom, e-mail, montant envoyé, montant crédité, solde après dépôt, n° de dépôt.
- Le SERVEUR relit le dépôt avant d'envoyer : si le dépôt n'est pas « approved » (compte pas encore crédité), rien n'est envoyé et l'administrateur voit « Le dépôt n'apparaît pas encore comme crédité ».
- La fenêtre de capture affiche si l'envoi a réussi (✅) ou pas (⚠️ avec la raison) et propose le bouton « Envoyer dans le groupe Telegram » (renvoi manuel, aussi pour une capture rouverte).
- Utilise les mêmes secrets que les alertes : `TELEGRAM_BOT_TOKEN`, `TELEGRAM_SUPPORT_CHAT_ID` (+ `TELEGRAM_SUPPORT_THREAD_ID` si groupe à sujets). Le bot doit pouvoir envoyer des images dans le groupe (administrateur).
- Fichiers : `src/lib/telegram.server.ts` (`sendTelegramPhoto`), `src/routes/api/admin/capture-telegram.ts` (nouvelle route, réservée aux administrateurs), `src/components/fg/AccountCapture.tsx`, `src/routeTree.gen.ts`.

## 3. « Petit groupe » devient « Communauté »
- Menu : « Communauté ». Titre du groupe : « Communauté Free Gain » (aussi pour les messages signés par les administrateurs).
- Pour changer ce nom : `src/components/fg/AppShell.tsx` (menu) et `GROUP_NAME` + titres dans `src/routes/groupe.tsx`.

## Version 66
`update.ts`, `public/version.json` et `public/sw.js` sont synchronisés en **v66-2026-12-20** : chaque joueur reçoit la mise à jour à l'ouverture (nouveau cache, rechargement ; connexion sauvegardée avant). Aucun SQL à exécuter.

## Vérifié / NON vérifié
- Vérifié ici : syntaxe TypeScript des fichiers modifiés.
- NON vérifié (pas de réseau ni de base) : `bun install && bun run test && bun run build`, et un vrai « Accepter » avec envoi Telegram. À essayer avec un petit dépôt de test après déploiement.
