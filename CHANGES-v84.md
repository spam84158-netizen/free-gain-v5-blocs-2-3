# v84 — 20 décembre 2026

## CAUSE TROUVÉE : le site ne se mettait plus à jour depuis la v64
Le déploiement GitHub (`.github/workflows/deploy.yml`) lance les tests AVANT de compiler et de publier. Un test échouait depuis la v64 :
la v64 a désactivé la pièce d'identité pour les retraits (`KYC_FOR_WITHDRAWALS = false`) mais le test « un retrait de 10 000 F ou plus exige une pièce »
attendait encore l'ancienne règle. Résultat : à chaque envoi (v65 … v83), les tests échouaient, le déploiement s'arrêtait, et richfreegain.com restait sur
une vieille version. Voilà pourquoi la page de mise à jour, le nouveau solde, les 3 intros… n'apparaissaient jamais chez personne.
- Corrigé : `src/test/rules.test.ts` suit maintenant l'interrupteur `KYC_FOR_WITHDRAWALS` au lieu de figer l'ancienne règle.
- Les 10 fichiers de tests ont été relancés ici (hors test de routage) : tous réussis.

## Page de mise à jour : plus jamais ratée au démarrage
`version-guard.ts` mémorise la mise à jour demandée ; `UpdateNotifier.tsx` la reprend en s'ouvrant. Avant, si l'écran n'était pas encore monté (profil en cours de lecture)
quand l'ordre partait, il fallait attendre le contrôle suivant (20 s).

## Reste de la v83 / v82 (inchangé)
Solde seulement sur Accueil / Matchs / Casino ; 3 intros ; notifications push (SQL 022) ; mise à jour obligatoire. Voir CHANGES-v83.md et CHANGES-v82.md.
Le SQL d'imposition de version est `sql/pending/023-imposer-v84.sql` (à lancer seulement quand le site affiche v84).

## Version 84
`update.ts`, `public/version.json`, `public/sw.js` en **v84-2026-12-20** (build 84).

## Vérifié / NON vérifié
Vérifié : tests unitaires (81 réussis, 0 échec), syntaxe de tous les fichiers, tous les imports existent, cohérence des 3 numéros de version.
NON vérifié : `bun install`, compilation de production, test de routage, affichage sur téléphone.
