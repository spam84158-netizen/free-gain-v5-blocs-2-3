#!/data/data/com.termux/files/usr/bin/bash
set -euo pipefail
cd "$HOME/projets/free-gain"

python - <<'PY'
from pathlib import Path
import re

extensions = {".ts",".tsx",".js",".jsx",".css",".sql",".sh"}

pattern = re.compile(
    r'(?<!\w)(?:fictif|fictive|fictifs|fictives|'
    r'démo|démos|demo|demos|'
    r'démonstration|démonstrations|demonstration|demonstrations)(?!\w)',
    re.I
)

excluded = {".git","node_modules","dist","build",".tanstack",".output"}

comment = re.compile(
    r'/\*.*?\*/|<!--.*?-->|//[^\n]*|#[^\n]*',
    re.S
)

changed = 0
removed = 0

for p in Path(".").rglob("*"):
    if not p.is_file() or p.suffix.lower() not in extensions:
        continue
    if any(x in excluded for x in p.parts):
        continue

    try:
        original = p.read_text(encoding="utf-8")
        def clean(m):
            global removed
            result, n = pattern.subn("", m.group(0))
            removed += n
            return result

        updated = comment.sub(clean, original)

        if updated != original:
            p.write_text(updated, encoding="utf-8")
            changed += 1
            print("Corrigé :", p)
    except (UnicodeDecodeError, OSError):
        pass

print(f"\nFichiers corrigés : {changed}")
print(f"Mots supprimés : {removed}")
PY

echo ""
echo "Vérification des occurrences restantes :"
grep -RniE 'fictif|fictive|fictifs|fictives|démo|démonstration|demo' \
  --include='*.ts' --include='*.tsx' --include='*.js' \
  --include='*.jsx' --exclude-dir=node_modules \
  --exclude-dir=.git --exclude-dir=dist . || true
