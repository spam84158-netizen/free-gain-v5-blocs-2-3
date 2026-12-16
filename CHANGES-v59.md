# Free Gain v59 — équipe d'assistance anonyme, nommée par e-mail, cookies à la 1re visite

## SQL à exécuter : `sql/pending/013-equipe-support-complet.sql`
Supabase → SQL Editor → coller TOUT le fichier → Run. Relançable sans risque. Ne supprime aucune donnée, aucun solde, aucune clé.
- Remplace/complète 009 : crée les tables d'assistance si elles manquent, recrée toutes les fonctions, et ajoute la table `support_agent_invites`.
- Nom au hasard (`fg_random_alias`) donné à chaque personne qui rejoint l'équipe.
- Fonctions admin : `admin_add_agent(email, nom?)`, `admin_list_agents()`, `admin_remove_agent(email)`, `admin_reroll_agent(email)`.
- Un e-mail nommé qui n'a pas encore de compte devient agent à sa première connexion (déclencheur sur `auth.users`, qui ne peut jamais bloquer une inscription).
- Nomme tout de suite les 4 e-mails demandés, puis affiche le tableau des agents.
- « Success. No rows returned » dans Supabase = succès, pas une erreur. Ce script se termine par un tableau, donc vous verrez des lignes.

## Application
- Admin → onglet **Équipe** (`AgentsAdmin.tsx`) : nommer par e-mail (nom au hasard ou choisi), nouveau nom au hasard, retirer.
- Assistance : les messages d'un agent s'affichent avec le même avatar que l'assistant, avec une étiquette au nom au hasard ; l'e-mail et le vrai prénom ne sont jamais envoyés au joueur.
- Cookies : écran d'acceptation à la toute première visite, avant la connexion (`CookieConsent.tsx`, `cookie-consent.ts`, `LoginGate.tsx`). « Essentiels uniquement » garde la connexion fonctionnelle. Politique de confidentialité mise à jour (section 10).

## Technique
Version 59 (update.ts, version.json, sw.js synchronisés). Fichier `IDENTIFIANTS-A-REMPLIR.env` et tous les secrets : inchangés.
