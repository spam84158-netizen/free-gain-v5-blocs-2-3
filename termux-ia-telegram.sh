#!/usr/bin/env bash
# =====================================================================
#  FREE GAIN — Répare l'assistant IA et les alertes Telegram (Termux)
#  À lancer depuis le dossier du projet :   bash termux-ia-telegram.sh
#  Les clés sont lues dans IDENTIFIANTS-A-REMPLIR.env (jamais modifiées, jamais affichées).
#  Étapes : 1) test direct de chaque clé depuis le téléphone (Cloudflare, Groq, Gemini, Telegram)
#           2) envoi des secrets au Worker via l'API REST Cloudflare (pas de Wrangler)
#           3) déploiement : git push (build fait côté Cloudflare / GitHub, jamais sur le téléphone)
#           4) diagnostic fait PAR le Worker lui-même
#  Mode automatique, sans aucune question :  bash termux-ia-telegram.sh --auto   (ou bash deployer.sh)
#  Aucun fichier dans /tmp : tout passe par Node, sans fichier temporaire.
# =====================================================================
cd "$(dirname "$0")" || exit 1
ENVF="IDENTIFIANTS-A-REMPLIR.env"
T="node scripts/fg-tools.mjs"
G="\033[32m"; R="\033[31m"; Y="\033[33m"; N="\033[0m"
ko(){ echo -e "${R}❌ $*${N}"; }; wa(){ echo -e "${Y}⚠️  $*${N}"; }

[ -f "$ENVF" ] || { ko "Fichier $ENVF introuvable (lancez le script depuis le dossier du projet)."; echo "   → recréez $ENVF à partir de votre sauvegarde ou du fichier modele-identifiants.txt livré à part."; exit 1; }
[ -f scripts/fg-tools.mjs ] || { ko "scripts/fg-tools.mjs introuvable (lancez le script depuis le dossier du projet)."; exit 1; }
if ! command -v node >/dev/null 2>&1; then
  if command -v pkg >/dev/null 2>&1; then echo "Installation de nodejs…"; pkg install -y nodejs >/dev/null 2>&1 || true; fi
  command -v node >/dev/null 2>&1 || { ko "Node.js indisponible. Termux : pkg install nodejs"; exit 1; }
fi

echo; echo "════ 1) TEST DIRECT DES CLÉS (depuis votre téléphone) ════"
CF_OK=0; $T cf-check && CF_OK=1
$T groq-test || true
$T gemini-test || true
$T telegram-test --send || true

echo; echo "════ 2) ENVOI DES SECRETS AU WORKER (API REST Cloudflare) ════"
if [ "$CF_OK" = 1 ]; then $T secrets || wa "Envoi incomplet : lisez les lignes ❌ ci-dessus."
else wa "Envoi ignoré : corrigez d'abord Cloudflare (étape 1)."; fi

echo; echo "════ 3) DÉPLOIEMENT ════"
echo "Le déploiement ne passe plus par Wrangler sur le téléphone : il se fait par git push (ou GitHub Actions > Deploy > Run workflow)."
if command -v git >/dev/null 2>&1 && git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  git status --short | head -10
  if [ "${1:-}" = "--auto" ]; then A=o; else read -r -p "Lancer « git push origin main » maintenant ? (o/N) " A; fi
  if [ "$A" = "o" ] || [ "$A" = "O" ]; then
    if [ -n "$(git status --porcelain)" ]; then git add -A && git commit -q -m "Déploiement automatique Free Gain" || wa "Commit impossible (nom/e-mail git non configurés ?)"; fi
    git push origin main || ko "git push en échec."
    [ "${1:-}" = "--auto" ] && { echo "Attente du déploiement (60 s)…"; sleep 60; }
  else wa "Push ignoré."; fi
else wa "Dossier sans dépôt git : poussez le projet vers GitHub depuis votre dossier habituel."; fi

echo; echo "════ 4) DIAGNOSTIC FAIT PAR LE WORKER (la vérité du site en ligne) ════"
sleep 3
$T diag || true
echo; echo "Si une ligne ❌ apparaît, copiez-la : elle dit exactement quoi corriger."
