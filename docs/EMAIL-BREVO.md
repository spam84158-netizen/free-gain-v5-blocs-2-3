# E-mails (confirmation d'inscription + mot de passe oublié) avec Brevo

Ce réglage se fait dans le tableau de bord Supabase et dans Brevo, pas dans le code.
Ne jamais mettre la clé SMTP dans le code, le .env, un ZIP ni un chat.

## 1. Brevo
1. Créer un compte Brevo, puis **SMTP & API → SMTP**.
2. Créer une **clé SMTP** (onglet « SMTP », pas l'onglet « Clés API » : une clé `xkeysib-…` ne marche pas ici).
3. Noter les valeurs affichées par Brevo :
   - Serveur : `smtp-relay.brevo.com`
   - Port : `587` (le plus fiable ; essayer `2525` si 587 est bloqué)
   - **Identifiant** : la ligne « Login » affichée par Brevo (ressemble à `xxxxxx001@smtp-brevo.com`), pas votre e-mail personnel
   - Mot de passe : la **clé SMTP** créée à l'étape 2
4. **Senders, Domains & Dedicated IPs → Senders** : ajouter l'adresse expéditrice et cliquer sur le lien de validation reçu. Tant qu'elle n'est pas validée, Brevo refuse l'envoi.

## 2. Supabase → Authentication
1. **Emails → SMTP Settings** → activer « Enable Custom SMTP ».
2. Remplir : Sender email = l'adresse **validée dans Brevo** (exactement la même), Sender name = Free Gain, Host, Port, Username (= le Login Brevo), Password (= clé SMTP).
3. **Rate Limits** : l'envoi d'e-mails est limité par heure ; avec un SMTP personnalisé, relever la limite si besoin.
4. **URL Configuration** : Site URL = l'adresse publique de votre site ; Redirect URLs : ajouter `https://TON-DOMAINE/` et `https://TON-DOMAINE/reset-password`.
5. **Providers → Email** : « Confirm email » activé = les nouveaux comptes doivent confirmer leur e-mail. Désactivé = pas d'e-mail envoyé à l'inscription (déconseillé : voir la remarque sur les administrateurs).

## 3. Tester
1. Page de connexion → Inscription avec une vraie adresse → l'e-mail doit arriver (vérifier les spams).
2. Sinon : Supabase → **Logs → Auth** : le message d'erreur exact de Brevo y est écrit. Causes fréquentes :
   - `535 Authentication failed` → mauvais Login ou clé API au lieu de la clé SMTP ;
   - `sender not valid` → l'expéditeur n'est pas validé dans Brevo ou diffère de celui saisi dans Supabase ;
   - `Error sending confirmation email` côté site → un des points ci-dessus, ou port bloqué (essayer 2525).
3. Le site propose « Renvoyer l'e-mail de confirmation » après une inscription.

## Remarque de sécurité (administrateurs)
Les trois adresses administrateur doivent être créées par leurs propriétaires et confirmées. Tant que la confirmation d'e-mail est désactivée, n'importe qui pourrait s'inscrire avec une de ces adresses : créer ces comptes en premier, puis activer « Confirm email ».
