#!/usr/bin/env node
/**
 * build-manifest.mjs — writes expert-designer/_manifest.json
 *
 * Why this exists: Vercel serves this folder as static files and a browser
 * cannot "list a directory" on a static host. The viewer in index.html reads
 * this manifest to draw the folder tree.
 *
 * Runs automatically on every Vercel deploy (see vercel.json -> buildCommand),
 * so the manifest always matches exactly what was pushed to git.
 * Run it by hand with:   node expert-designer/_scripts/build-manifest.mjs
 *
 * Zero dependencies. Node 18+.
 */
import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');                 // …/expert-designer
const OUT = join(ROOT, '_manifest.json');

const SKIP_DIRS = new Set(['.git', 'node_modules', '.vercel', '.vscode', '.claude']);
const SKIP_FILES = new Set(['.DS_Store', 'Thumbs.db', '_manifest.json']);

function walk(dir) {
  const entries = readdirSync(dir, { withFileTypes: true })
    .filter((e) => !SKIP_FILES.has(e.name) && !(e.isDirectory() && SKIP_DIRS.has(e.name)))
    // folders first, then natural (numeric-aware) alphabetical
    .sort((a, b) =>
      (Number(b.isDirectory()) - Number(a.isDirectory())) ||
      a.name.localeCompare(b.name, 'en', { numeric: true, sensitivity: 'base' }));

  const children = [];
  for (const e of entries) {
    const full = join(dir, e.name);
    if (e.isDirectory()) {
      children.push({ name: e.name, type: 'dir', children: walk(full) });
    } else if (e.isFile()) {
      children.push({ name: e.name, type: 'file', size: statSync(full).size });
    }
    // symlinks / sockets are ignored on purpose
  }
  return children;
}

const manifest = {
  generated: new Date().toISOString(),
  root: 'expert-designer',
  tree: { name: 'expert-designer', type: 'dir', children: walk(ROOT) },
};

writeFileSync(OUT, JSON.stringify(manifest) + '\n');

let dirs = 0, files = 0, html = 0;
(function count(n) {
  for (const c of n.children) {
    if (c.type === 'dir') { dirs++; count(c); }
    else { files++; if (/\.html?$/i.test(c.name)) html++; }
  }
})(manifest.tree);
console.log(`[manifest] ${dirs} folders · ${files} files (${html} html) -> ${OUT}`);
