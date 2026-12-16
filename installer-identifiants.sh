
#!/usr/bin/env bash
# Envoie les identifiants vers les secrets du Worker free-gain.
# Compatible Android / Termux, sans Wrangler.

set -Eeuo pipefail

cd "$(dirname "$0")"

command -v node >/dev/null 2>&1 || {
  echo "ERREUR : Node.js absent. Installe-le avec : pkg install nodejs"
  exit 1
}

[ -f "scripts/fg-tools.mjs" ] || {
  echo "ERREUR : scripts/fg-tools.mjs introuvable."
  exit 1
}

exec node scripts/fg-tools.mjs secrets
