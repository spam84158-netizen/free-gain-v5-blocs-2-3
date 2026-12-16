# Free Gain v60 — la mise à jour ne déconnecte plus

## Cause trouvée (src/lib/session-backup.ts, src/lib/auth.tsx)
La copie de secours de la connexion était écrite dans IndexedDB SANS attendre la fin de l'écriture. Quand la mise à jour
rechargeait la page aussitôt, l'écriture était coupée : la copie gardait un ancien jeton, déjà remplacé par le renouvellement.
Au démarrage, la reprise lisait cette copie périmée (IndexedDB passait avant le cookie), le serveur la refusait, et le code
EFFAÇAIT la copie puis renvoyait le joueur sur /login.

## Corrections
- Le rechargement (mise à jour automatique ou bouton « Mettre à jour ») attend maintenant la fin de l'écriture de la copie (2 s maximum).
- La reprise essaie TOUTES les copies (le cookie, toujours à jour, d'abord, puis IndexedDB) avant de renoncer.
- Une copie refusée n'est plus effacée automatiquement (un autre onglet peut être en train de la renouveler) et n'est pas réessayée en boucle.
- Seule la déconnexion voulue (Profil → Se déconnecter) efface la connexion.
- NON vérifié sur un vrai téléphone.

## Autres
- Test `rules.test.ts` mis à jour (pièce d'identité exigée dès 10 000 F, comme dans les règles actuelles). Plus aucune erreur de type, 73 tests passent.
- Version 60 (update.ts, version.json, sw.js synchronisés). Aucun SQL à exécuter.
