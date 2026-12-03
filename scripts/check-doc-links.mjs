// Verifie que chaque lien relatif des fichiers Markdown du depot pointe vers un
// fichier ou un dossier existant. Les liens http(s), mailto et les ancres seules
// sont ignores. Aucune dependance : node >= 18.
// Usage : node scripts/check-doc-links.mjs
import { readdirSync, existsSync, readFileSync, statSync } from 'node:fs';
import { join, dirname, resolve, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const skipDirs = new Set(['.git', 'build', 'out', 'third_party', 'node_modules']);

function markdownFiles(dir) {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!skipDirs.has(entry.name)) files.push(...markdownFiles(join(dir, entry.name)));
    } else if (entry.name.endsWith('.md')) {
      files.push(join(dir, entry.name));
    }
  }
  return files;
}

// [texte](cible) ; on retire les blocs de code pour ne pas verifier les exemples.
function linksOf(markdown) {
  const withoutCode = markdown.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
  return [...withoutCode.matchAll(/\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)].map((m) => m[1]);
}

const broken = [];
let checked = 0;
for (const file of markdownFiles(root)) {
  for (const target of linksOf(readFileSync(file, 'utf8'))) {
    if (/^([a-z][a-z0-9+.-]*:|#)/i.test(target)) continue;
    const path = decodeURIComponent(target.split('#')[0]);
    if (path === '') continue;
    checked++;
    const absolute = resolve(dirname(file), path);
    if (!absolute.startsWith(root + sep) && absolute !== root) {
      broken.push(`${relative(root, file)} -> ${target} (hors du depot)`);
    } else if (!existsSync(absolute)) {
      broken.push(`${relative(root, file)} -> ${target}`);
    }
  }
}

if (broken.length > 0) {
  console.error(`${broken.length} lien(s) casse(s) :`);
  for (const b of broken) console.error(`  ${b}`);
  process.exit(1);
}
console.log(`Liens de documentation verifies : ${checked} relatifs, tous valides.`);
