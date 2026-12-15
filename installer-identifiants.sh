#!/usr/bin/env bash
set -Eeuo pipefail

F="IDENTIFIANTS-A-REMPLIR.env"
[ -f "$F" ] || { echo "ERREUR : $F introuvable"; exit 1; }

COUNT=0
while IFS='=' read -r KEY VALUE || [[ -n "${KEY:-}" ]]; do
  [[ -z "${KEY:-}" || "$KEY" =~ ^[[:space:]]*# ]] && continue
  KEY="${KEY//$'\r'/}"
  VALUE="${VALUE//$'\r'/}"
  VALUE="${VALUE#"${VALUE%%[![:space:]]*}"}"
  VALUE="${VALUE%"${VALUE##*[![:space:]]}"}"
  VALUE="${VALUE#\"}"
  VALUE="${VALUE%\"}"
  VALUE="${VALUE#\'}"
  VALUE="${VALUE%\'}"
  [[ -z "$VALUE" ]] && continue
  [[ "$KEY" =~ ^[A-Za-z_][A-Za-z0-9_]*$ ]] || {
    echo "ERREUR : variable invalide"; exit 1;
  }
  COUNT=$((COUNT + 1))
done < "$F"

[ "$COUNT" -gt 0 ] || { echo "ERREUR : aucun identifiant"; exit 1; }

echo "$COUNT identifiant(s) vérifié(s)."
echo "Aucun secret transmis depuis Android."
echo "Configuration des secrets à effectuer dans Cloudflare Dashboard."
