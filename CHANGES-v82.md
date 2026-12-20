# v82 — 20 décembre 2026

## 1) Les 3 intros remplacent bien les 10 anciennes
Cause trouvée : le script de mise à jour AJOUTAIT les fichiers du zip sans jamais supprimer ceux retirés. Les anciens `intro-4 … intro-10.mp3`
restaient donc dans le dépôt et dans le site. Corrigé de deux façons :
- le nouveau `maj-freegain.sh` supprime du dépôt (dossiers `src/` et `public/`) tout fichier qui n'est plus dans le zip ;
- `intro-sound.ts` ne cherche plus que `intro-1`, `intro-2`, `intro-3` (`INTRO_SOUND_COUNT = 3`).

## 2) Barre de solde : seulement où il faut
Fichier : `src/components/fg/AppShell.tsx` (liste `BALANCE_PAGES`).
- **Affiché** : Accueil, Matchs et détail d'un match, Casino (liste + jeux), Mes coupons, Portefeuille, Investissement, Profil, Vérification.
- **Masqué** : Free Gain TV, Communauté, Promotions, Parrainage, Quiz foot, Modification du profil, Assistance, Administration (+ connexion, Aide, Conditions, Confidentialité, qui étaient déjà sans en-tête).
- Le bouton rouge « Dépôt », la TV et la cloche restent partout. Pour changer : ajouter ou retirer un chemin dans `BALANCE_PAGES`.

## 3) Notification de mise à jour sur l'écran, même appli fermée (Web Push)
- Nouveau : `src/lib/webpush.server.ts` (chiffrement + signature VAPID, sans bibliothèque), `src/lib/push-api.server.ts`, `src/lib/push.ts`.
- L'appareil qui a accepté les notifications s'abonne automatiquement. Le service worker affiche la notification en haut de l'écran
  (son, vibration, reste jusqu'au toucher). Toucher = ouvre l'application sur la page « Mise à jour disponible ».
- Administration → Annonces → « Notification de mise à jour » : nouveau bouton **« Envoyer la notification à tous »**
  (à utiliser une fois le site en ligne avec la nouvelle version).
- **À faire une fois** : exécuter `sql/pending/022-notifications-push.sql` dans Supabase (table des abonnements).
  Les secrets `VAPID_PUBLIC_KEY` et `VAPID_PRIVATE_KEY` doivent être dans le Worker (déjà prévus dans `IDENTIFIANTS-A-REMPLIR.env`).
- Sur iPhone, les notifications ne marchent que dans l'application installée sur l'écran d'accueil.

## 4) Mise à jour imposée à tout le monde
- Déjà en place (v80) et conservé : la page « Mise à jour disponible » (obligatoire, sans bouton pour passer) s'affiche chez tout appareil déjà utilisé ;
  rien ne se met à jour en cachette, c'est le clic sur « Faire la mise à jour » qui lance l'installation, connexion conservée.
- Pour **bloquer aussi les actions** (paris, dépôts, retraits, casino) des anciennes versions : exécuter `sql/pending/023-imposer-v82.sql`
  UNIQUEMENT quand `https://richfreegain.com/version.json` affiche v82.

## Version 82
`update.ts`, `public/version.json`, `public/sw.js` en **v82-2026-12-20** (build 82).

## Vérifié / NON vérifié
Vérifié : chiffrement push (déchiffré avec une implémentation indépendante : message identique), signature VAPID valide, cohérence des 3 numéros de version.
NON vérifié : compilation, tests, affichage sur téléphone, réception réelle d'une notification (dépend du SQL 022 et des secrets VAPID).
