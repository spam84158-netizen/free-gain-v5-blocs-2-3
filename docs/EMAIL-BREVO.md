# E-mails (mot de passe oublié) avec Brevo — configuration Supabase

Ce réglage se fait dans le tableau de bord Supabase, pas dans le code. Ne jamais mettre la clé SMTP dans le code, le .env ou un ZIP.

1. Brevo : créer un compte, puis *SMTP & API* → créer une clé SMTP. Noter le serveur, le port, l'identifiant et la clé (valeurs affichées par Brevo).
2. Brevo → *Senders* : valider l'adresse expéditrice (un Gmail suffit pour commencer).
3. Supabase → *Authentication → SMTP Settings* → activer « Custom SMTP ».
4. Remplir : serveur, port, identifiant, mot de passe = clé SMTP Brevo, adresse expéditrice validée, nom d'expéditeur = nom du site.
5. Supabase → *Authentication → URL Configuration* : Site URL = adresse du site ; Redirect URLs : ajouter https://TON-DOMAINE/reset-password
6. Tester : page de connexion → « Mot de passe oublié ? » → vérifier la réception (et les spams).
