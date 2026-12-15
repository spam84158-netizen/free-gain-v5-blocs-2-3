# Free Gain v43 — 15 décembre 2026

Livraison « l'essentiel » à partir de l'archive v38. Aucune règle financière n'a été modifiée en dehors du retrait minimum.

## 1. Sons
- `src/lib/sfx.ts` réécrit : plus aucun son fabriqué par le navigateur (oscillateurs `tone()`, `noise()`, boucle de vol) et plus aucun repli vers eux. Si un fichier manque, rien n'est joué.
- 13 vrais fichiers MP3 courts dans `public/sounds/` : `win`, `lose`, `cashout`, `crash`, `cash`, `play`, `click`, `tick`, `bonus`, `correct`, `wrong`, `end`, `notify`. Tous en licence CC0 (packs Kenney) ; détail dans `public/sounds/LICENCE.txt`.
- Préchargement en mémoire au premier contact tactile, lecture sans délai ensuite.
- Volume de 0 à 100 % dans Profil → « Volume des sons » (0 % coupe le son). Aucun pop-up de musique.
- Un son par action : mise (`play`), gain (`win`), perte (`lose`), encaissement (`cashout`), petit gain ou dépôt validé (`cash`), crash (`crash`), bonus (`bonus`), quiz (`correct` / `wrong` / `tick` / `end`), alertes (`notify`).
- Le bourdonnement de vol du jeu Crash était un son de synthèse : il est supprimé (aucun fichier de la liste ne lui correspond).

## 2. Redirection de l'ancienne adresse
- `src/server.ts` (entrée du Worker) : toute requête dont le domaine finit par `.workers.dev` reçoit une redirection 301 vers `https://richfreegain.com` + chemin + paramètres, avant tout autre traitement. `richfreegain.com` et `www.richfreegain.com` sont servis normalement.
- `wrangler.toml` ajouté : `name = "free-gain"`, `compatibility_date = "2026-12-15"`, `compatibility_flags = ["nodejs_compat"]`, `workers_dev = true`. Aucun secret dedans.
- Ordre à respecter : `bun install`, `bun run build`, `npx wrangler deploy`, vérifier `https://richfreegain.com`, puis vérifier l'ancien lien.

## 3. Format et tailles
- Vignettes de jeux plus basses et plus denses (3 par ligne dès 480 px de large, nom et taux sur deux lignes courtes).
- Accueil : carte de solde en premier avec « Déposer » / « Retirer » agrandis ; suppression du texte d'accroche, du carrousel de promotions, du bloc « Gagnez sans parier » (doublon des raccourcis) et du tournoi « Crash Masters » (cagnotte et nombre de joueurs inventés).
- Casino : carte « À la une » réduite, carrousel « Nouveautés » retiré (les jeux restent dans la grille).
- Le bandeau jaune et tous les thèmes sont inchangés.

## 4. Erreur en activant les cotes des coupons
- Cause : les fonctions serveur des cotes et des coupons exigeaient `SUPABASE_URL` et `SUPABASE_PUBLISHABLE_KEY` dans l'environnement du Worker. Sur Cloudflare ces deux variables n'existent pas, d'où le message « Missing Supabase environment variable(s)… Connect Supabase in Lovable Cloud ».
- Correction : `src/lib/supabase-env.server.ts` retrouve l'adresse et la clé publique (variables du Worker, sinon valeurs `VITE_*` de la compilation, sinon identifiant du projet). `src/lib/user-auth-middleware.ts` remplace l'ancien contrôle pour les coupons, l'application des cotes et le paiement Wave ; la lecture des réglages de cotes et le webhook Wave utilisent la même configuration.
- À vérifier chez vous : la compilation doit avoir `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY` (c'est déjà le cas puisque le site se connecte à votre base).
- Les codes promo (`/api/promo/apply`) créditent maintenant le joueur connecté d'après sa session, et non plus un identifiant envoyé par le téléphone.

## 5. Page /login
- Barre d'en-tête (logo, « Français », « Assistance ») retirée ; bloc « Espace administrateur » retiré.
- Formulaire compact et centré.
- L'administrateur se connecte uniquement par `/admin`, qui affiche son propre formulaire quand personne n'est connecté.

## 6. Retrait minimum
- `MIN_WITHDRAW = 2000` (inchangé dans `src/lib/rules.ts`) ; la valeur par défaut des réglages suit maintenant cette constante.
- Nouveau script `sql/pending/003-retrait-minimum-2000.sql`.

## 7. Contenus simulés retirés
- Supprimés : `DemoActivity`, `DemoWithdrawals`, `LiveFeed`, `flags.ts` (`SHOW_SIMULATED`), `sim-names.ts`, la ligne « Exemple simulé » des vignettes, la liste « joueurs simulés » du jeu Crash, `demo-reviews.ts` et `demo-reviews-more.ts`.
- `Reviews` n'affiche plus que les vrais avis des joueurs, après modération ; rien n'est affiché à la place des avis de démonstration.

## Version
`APP_VERSION = "v43-2026-12-15"`, `APP_BUILD = 43` dans `src/lib/update.ts`, identiques dans `public/version.json` et `public/sw.js` (test `version-sync`).

## Scripts SQL à exécuter
Voir `sql/README.md` : `001`, `002` (s'ils ne l'ont pas encore été), puis `003`.

## Non traité dans cette livraison
Le reste du cahier des charges : assistance `/assistant` et espace `/agent`, alertes Telegram et Web Push, niveaux de fidélité, mise à jour obligatoire contrôlée par le serveur, suppression des bonus, thème crème, nuage animé, pièce d'identité à partir de 10 000 F.

## Lot 1 (reprise) — Bandeau et connexion
- Bandeau « Flash info » : il défile maintenant réellement (boucle continue sans saut, pause au toucher/survol, statique si « Réduire les animations » est activé). Toujours affiché sur toutes les pages.
- Page /login : logo plus grand, largeur resserrée (340 px), titres plus petits, hauteur calée sous le bandeau, aucun bloc administrateur ni en-tête.

## Lot 2 — Connexion (réduite), URL masquées, thème crème
- /login : logo réduit (28 px, au lieu de 44), plus de texte sous le logo, espacements resserrés, page alignée en haut.
- Parrainage : le champ « Lien » n'affiche plus l'adresse, seulement « Copier mon lien » (le lien reste copié au clic, ni affiché ni en infobulle). Le code reste visible.
- Nouveau thème « Crème » (#fff7ea) dans les réglages ; les 5 thèmes d'origine sont inchangés.

## Lot 3 — Rectificatif
- Parrainage : retour à l'affichage d'origine du lien (la demande portait sur l'application installée, pas sur le parrainage).
- Application installée : `manifest.webmanifest` → `start_url: "/"`, `scope: "/"`, `display: "standalone"` + `display_override: ["standalone"]`.

## Lot 4 — Page /login refaite
- Structure : marque discrète (petit logo + « Free Gain »), puis une seule carte compacte (360 px max) centrée à l'écran : barre de progression en 3 étapes, titre, champ, bouton. Liens Conditions / Confidentialité / FAQ sous la carte.
- Le bouton « Modifier / Changer de numéro » n'apparaît qu'aux étapes 2 et 3. Aucune bannière, aucun en-tête, aucun accès administrateur. La logique de connexion est inchangée.

## Lot 3 — Pièce d'identité 10 000 F, niveaux de fidélité, nuage
- Pièce d'identité dès 10 000 F (`KYC_FROM`, `src/lib/rules.ts`, réglage par défaut, tests mis à jour) ; nouveau script `sql/pending/004-kyc-10000.sql` (retraits). Dépôts : seul le niveau de contrôle côté application change, pas de script base.
- Niveaux de fidélité (8 paliers) : `LOYALTY_LEVELS` / `loyaltyLevel()`, badge et barre de progression sur le Profil (remplace « Niveau Bronze » écrit en dur). Calculé sur le compteur `wagered` du store.
- Nuage animé : `src/components/AnimatedCloud.tsx` + `.css` (ajout pur, pas encore placé dans une page : il servira d'avatar à `/assistant`).
