#!/usr/bin/env bash
# Remplace le nom et le lien Telegram dans le code (valeur par défaut).
# Usage : ./update-telegram.sh   (à lancer à la racine du projet)
set -euo pipefail
cd "$(dirname "$0")"
NEW_NAME="Free Gain 2"
NEW_URL="https://t.me/SeenXgc"
FILE="src/lib/settings.ts"

sed -i \
  -e "s#name: \"SeenSnow Cloud\"#name: \"${NEW_NAME}\"#" \
  -e "s#url: \"https://t.me/SeenSnow_Cloud\"#url: \"${NEW_URL}\"#" \
  "$FILE"

if grep -rIq "SeenSnow" src; then echo "ATTENTION : ancien nom encore présent"; exit 1; fi
grep -n "telegram: { enabled" "$FILE"
echo "OK : code mis à jour. Exécutez aussi SQL-V25.sql dans Supabase pour la valeur en ligne."
