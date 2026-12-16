#!/usr/bin/env bash
# Envoie les identifiants de IDENTIFIANTS-A-REMPLIR.env vers les secrets du Worker "free-gain"
# via l'API REST Cloudflare (aucun Wrangler : compatible Android/Termux).
# Usage (depuis le dossier du projet) :  bash installer-identifiants.sh
set -euo pipefail
cd "$(dirname "$0")"
command -v node >/dev/null 2>&1 || { echo "Node.js absent. Termux : pkg install nodejs"; exit 1; }
exec node scripts/fg-tools.mjs secrets
