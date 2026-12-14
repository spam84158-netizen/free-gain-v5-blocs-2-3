# Free Gain v38 — rapport honnête par rapport au cahier des charges final

Légende : FAIT = codé et contrôlé par tests automatiques ou essai réel · FAIT, À VÉRIFIER CHEZ VOUS = codé, mais dépend de votre base ou de vos comptes, non testable ici · NON FAIT = pas dans cette version.

| N° | Demande | État |
|---|---|---|
| 1 | Mise à jour obligatoire (écran plein écran, blocage serveur, APK) | NON FAIT. Le système existant (détection de version, rechargement, service worker) est conservé ; numéro de version passé en v38. |
| 2 | Installation facultative | FAIT, À VÉRIFIER CHEZ VOUS sur téléphone : dépôts et retraits possibles dans le navigateur après « Continuer sur le site ». |
| 3 | Vrais sons pour les 52 jeux | NON FAIT. Les sons actuels (générés par l'appareil, `src/lib/sfx.ts`) sont conservés. Des fichiers audio sous licence commerciale et un test jeu par jeu sur Android restent à faire. |
| 4 | Dimensions moyennes / responsive | NON FAIT dans cette version (le travail de la v37 est conservé). |
| 5 | Générateur de cotes football | FAIT : 8 tests + essai sur 90 vrais matchs (3 240 options entre 1,02 et 3,00). Écran Admin et pari réel : À VÉRIFIER CHEZ VOUS après `001`. |
| 6 | Coupons cliquables, fiche du match | FAIT, À VÉRIFIER CHEZ VOUS avec un vrai coupon. La lecture d'un match terminé chez le fournisseur a été essayée sur un match réel. |
| 7 | Assistant : un seul accès, page dédiée | NON FAIT. L'assistant actuel est conservé (bouton d'en-tête + bouton flottant). |
| 8 | IA Grok | NON FAIT. À savoir : l'API Grok (xAI) est payante à l'usage ; je n'ai pas vérifié d'offre gratuite durable, donc aucune n'est annoncée. L'assistant actuel passe par le fournisseur d'IA déjà configuré côté serveur. |
| 9 | Agents humains, transfert, notifications push | NON FAIT. |
| 10 | Parrainage individuel, richfreegain.com | FAIT, À VÉRIFIER CHEZ VOUS après `002` : le script n'a pas pu être exécuté ici. |
| 11 | Investissement préservé | FAIT : aucune règle, aucun calcul, aucun délai modifié. Seule l'entrée « déposer pour investir » ne force plus l'installation. |
| 12 | SQL classés | FAIT : `sql/executed/`, `sql/pending/`, `sql/README.md`. |
| 13 | Architecture préservée | FAIT : aucune dépendance, aucun secret, aucune variable d'environnement, aucune route supprimés. |
| 14 | Sécurité | Contrôles existants conservés. Limite connue des cotes : voir CHANGES-v38.md, « Non vérifié ici ». |

## Points de risque avant argent réel
- Cotes Free Gain : ce sont vos prix, pas ceux du fournisseur. Aucune limite d'exposition par match ou par joueur n'existe encore ; à prévoir avant un usage intensif.
- `sql/pending/002-parrainage.sql` suppose que `profiles`, `kyc_requests` et `wallet_credits` existent et que `referrals`, si elle existe, a les colonnes `referrer_id`, `referred_id`, `status`, `reward`, `created_at`. À confirmer dans votre base.
- La création du profil à l'inscription n'est pas dans les fichiers : si un profil est créé plus de 7 jours avant la première connexion, le parrainage par lien est refusé.

## Contrôles effectués ici
- 61 tests automatiques réussis, vérification des types sans erreur.
- Essais réels : liste des matchs du jour, calcul des cotes, lecture d'un match terminé.
- Non fait ici : navigation dans l'application connectée, écran Admin, dépôt, pari, parrainage de bout en bout, scripts SQL (pas d'accès à votre Supabase ni à vos comptes).
