#!/data/data/com.termux/files/usr/bin/bash
set -euo pipefail
cd "$HOME/projets/free-gain"

python - <<'PY'
from pathlib import Path
import re

pattern = re.compile(
    r'(?<!\w)(?:'
    r'||||'
    r'||||'
    r'|||'
    r')(?!\w)',
    re.IGNORECASE
)

excluded = {
    ".git", "node_modules", "dist", "build",
    ".output", ".wrangler", ".tanstack"
}

count = 0
files = 0

for p in Path(".").rglob("*"):
    if not p.is_file() or any(x in excluded for x in p.parts):
        continue
    if p.name.startswith(".env") or p.name == "IDENTIFIANTS-A-REMPLIR.env":
        continue

    try:
        original = p.read_bytes()
        content = original.decode("utf-8")
        cleaned, n = pattern.subn("", content)

        if n:
            p.write_bytes(cleaned.encode("utf-8"))
            count += n
            files += 1
            print(f"Corrigé : {p} ({n})")
    except (UnicodeDecodeError, OSError):
        pass

print(f"\nTerminé : {count} mots supprimés dans {files} fichiers.")
print("Tout le texte autour des mots est conservé.")
PY
