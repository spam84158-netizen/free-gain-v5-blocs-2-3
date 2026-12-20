# v67 — 20 décembre 2026

## 1. Tous les champs de montant : on peut effacer et retaper
- Avant : effacer une mise ou un montant remettait aussitôt « 0 » (ou 1,01 pour les cotes) et le champ était perdu.
- Maintenant (nouveau composant `src/components/fg/NumberField.tsx`) : le champ peut être entièrement vidé, le contenu est sélectionné au toucher (on tape directement par-dessus), et les chiffres sont groupés (10 000).
- Branché sur : mises de tous les jeux (`StakePanel`), mise du coupon (`BetSlip`), montant de dépôt (`PayFlow`), investissement et retrait d'investissement (`invest.tsx`), réglages de relance auto du Crash.
- Cote « Retrait auto » du Crash : déjà corrigée en v66 (validation du minimum 1,01 seulement en quittant le champ).

## 2. Style des chiffres
- Les chiffres (classe `num`, utilisée partout : soldes, cotes, mises) n'utilisent plus la police à chasse fixe JetBrains Mono, large et « machine à écrire », mais la police du site (DM Sans) avec chiffres alignés (tabulaires) : même aspect que le reste du texte, colonnes toujours bien alignées.
- Un seul réglage dans `src/styles.css` (`@utility num`) : pour revenir en arrière ou changer de police, c'est la seule ligne à modifier.

## Version 67
`update.ts`, `public/version.json`, `public/sw.js` synchronisés en **v67-2026-12-20** : mise à jour chez tous les joueurs à l'ouverture. Aucun SQL.

## Vérifié / NON vérifié
Vérifié : syntaxe TypeScript. NON vérifié (pas de réseau) : `bun install && bun run test && bun run build`, rendu visuel sur téléphone.
