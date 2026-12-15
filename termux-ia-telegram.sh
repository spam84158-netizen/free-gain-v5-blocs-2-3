#!/data/data/com.termux/files/usr/bin/bash
# =====================================================================
#  FREE GAIN — Répare l'assistant IA et les alertes Telegram (Termux)
#  À lancer à la RACINE du projet :   bash termux-ia-telegram.sh
#  Les clés sont lues dans IDENTIFIANTS-A-REMPLIR.env (déjà rempli).
#  Étapes : 1) test direct de chaque clé depuis le téléphone
#           2) envoi de tous les secrets au Worker Cloudflare
#           3) compilation + déploiement (si vous répondez o)
#           4) diagnostic fait PAR le Worker lui-même (la vraie réponse)
# =====================================================================
cd "$(dirname "$0")" || exit 1
ENVF="IDENTIFIANTS-A-REMPLIR.env"
SITE="https://richfreegain.com"
G="\033[32m"; R="\033[31m"; Y="\033[33m"; N="\033[0m"
ok(){ echo -e "${G}✅ $*${N}"; }; ko(){ echo -e "${R}❌ $*${N}"; }; wa(){ echo -e "${Y}⚠️  $*${N}"; }

[ -f "$ENVF" ] || { ko "Fichier $ENVF introuvable (lancez le script depuis le dossier du projet)."; exit 1; }
for t in curl node; do command -v $t >/dev/null 2>&1 || { echo "Installation de $t…"; pkg install -y $([ $t = node ] && echo nodejs || echo curl) >/dev/null 2>&1; }; done

# Lit une valeur et la nettoie (espaces, retours à la ligne, guillemets, « Bearer »).
getv(){ grep -E "^$1=" "$ENVF" | tail -1 | cut -d= -f2- | tr -d '\r' | sed -e "s/^[[:space:]\"']*//" -e "s/[[:space:]\"']*\$//" -e 's/^Bearer //'; }
# Appel HTTP : affiche le code et un extrait de la réponse.
call(){ local code; code=$(curl -s -m 25 -o /tmp/fg_r.txt -w "%{http_code}" "$@" 2>/dev/null); echo "$code"; }
snip(){ tr '\n' ' ' < /tmp/fg_r.txt | cut -c1-220; }

echo; echo "════ 1) TEST DIRECT DES CLÉS (depuis votre téléphone) ════"
GROQ=$(getv GROQ_API_KEY); GEM=$(getv GEMINI_API_KEY); TG=$(getv TELEGRAM_BOT_TOKEN); CHAT=$(getv TELEGRAM_SUPPORT_CHAT_ID)

if [ -z "$GROQ" ]; then wa "GROQ_API_KEY vide dans $ENVF"; else
  c=$(call https://api.groq.com/openai/v1/chat/completions -H "Authorization: Bearer $GROQ" -H "Content-Type: application/json" \
    -d '{"model":"llama-3.3-70b-versatile","max_tokens":20,"messages":[{"role":"user","content":"Réponds seulement OK"}]}')
  [ "$c" = 200 ] && ok "Groq : la clé fonctionne" || { ko "Groq : code $c — $(snip)"; [ "$c" = 401 ] && echo "   → clé refusée : créez-en une nouvelle sur console.groq.com/keys puis remplacez-la dans $ENVF"; }
fi
if [ -z "$GEM" ]; then wa "GEMINI_API_KEY vide (facultatif si Groq marche)"; else
  c=$(call "https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent" -H "x-goog-api-key: $GEM" -H "Content-Type: application/json" \
    -d '{"contents":[{"role":"user","parts":[{"text":"Réponds seulement OK"}]}]}')
  [ "$c" = 200 ] && ok "Gemini : la clé fonctionne" || { ko "Gemini : code $c — $(snip)"; case "$GEM" in AQ.*) echo "   → clé au format « AQ. » souvent refusée : créez une clé « AIza… » dans Google AI Studio.";; esac; }
fi
if [ -z "$TG" ]; then ko "TELEGRAM_BOT_TOKEN vide"; else
  c=$(call "https://api.telegram.org/bot$TG/getMe"); [ "$c" = 200 ] && ok "Telegram : jeton valide ($(snip | grep -o '"username":"[^"]*"'))" || ko "Telegram : jeton refusé (code $c) — $(snip)"
  if [ -n "$CHAT" ]; then
    c=$(call "https://api.telegram.org/bot$TG/sendMessage" -H "Content-Type: application/json" -d "{\"chat_id\":\"$CHAT\",\"text\":\"✅ Test depuis Termux : le bot peut écrire dans ce groupe.\"}")
    [ "$c" = 200 ] && ok "Telegram : message envoyé dans le groupe $CHAT" || { ko "Telegram : envoi refusé (code $c) — $(snip)"; echo "   → ajoutez le bot au groupe et rendez-le administrateur."; }
  else wa "TELEGRAM_SUPPORT_CHAT_ID vide"; fi
fi

echo; echo "════ 2) ENVOI DES SECRETS AU WORKER ════"
# Clé qui protège la page de diagnostic du site (créée une seule fois).
if [ -z "$(getv DIAG_KEY)" ]; then
  [ -n "$(tail -c1 "$ENVF")" ] && echo >> "$ENVF"
  echo "DIAG_KEY=$(node -e 'console.log(require("crypto").randomBytes(18).toString("hex"))')" >> "$ENVF"
  ok "DIAG_KEY créée"
fi
DIAG=$(getv DIAG_KEY)
TMP=$(mktemp); trap 'rm -f "$TMP" /tmp/fg_r.txt' EXIT
node -e '
const fs=require("fs");const o={};
for(const l of fs.readFileSync(process.argv[1],"utf8").split(/\r?\n/)){
  if(!l.trim()||l.trim().startsWith("#"))continue;
  const i=l.indexOf("=");if(i<1)continue;
  const k=l.slice(0,i).trim();let v=l.slice(i+1).trim().replace(/^["\x27`]+|["\x27`]+$/g,"").replace(/^Bearer\s+/i,"").trim();
  if(v)o[k]=v;}
fs.writeFileSync(process.argv[2],JSON.stringify(o));console.log("Secrets envoyés : "+Object.keys(o).join(", "));' "$ENVF" "$TMP"
if npx wrangler secret bulk "$TMP"; then ok "Secrets enregistrés dans le Worker « free-gain »"; else ko "Envoi impossible : lancez d'abord  npx wrangler login  puis relancez ce script."; fi

echo; echo "════ 3) COMPILATION ET DÉPLOIEMENT ════"
read -r -p "Compiler et déployer la nouvelle version maintenant ? (o/N) " A
if [ "$A" = "o" ] || [ "$A" = "O" ]; then
  B="bun run build"; command -v bun >/dev/null 2>&1 || B="npm run build"
  if $B && npx wrangler deploy; then ok "Déployé"; else ko "Compilation ou déploiement en échec (voir ci-dessus)."; fi
else wa "Déploiement ignoré (le diagnostic ci-dessous ne marche qu'avec la version 58 déployée)."; fi

echo; echo "════ 4) DIAGNOSTIC FAIT PAR LE WORKER (la vérité du site en ligne) ════"
sleep 3
c=$(curl -s -m 90 -o /tmp/fg_diag.txt -w "%{http_code}" -H "x-diag-key: $DIAG" "$SITE/api/diag?send=1")
case "$c" in
  200) cat /tmp/fg_diag.txt;;
  404) ko "La page de diagnostic n'existe pas encore : déployez la version 58 (étape 3) puis relancez.";;
  403) ko "DIAG_KEY refusée : relancez le script (étape 2) pour renvoyer les secrets.";;
  *)   ko "Réponse inattendue du site (code $c) : $(head -c 300 /tmp/fg_diag.txt)";;
esac
rm -f /tmp/fg_diag.txt
echo; echo "Si une ligne ❌ apparaît, copiez-la-moi : elle dit exactement quoi corriger."
