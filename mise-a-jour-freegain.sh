#!/data/data/com.termux/files/usr/bin/bash
set -Eeuo pipefail
cd "$HOME/projets/free-gain"

echo "=========================================="
echo "       MISE À JOUR FREE GAIN"
echo "=========================================="

# 1. Sauvegarde de sécurité des fichiers suivis
BACKUP="$HOME/freegain-avant-maj-$(date +%Y%m%d-%H%M%S).tar.gz"
git archive --format=tar.gz HEAD -o "$BACKUP" 2>/dev/null || true

# 2. Nettoyage ciblé des mots dans les commentaires
echo "[1/5] Nettoyage des commentaires..."

python - <<'PY'
from pathlib import Path
import re

words = re.compile(
    r'(?<![\w])(?:fictif|fictive|fictifs|fictives|'
    r'démo|démos|demo|demos|'
    r'démonstration|démonstrations|demonstration|demonstrations)(?![\w])',
    re.I
)

extensions = {
    ".ts", ".tsx", ".js", ".jsx", ".css", ".scss",
    ".sql", ".sh", ".py", ".html", ".htm", ".xml",
    ".md", ".yml", ".yaml"
}

excluded = {
    ".git", "node_modules", "dist", "build",
    ".tanstack", ".output"
}

changed = 0
removed = 0

for path in Path(".").rglob("*"):
    if not path.is_file() or path.suffix.lower() not in extensions:
        continue
    if any(part in excluded for part in path.parts):
        continue

    try:
        original = path.read_text(encoding="utf-8")
    except (UnicodeDecodeError, OSError):
        continue

    ext = path.suffix.lower()
    patterns = []

    if ext in {".ts", ".tsx", ".js", ".jsx", ".css", ".scss", ".sql"}:
        patterns = [r"/\*[\s\S]*?\*/", r"(?m)^[ \t]*//[^\n]*"]
        if ext == ".sql":
            patterns.append(r"(?m)^[ \t]*--[^\n]*")
    elif ext in {".html", ".htm", ".xml"}:
        patterns = [r"<!--[\s\S]*?-->"]
    elif ext in {".sh", ".py", ".yml", ".yaml"}:
        patterns = [r"(?m)^[ \t]*#[^\n]*"]
    elif ext == ".md":
        patterns = [r"<!--[\s\S]*?-->"]

    updated = original
    for pattern in patterns:
        def clean(match):
            nonlocal_dummy = None
            global removed
            result, count = words.subn("", match.group(0))
            removed += count
            return result
        updated = re.sub(pattern, clean, updated)

    if updated != original:
        path.write_text(updated, encoding="utf-8")
        changed += 1
        print("Corrigé :", path)

print(f"Fichiers corrigés : {changed}")
print(f"Mots supprimés : {removed}")
PY

# 3. Dépendances et nettoyage du cache de compilation
echo "[2/5] Installation des dépendances..."
npm install --legacy-peer-deps

echo "[3/5] Nettoyage du cache..."
rm -rf .tanstack node_modules/.vite

# 4. Compilation obligatoire
echo "[4/5] Compilation de production..."
npm run build

# 5. Publication
echo "[5/5] Publication GitHub / Cloudflare..."
git add -A

if ! git diff --cached --quiet; then
    git commit -m "Nettoyage des commentaires et mise à jour Free Gain"
    git push origin main
else
    echo "Aucun changement à publier."
fi

echo "=========================================="
echo "       MISE À JOUR TERMINÉE"
echo "=========================================="
echo "Vérifie le site : https://richfreegain.com"
