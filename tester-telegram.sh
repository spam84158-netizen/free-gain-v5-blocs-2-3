#!/usr/bin/env bash
# Teste l'alerte Telegram : envoie un message d'essai dans le groupe du support.
# Usage : bash tester-telegram.sh              (envoie le message d'essai)
#         bash tester-telegram.sh trouver-id   (affiche les groupes vus par le bot, pour TELEGRAM_SUPPORT_CHAT_ID)
set -euo pipefail
cd "$(dirname "$0")"
command -v node >/dev/null 2>&1 || { echo "Node.js absent. Termux : pkg install nodejs"; exit 1; }
if [ "${1:-}" = "trouver-id" ]; then
  echo "Écrivez d'abord un message dans le groupe (le bot doit y être), puis relisez ci-dessous l'identifiant (nombre négatif)."
  exec node scripts/fg-tools.mjs telegram-find-id
fi
exec node scripts/fg-tools.mjs telegram-test --send
