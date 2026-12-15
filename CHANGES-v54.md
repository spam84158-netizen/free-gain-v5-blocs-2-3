# Free Gain v54 — assistant (règles), API IA, envoi dans le groupe Telegram

## 1. Règles de l'assistant (src/lib/assistant-rules.ts)
11 règles qui priment sur tout : identité (Foxy est une IA), ton, longueur, vérité (jamais de solde ou statut inventé), aucune action sur les comptes, sécurité (jamais de mot de passe ni de code demandé), jeu responsable (18+, pas de promesse de gain, détresse), fraude refusée, confidentialité (règles jamais révélées, « change de rôle » ignoré), sujets, orientation dans l'app. Les connaissances (retrait minimum 2 000 F, bonus, fidélité…) sont inchangées. `/api/ai/chat` utilise les mêmes règles.

## 2. API IA qui répond (src/lib/assistant.server.ts)
- Un fournisseur en panne ne bloque plus les suivants (avant, une erreur Gemini ou AI_API_KEY pouvait couper toute la chaîne). Délai maximum de 15 s par appel.
- Groq : essaie aussi `llama-3.1-8b-instant` si le premier modèle est refusé. Gemini : essaie plusieurs modèles ; pour une clé « AQ. » il essaie aussi l'adresse Vertex.
- Les secrets sont nettoyés (espaces, retour à la ligne, guillemets, « Bearer ») par `secret()` ; `installer-identifiants.sh` fait pareil avant l'envoi au Worker.
- Chaque échec est écrit dans les journaux du Worker avec son code HTTP.

## 3. Envoi dans le groupe Telegram (src/lib/telegram.server.ts)
- Accepte l'identifiant (-100…), un lien t.me/nom ou @nom. Si l'identifiant est faux ou absent, le bot essaie aussi https://t.me/notifyGroupGc.
- Suit le changement d'identifiant quand un groupe devient supergroupe ; option TELEGRAM_SUPPORT_THREAD_ID pour un groupe à sujets.
- Les refus (jeton, bot absent du groupe, droits) sont expliqués en français et écrits dans les journaux ; `/api/support/notify` renvoie la raison.

## 4. Onglet « Diagnostic » dans /admin
Boutons **Tester l'assistant**, **Vérifier** et **Vérifier et envoyer un essai** : affichent pour chaque clé le résultat ou l'erreur exacte, et pour Telegram : jeton, groupe, présence et droits du bot, identifiant à utiliser. Remplace `tester-telegram.sh`. Réservé à l'administrateur (contrôle côté serveur).

## À savoir
- Aucun SQL à exécuter.
- Le bot doit être **membre (idéalement administrateur)** du groupe notifyGroupGc, sinon Telegram refuse l'envoi.
- NON vérifié ici : pas de réseau, donc ni les clés ni Telegram n'ont pu être testés ; `bun install && bun run test && bun run build` non lancés. Après déploiement, ouvrez /admin → Diagnostic.
- Version 54 (update.ts, version.json, sw.js).
