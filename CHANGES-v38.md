# Free Gain v38 — cotes Free Gain, parrainage individuel, coupons détaillés, SQL classés

Voir aussi `RAPPORT-FINAL-v38.md` : ce qui est fait, ce qui reste, ce qui n'a pas pu être testé.

# 1. Générateur de cotes football

## Ce qui change
- **Free Gain calcule ses propres cotes** pour tous les matchs de football, toutes les compétitions et tous les marchés (1X2, double chance, remboursé si nul, les deux équipes marquent, totaux, pair/impair, totaux par équipe, handicaps).
- Quand le générateur est actif, **les cotes du fournisseur ne sont plus jamais envoyées au téléphone**. Elles restent sur le serveur et servent seulement à estimer la force des équipes. Les matchs que le fournisseur ne cote pas reçoivent aussi des cotes Free Gain.
- Les cotes varient d'un match à l'autre et d'une option à l'autre (favori, outsider, score et minute en direct), et restent **toujours entre votre cote minimale et votre cote maximale**.
- Un résultat impossible ou déjà acquis en direct (ex. « plus de 0,5 but » après un but) est fermé.

## Réglages : Admin → Cotes → « Générateur de cotes Free Gain »
- Activer / désactiver la génération personnalisée.
- Cote minimale et cote maximale.
- Méthode : **Intervalle** (cotes réparties entre min et max) ou **Cote de référence** (cotes autour d'une valeur).
- Écart entre favori et outsider (0 à 100 %).
- Valeurs de référence (1.02, 1.03, 1.05, 1.10, 1.20, 1.50, 2.00, 3.00 par défaut, modifiables) et option « N'utiliser que ces valeurs ».
- Protection : aucune cote plus généreuse que la chance réelle du résultat (marge de 7 %).
- **Enregistrer** : les réglages s'appliquent tout de suite à tous les matchs.
- **Appliquer à tous les matchs** : enregistre, recalcule tout immédiatement et garde une trace des cotes calculées.
- Tant que le générateur est actif, les cotes saisies match par match et les cotes par défaut sont en pause.

## Coupons
- Au moment de valider, le serveur recalcule chaque cote. Si elle est identique, le coupon est enregistré avec cette cote ; sinon le coupon est mis à jour avec la nouvelle cote et le joueur doit valider de nouveau. Une sélection fermée est retirée.
- L'historique et le détail des paris affichent la cote enregistrée dans le coupon.
- La base refuse toute cote hors de vos limites (fonction `place_bet`).

## Traçabilité
- `odds_config_history` : chaque enregistrement de réglages (numéro de version, valeurs, date, administrateur).
- `odds_generated` : cotes calculées par match et par version (bouton « Appliquer à tous les matchs »).
- Chaque sélection d'un coupon garde la version des réglages, la probabilité estimée et l'origine de l'estimation.
- Journal d'activité : action `odds.engine_saved`.

## À faire avant de publier
1. Exécuter une fois `sql/pending/001-generateur-cotes.sql` dans l'éditeur SQL de votre Supabase. Sans ce script, l'application fonctionne comme avant et le générateur ne peut pas être activé.
2. Vérifier que `SUPABASE_URL` et `SUPABASE_PUBLISHABLE_KEY` sont bien définies côté serveur sur votre hébergement (déjà nécessaires pour Wave). Sans elles, aucune cote n'est affichée.
3. Admin → Cotes : régler, activer, « Appliquer à tous les matchs ».

## Fichiers
- `src/lib/fixtures.server.ts` : données sportives réelles (aucune cote affichée).
- `src/lib/odds-engine.ts` : calcul des cotes (séparé des données sportives).
- `src/lib/odds.server.ts`, `src/lib/live.functions.ts`, `src/lib/bets.functions.ts` : application côté serveur et vérification des paris.
- `src/components/fg/OddsEngineAdmin.tsx` : réglages.

## Contrôles effectués
- 61 tests réussis (53 d'origine + 8 nouveaux sur les limites, le remplacement des cotes fournisseur et la vérification des sélections).
- Essai sur les vrais matchs du jour : 90 matchs, 3 240 options, toutes entre 1,02 et 3,00.

## Non vérifié ici
- L'écran Admin, l'enregistrement d'un vrai pari et le script SQL sur votre base : votre Supabase et vos comptes ne sont pas accessibles depuis ici.
- Limite connue : un appel direct à la base (hors application) reste borné par vos limites min/max, mais n'est pas recalculé match par match. Fermer ce point demande la clé de service Supabase côté serveur.

# 2. Parrainage individuel
- Chaque compte reçoit un code personnel, unique et permanent (ex. `FG7K92X`), créé par la base avec contrainte d'unicité et gestion des collisions. L'ancien code commun `FOX-7A21` et les faux filleuls d'exemple ont été retirés.
- Lien : `https://richfreegain.com/?ref=CODE` (domaine centralisé dans `src/lib/site.ts`).
- Le code du lien est gardé pendant l'inscription, puis le serveur rattache le compte au parrain (`claim_referral`) : pas d'auto-parrainage, un seul parrain, non modifiable ensuite, code inconnu refusé, compte de plus de 7 jours refusé.
- Page Parrainage : code, lien, inscrits, ayant déposé, éligibles (vérifié + dépôt), récompenses reçues, liste réelle des filleuls.
- Aucune règle financière modifiée : aucune récompense n'est versée automatiquement.
- À faire : exécuter `sql/pending/002-parrainage.sql`. Avant cela, la page affiche « Code indisponible » au lieu d'un faux code.

# 3. Coupons et fiche du match
- Chaque événement d'un coupon est cliquable et ouvre la fiche du match.
- Les nouveaux coupons gardent la fiche réelle de la rencontre : équipes, logos officiels du fournisseur sportif, compétition, date et heure.
- Un match terminé ou ancien s'ouvre aussi : équipes, logos, compétition, date, statut et score relus chez le fournisseur ; aucune donnée inventée.
- La fiche du match affiche « Vos paris sur ce match » avec le marché, l'option et la cote enregistrée.
- Les anciens coupons sont conservés tels quels (ils s'affichent sans logos, mais restent cliquables).

# 4. Installation facultative
- Le site fonctionne sans installer l'application : après « Continuer sur le site sans installer », dépôts et retraits s'ouvrent normalement dans le navigateur (avant, ils exigeaient l'application installée).
- L'invitation à installer reste proposée ; le choix est mémorisé sur l'appareil.

# 5. Scripts SQL
- `sql/executed/` : anciens scripts déjà exécutés (ne pas relancer). `sql/pending/` : 001 puis 002. Ordre et vérifications dans `sql/README.md`.
