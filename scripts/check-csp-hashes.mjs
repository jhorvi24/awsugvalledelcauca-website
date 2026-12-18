#!/usr/bin/env node
/**
 * Gate de CI para la CSP: calcula el sha256 de cada <script> inline ejecutable de dist/
 * y falla si alguno no está autorizado en terraform/main.tf (script-src).
 * Si editas un script `is:inline` (p. ej. el anti-flash del tema en BaseLayout),
 * corre este script, copia el hash que imprime a main.tf y aplica Terraform.
 *
 * Uso: node scripts/check-csp-hashes.mjs [--print]
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const DIST = 'dist';
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const html = walk(DIST).filter((f) => f.endsWith('.html'));

// Bloques de datos (JSON, JSON-LD) no se ejecutan y la CSP no los evalúa
const DATA_TYPES = /type=["']?(application\/(ld\+)?json|application\/json)["']?/i;
const found = new Map(); // hash -> [archivos]
for (const f of html) {
  const src = readFileSync(f, 'utf8');
  for (const m of src.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const [, attrs, body] = m;
    if (/\bsrc\s*=/.test(attrs) || DATA_TYPES.test(attrs) || !body.trim()) continue;
    const h = `'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`;
    found.set(h, [...(found.get(h) ?? []), f.replace(`${DIST}/`, '')]);
  }
}

if (process.argv.includes('--print')) {
  for (const [h, files] of found) console.log(h, `(${files.length} páginas, p. ej. ${files[0]})`);
  process.exit(0);
}

const tf = readFileSync('terraform/main.tf', 'utf8');
const scriptSrc = tf.match(/"script-src ([^"]*)"/)?.[1] ?? '';
const missing = [...found].filter(([h]) => !scriptSrc.includes(h));
if (missing.length) {
  console.error('✖ Scripts inline sin hash autorizado en la CSP (terraform/main.tf, script-src):');
  for (const [h, files] of missing) console.error(`  ${h}  ← ${files.length} páginas, p. ej. ${files[0]}`);
  console.error('Añade el hash a script-src (o mueve el script a un archivo) y aplica Terraform.');
  process.exit(1);
}
console.log(`OK: ${found.size} script(s) inline, todos con hash autorizado en la CSP.`);
