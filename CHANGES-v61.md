# Free Gain v61 — FREE GAIN TV (football gratuit, sources officielles)

## Ce qui est ajouté
- Rubrique **/tv** (« FREE GAIN TV ») : un seul lecteur YouTube IFrame Player (domaine youtube-nocookie), badge LIVE, équipes, compétition, score, statut (EN DIRECT / À VENIR / TERMINÉ), listes horizontales « En direct », « Prochains matchs », « Rediffusions » (seulement si autorisées), bouton « Match précédent ».
- Changer de match charge la nouvelle vidéo dans le MÊME lecteur (`loadVideoById`) sans changer de page ni ouvrir YouTube. Aucune lecture automatique à l'ouverture : la lecture ne démarre qu'après un toucher sur un match.
- Erreurs de lecture (vidéo privée/retirée, intégration interdite, indisponible dans le pays, lecteur bloqué) : message clair + bouton Réessayer.
- Accès : icône TV dans l'en-tête (mobile et ordinateur) + entrée « Free Gain TV » dans le menu latéral. La barre du bas (5 cases) n'est pas modifiée.
- Onglet admin **TV** : chaînes officielles à surveiller, synchronisation, recherche d'un direct, ajout manuel avec vérification du lien, modification, activation/désactivation, suppression.
- Table `tv_streams` (SQL **014**, lecture publique des seules diffusions actives et non refusées ; écriture réservée à `is_admin`). Aucune ligne fictive insérée.

## Recherche automatique (gratuite)
- Secret Worker facultatif **YOUTUBE_API_KEY** (clé gratuite, API YouTube Data v3, quota gratuit 10 000 unités/jour). Jamais dans le code.
- Chaînes officielles configurées dans l'admin : lecture de leurs dernières vidéos (≈ 2 unités par chaîne), au plus toutes les 15 min, déclenchée quand le catalogue est consulté.
- Import automatique seulement si la vidéo est publique, intégrable, en direct ou programmée, ET que son titre est de la forme « A vs B ». Sinon rien n'est inventé : l'admin ajoute le lien à la main.
- Les diffusions déjà au catalogue sont remises à jour (statut, horaire) ; une vidéo devenue privée, retirée ou non intégrable est masquée.
- Sans clé : l'ajout manuel fonctionne quand même (vérification gratuite par oEmbed : public + intégrable ; le statut « en direct » n'est alors pas vérifiable).
- FIFA+ : pas de lecteur intégrable public documenté → non intégré. Seules les vidéos YouTube sont acceptées.

## À faire
1. Exécuter `sql/pending/014-free-gain-tv.sql` dans Supabase (SQL Editor → Run).
2. (Recommandé) ajouter le secret `YOUTUBE_API_KEY` au Worker Cloudflare, puis Admin → TV → ajouter les chaînes officielles → Synchroniser.
3. Version 61 (update.ts, version.json, sw.js synchronisés).

## Vérifié / NON vérifié
- Vérifié : `tsc` sans erreur, 78 tests (dont 5 nouveaux sur les liens et titres), compilation de production réussie.
- NON vérifié : lecture d'un vrai direct officiel dans le lecteur sur Android et iOS, droits admin avec une vraie base, quota YouTube réel. Ces tests exigent un appareil, la base et la clé. FREE GAIN TV ne doit pas être considéré opérationnel avant ce test.
