# Free Gain v57 — connexion qui ne saute plus, page de bienvenue qui parle, 10 sons d'intro

## 1. La mise à jour (ou une panne réseau) ne déconnecte plus
Causes corrigées (src/lib/auth.tsx, src/lib/session-backup.ts) :
- Avant : si la reprise de connexion échouait à cause du RÉSEAU (téléphone lent, coupé juste après la mise à jour), la copie de secours était EFFACÉE et le joueur renvoyé sur /login. Maintenant la copie n'est effacée que si le serveur REFUSE vraiment le jeton ; sinon l'écran reste sur « Connexion en cours… » et réessaie (3 essais, puis toutes les 4 s, au retour du réseau, au retour sur l'application).
- Avant : un événement « déconnecté » en cours d'utilisation (jeton perdu au rechargement, course entre deux onglets) renvoyait aussitôt sur /login. Maintenant, si la copie de secours existe, la session est reprise ; seule la déconnexion voulue (Profil → Se déconnecter, qui efface la copie) déconnecte.
- Le site demande au navigateur un stockage persistant (`navigator.storage.persist()`) : il ne vide plus la connexion quand le téléphone manque de place.
- NON vérifié sur un vrai téléphone (pas de réseau ici).

## 2. Page de bienvenue d'un compte tout neuf (src/components/fg/NewAccountWelcome.tsx)
- Une seule fois par compte, dans les 20 minutes qui suivent la création.
- Le guide dit à voix haute (français) « Bienvenue <prénom> ! … » et écrit le message ; prénom pris du profil, sinon du compte Google/GitHub, jamais l'e-mail.
- Bouton « Commencer » (ou enchaînement automatique 3 s après la fin de la voix) → l'écran « Bon retour » avec la musique démarre ensuite (événement `fg:show-intro`), puis l'accueil.
- Si le téléphone bloque la voix (retour de Google), le premier toucher la lance. « Couper la voix » disponible.

## 3. Sons d'intro
10 extraits de 7 s dans public/sounds/intro/ (voir COMMENT-NOMMER-LES-SONS.md pour la liste).
Non utilisés : doublons « _1 » et l'audio de 31 min « Ben's World » (trop long, pas de la musique).

## Technique
Version 57 (update.ts, version.json, sw.js synchronisés). Aucun SQL à exécuter.
NON vérifié ici : `bun install && bun run test && bun run build` (pas de réseau) ; syntaxe contrôlée seulement.
