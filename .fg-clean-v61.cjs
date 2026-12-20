const fs = require("fs");
const path = require("path");
const ts = require("typescript");

const root = process.cwd();

const words = /\b(?:fictif|fictive|fictifs|fictives|démo|demo|démonstration|demonstration|simulation|simulé|simulée|simules|simulées|mock|placeholder|sample|exemple|exemples)\b/giu;

function clean(s) {
  return s.replace(words, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/[ \t]+([,.;:!?])/g, "$1");
}

const extensions = new Set([
  ".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs",
  ".html", ".htm", ".css", ".scss", ".less",
  ".sql", ".md"
]);

const ignored = new Set([
  ".git", "node_modules", "dist", "build",
  ".tanstack", ".next", "coverage"
]);

let changed = 0;
let residual = 0;

function protectedFile(file, content) {
  const rel = path.relative(root, file).toLowerCase();
  if (rel.split(path.sep).some(p => p.includes("agent"))) return true;
  if (/^\s*(?:#{1,6}\s*)?agents\s*:?\s*$/im.test(content)) return true;
  if (path.basename(file).startsWith(".env")) return true;
  if (rel.includes("identifiants-a-remplir")) return true;
  return false;
}

function walk(dir) {
  for (const entry of fs.readdirSync(dir, {withFileTypes:true})) {
    if (ignored.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
      continue;
    }
    if (!entry.isFile() || !extensions.has(path.extname(entry.name).toLowerCase())) continue;

    let content;
    try { content = fs.readFileSync(full, "utf8"); }
    catch { continue; }

    if (protectedFile(full, content)) continue;

    const original = content;
    const ext = path.extname(full).toLowerCase();

    if ([".js",".jsx",".ts",".tsx",".mjs",".cjs"].includes(ext)) {
      const kind = ext === ".tsx" || ext === ".jsx"
        ? ts.ScriptKind.TSX : ts.ScriptKind.TS;

      const sf = ts.createSourceFile(full, content, ts.ScriptTarget.Latest, true, kind);
      const edits = [];

      // Nettoyage uniquement dans les commentaires détectés par le scanner.
      const scanner = ts.createScanner(
        ts.ScriptTarget.Latest, false, ts.LanguageVariant.Standard, content
      );

      let token;
      while ((token = scanner.scan()) !== ts.SyntaxKind.EndOfFileToken) {
        if (token === ts.SyntaxKind.SingleLineCommentTrivia ||
            token === ts.SyntaxKind.MultiLineCommentTrivia) {
          const start = scanner.getTokenPos();
          const end = scanner.getTextPos();
          const old = content.slice(start, end);
          const prefix = old.startsWith("//") ? "//" : "/*";
          const suffix = old.startsWith("//") ? "" : "*/";
          const body = old.slice(prefix.length, suffix ? -suffix.length : undefined);
          edits.push({start, end, value: prefix + clean(body) + suffix});
        }
      }

      // Nettoyage des textes réellement affichés dans JSX.
      function visit(node) {
        if (ts.isJsxText(node)) {
          const start = node.getStart(sf);
          const end = node.end;
          const old = content.slice(start, end);
          const value = clean(old);
          if (value !== old) edits.push({start, end, value});
        }

        // Attributs d'interface affichés à l'utilisateur.
        if (ts.isJsxAttribute(node) &&
            node.initializer && ts.isStringLiteral(node.initializer)) {
          const name = node.name.getText(sf);
          const visible = new Set([
            "title", "placeholder", "aria-label", "alt",
            "label", "description", "message", "tooltip"
          ]);
          if (visible.has(name)) {
            const lit = node.initializer;
            const start = lit.getStart(sf);
            const end = lit.end;
            const old = content.slice(start, end);
            const value = '"' + clean(lit.text).replace(/"/g, '\\"') + '"';
            if (value !== old) edits.push({start, end, value});
          }
        }

        ts.forEachChild(node, visit);
      }
      visit(sf);

      // Appliquer les modifications de la fin vers le début.
      edits.sort((a,b) => b.start - a.start);
      let last = Infinity;
      for (const e of edits) {
        if (e.end > last) continue;
        content = content.slice(0,e.start) + e.value + content.slice(e.end);
        last = e.start;
      }
    } else {
      // Commentaires dédiés HTML, CSS, SQL et Markdown.
      content = content
        .replace(/<!--[\s\S]*?-->/g, m => clean(m))
        .replace(/\/\*[\s\S]*?\*\//g, m => clean(m));

      if ([".sql"].includes(ext)) {
        content = content.replace(/--[^\n]*/g, m => clean(m));
      }
    }

    if (content !== original) {
      fs.writeFileSync(full, content);
      changed++;
      console.log("CORRIGÉ :", path.relative(root, full));
    }

    if (words.test(content)) {
      residual++;
      words.lastIndex = 0;
      console.log("À VÉRIFIER :", path.relative(root, full));
    }
    words.lastIndex = 0;
  }
}

walk(root);
console.log("\nFichiers corrigés :", changed);
console.log("Fichiers contenant encore un terme :", residual);
