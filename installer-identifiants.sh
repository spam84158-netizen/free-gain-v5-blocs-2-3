#!/usr/bin/env bash
# Envoie les identifiants de IDENTIFIANTS-A-REMPLIR.env vers les secrets du Worker "free-gain".
set -euo pipefail
F="IDENTIFIANTS-A-REMPLIR.env"
[ -f "$F" ] || { echo "Fichier $F introuvable"; exit 1; }
TMP=$(mktemp); trap 'rm -f "$TMP"' EXIT
echo "{" > "$TMP"; first=1
while IFS='=' read -r k v; do
  [[ -z "$k" || "$k" =~ ^# ]] && continue
  v="${v//$'\r'/}"; v="${v#"${v%%[![:space:]]*}"}"; v="${v%"${v##*[![:space:]]}"}"   # retire retour à la ligne et espaces
  v="${v#\"}"; v="${v%\"}"; v="${v#\'}"; v="${v%\'}"                              # retire les guillemets collés par erreur
  v="${v//\"/\\\"}"; [ -z "$v" ] && continue
  [ $first -eq 0 ] && echo "," >> "$TMP"; first=0
  printf '"%s":"%s"' "$k" "$v" >> "$TMP"
done < "$F"
echo "}" >> "$TMP"
npx wrangler secret bulk "$TMP"
echo "OK : identifiants envoyés. Les valeurs vides ont été ignorées."
