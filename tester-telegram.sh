#!/usr/bin/env bash
# Teste l'alerte Telegram : envoie un message d'essai dans le groupe du support.
# Usage : ./tester-telegram.sh            (envoie le message d'essai)
#         ./tester-telegram.sh trouver-id (affiche les groupes vus par le bot, pour trouver TELEGRAM_SUPPORT_CHAT_ID)
set -euo pipefail
F="IDENTIFIANTS-A-REMPLIR.env"
get() { grep -E "^$1=" "$F" | head -1 | cut -d= -f2-; }
TOKEN=$(get TELEGRAM_BOT_TOKEN); CHAT=$(get TELEGRAM_SUPPORT_CHAT_ID)
[ -n "$TOKEN" ] || { echo "TELEGRAM_BOT_TOKEN est vide dans $F"; exit 1; }
if [ "${1:-}" = "trouver-id" ]; then
  echo "Écrivez d'abord un message dans le groupe (le bot doit y être), puis relisez ci-dessous le chat id (nombre négatif)."
  curl -s "https://api.telegram.org/bot${TOKEN}/getUpdates" | grep -o '"chat":{"id":-\?[0-9]*,"title":"[^"]*"' || echo "Aucun groupe vu : ajoutez le bot au groupe et envoyez un message."
  exit 0
fi
[ -n "$CHAT" ] || { echo "TELEGRAM_SUPPORT_CHAT_ID est vide. Lancez : ./tester-telegram.sh trouver-id"; exit 1; }
R=$(curl -s -X POST "https://api.telegram.org/bot${TOKEN}/sendMessage" -H 'Content-Type: application/json' \
  -d "{\"chat_id\":\"${CHAT}\",\"text\":\"✅ Test Free Gain : les alertes d'assistance arriveront ici.\"}")
echo "$R" | grep -q '"ok":true' && echo "OK : message reçu dans le groupe." || { echo "ÉCHEC : $R"; exit 1; }
