#!/usr/bin/env bash
set -Eeuo pipefail

F="IDENTIFIANTS-A-REMPLIR.env"

[ -f "$F" ] || {
  echo "ERREUR : fichier $F introuvable."
  exit 1
}

echo "Vérification des identifiants..."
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
    echo "ERREUR : nom de variable invalide."
    exit 1
  }

  COUNT=$((COUNT + 1))
done < "$F"

[ "$COUNT" -gt 0 ] || {
  echo "ERREUR : aucun identifiant renseigné."
  exit 1
}

echo "$COUNT identifiant(s) vérifié(s)."
echo "Configuration Cloudflare à effectuer via le Dashboard."
echo "Aucun secret n'a été envoyé depuis Android."
