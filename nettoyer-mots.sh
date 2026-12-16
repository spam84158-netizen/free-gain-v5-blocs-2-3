#!/data/data/com.termux/files/usr/bin/bash
set -euo pipefail

cd "$(dirname "$0")"

python - <<'PY'
from pathlib import Path
import re

extensions = {
    ".ts", ".tsx", ".js", ".jsx", ".html", ".css",
    ".json", ".md", ".txt", ".sql", ".yml", ".yaml",
    ".sh", ".xml", ".webmanifest"
}

mot = re.compile(
    r'(?<![\w])(?:||||'
    r'||||'
    r'||'
    r'|)(?![\w])',
    re.IGNORECASE
)

exclus = {
    ".git", "node_modules", "dist", "build",
    ".output", ".wrangler", ".tanstack"
}

total = 0
fichiers = 0

for chemin in Path(".").rglob("*"):
    if not chemin.is_file():
        continue
    if any(part in exclus for part in chemin.parts):
        continue
    if chemin.suffix.lower() not in extensions:
        continue

    try:
        contenu = chemin.read_text(encoding="utf-8")
        nouveau, nombre = mot.subn("", contenu)
        if nombre:
            chemin.write_text(nouveau, encoding="utf-8")
            total += nombre
            fichiers += 1
            print(f"CORRIGÉ : {chemin} ({nombre} mots)")
    except (UnicodeDecodeError, OSError):
        pass

print("\n================================")
print(f"Fichiers corrigés : {fichiers}")
print(f"Mots supprimés   : {total}")
print("NETTOYAGE TERMINÉ")
print("================================")
PY

echo ""
echo "Vérification des modifications :"
git status --short
