# Correctifs Groq + Cloudflare (sur la v58)

- Groq : modèle par défaut `openai/gpt-oss-120b` (remplace `llama-3.3-70b-versatile`) dans `src/lib/assistant.server.ts`
  (fournisseur Groq et fournisseur `AI_API_KEY` avec une clé `gsk_`). Repli conservé : `llama-3.1-8b-instant`. `GROQ_MODEL` reste prioritaire.
  gpt-oss est un modèle « raisonnement » : l'appel utilise `max_completion_tokens` (+1024 de marge) et `reasoning_effort: "low"`, sinon la réponse pouvait être vide.
- Cloudflare : nouvel outil `scripts/fg-tools.mjs` (Node, sans dépendance, API REST). Lecture du fichier d'identifiants tolérant
  (CRLF, guillemets, espaces, `export`, BOM, **dernière ligne sans saut de ligne** — cause probable de « Account ID absent » avec l'ancienne boucle `read`).
- `installer-identifiants.sh`, `termux-ia-telegram.sh`, `tester-telegram.sh`, `update-telegram.sh` : plus de Wrangler, plus de `/tmp`, exécutables depuis le dossier du projet.
- `deployer.sh` : déploiement 100 % automatique (tests, secrets, commit, push, diagnostic).
- `.github/workflows/ci.yml` (compilation + tests) et `deploy.yml` (déploiement manuel via Wrangler chez GitHub).
