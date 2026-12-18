#!/usr/bin/env node
/* ============================================================
   generate-social.mjs
   ------------------------------------------------------------
   Genera los iconos y la imagen social por defecto en public/:
     - favicon.ico          (16/32/48, desde el logo de la comunidad)
     - favicon.png          (96x96, transparente)
     - apple-touch-icon.png (180x180, fondo opaco)
     - og-default.png       (1200x630, < 300 KB)

   Uso:  node scripts/generate-social.mjs
   Requiere sharp (viene como dependencia de astro).
   ============================================================ */

import { readFile, writeFile, stat } from 'node:fs/promises';
import { realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = join(ROOT, 'public');

// sharp es dependencia transitiva de astro (pnpm no la expone en la raíz):
// la resolvemos desde la ubicación real del paquete astro.
const require = createRequire(realpathSync(join(ROOT, 'node_modules', 'astro', 'package.json')));
const sharp = require('sharp');

const C = {
  bg: '#070A12',
  bg2: '#0D1220',
  lilac: '#B79CFF',
  accent: '#FF9F1C',
  signal: '#38E1FF',
  cane: '#7CF5A8',
  text: '#E8ECF4',
  muted: '#9AA4B8',
};

const hexPoints = (cx, cy, r) =>
  Array.from({ length: 6 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 3;
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');

/* ---------- iconos: todos salen del logo oficial ---------- */
const LOGO = join(PUBLIC, 'assets', 'images', 'logo.png');

// Logo encajado (sin deformar) en un cuadrado transparente de `size` px
const logoSquare = (size, pad = 0) =>
  sharp(LOGO)
    .resize(size - pad * 2, size - pad * 2, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 }, kernel: 'lanczos3' })
    .extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .sharpen(size <= 48 ? { sigma: 0.6 } : undefined)
    .png({ compressionLevel: 9 })
    .toBuffer();

// ICO con entradas PNG embebidas (formato soportado por todos los navegadores actuales)
function buildIco(pngs) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  const dir = Buffer.alloc(16 * pngs.length);
  let offset = 6 + dir.length;
  pngs.forEach(({ size, buf }, i) => {
    const o = i * 16;
    dir.writeUInt8(size >= 256 ? 0 : size, o);
    dir.writeUInt8(size >= 256 ? 0 : size, o + 1);
    dir.writeUInt8(0, o + 2);
    dir.writeUInt8(0, o + 3);
    dir.writeUInt16LE(1, o + 4);
    dir.writeUInt16LE(32, o + 6);
    dir.writeUInt32LE(buf.length, o + 8);
    dir.writeUInt32LE(offset, o + 12);
    offset += buf.length;
  });
  return Buffer.concat([header, dir, ...pngs.map((p) => p.buf)]);
}

/* ---------- og-default ---------- */
const W = 1200;
const H = 630;
const nodes = [
  [930, 90], [1080, 150], [1010, 250], [1140, 300], [840, 150], [1040, 420], [940, 520], [1120, 540], [820, 470],
];
const edges = [
  [0, 1], [0, 2], [1, 3], [2, 3], [2, 4], [2, 5], [3, 5], [4, 5], [4, 8], [5, 6], [5, 7], [6, 8], [6, 7],
];
const hub = 5;
const og = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
      <path d="M48 0H0V48" fill="none" stroke="#94A3B8" stroke-opacity="0.07" stroke-width="1"/>
    </pattern>
    <radialGradient id="glow" cx="0.82" cy="0.62" r="0.55">
      <stop offset="0" stop-color="${C.accent}" stop-opacity="0.28"/>
      <stop offset="1" stop-color="${C.accent}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glow2" cx="0.15" cy="0.2" r="0.5">
      <stop offset="0" stop-color="${C.lilac}" stop-opacity="0.16"/>
      <stop offset="1" stop-color="${C.lilac}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="${C.bg}"/>
  <rect width="${W}" height="${H}" fill="url(#grid)"/>
  <rect width="${W}" height="${H}" fill="url(#glow)"/>
  <rect width="${W}" height="${H}" fill="url(#glow2)"/>
  <g opacity="0.75">
    ${edges
      .map(([a, b]) => `<line x1="${nodes[a][0]}" y1="${nodes[a][1]}" x2="${nodes[b][0]}" y2="${nodes[b][1]}" stroke="#94A3B8" stroke-opacity="0.35" stroke-width="1.5"/>`)
      .join('\n    ')}
    ${nodes
      .map(([x, y], i) =>
        i === hub
          ? `<polygon points="${hexPoints(x, y, 34)}" fill="none" stroke="${C.accent}" stroke-opacity="0.45" stroke-width="2"/>
    <polygon points="${hexPoints(x, y, 14)}" fill="${C.accent}"/>`
          : `<polygon points="${hexPoints(x, y, 8)}" fill="${C.bg}" stroke="${i % 3 === 0 ? C.cane : C.signal}" stroke-width="2.5"/>`,
      )
      .join('\n    ')}
    <circle cx="975" cy="335" r="4" fill="${C.cane}"/>
    <circle cx="1095" cy="225" r="4" fill="${C.signal}"/>
    <circle cx="880" cy="495" r="4" fill="${C.accent}"/>
  </g>
  <g font-family="Helvetica Neue, Helvetica, Arial, sans-serif">
    <text x="392" y="248" font-size="40" font-weight="500" fill="${C.muted}">AWS User Group</text>
    <text x="388" y="338" font-size="86" font-weight="800" fill="${C.text}" letter-spacing="-2">Valle del Cauca</text>
    <text x="392" y="404" font-size="34" font-weight="600" fill="${C.accent}">Comunidad AWS en Cali, Colombia</text>
  </g>
  <g font-family="Menlo, 'DejaVu Sans Mono', monospace">
    <text x="392" y="548" font-size="24" fill="${C.signal}">ugvalledelcauca.com</text>
    <text x="80" y="548" font-size="18" fill="${C.muted}">3.4516° N · 76.5320° O</text>
  </g>
  <rect x="0" y="${H - 8}" width="${W}" height="8" fill="${C.accent}"/>
</svg>`;

async function main() {
  const icoSizes = [16, 32, 48];
  const icoPngs = await Promise.all(icoSizes.map(async (size) => ({ size, buf: await logoSquare(size) })));
  await writeFile(join(PUBLIC, 'favicon.ico'), buildIco(icoPngs));
  await writeFile(join(PUBLIC, 'favicon.png'), await logoSquare(96));

  // iOS no admite transparencia: logo sobre el fondo del sitio con margen
  await sharp({ create: { width: 180, height: 180, channels: 4, background: C.bg } })
    .composite([{ input: await logoSquare(180, 16) }])
    .png({ compressionLevel: 9 })
    .toFile(join(PUBLIC, 'apple-touch-icon.png'));

  const logo = await sharp(await readFile(join(PUBLIC, 'assets', 'images', 'logo.png')))
    .resize({ height: 330 })
    .png()
    .toBuffer();
  const meta = await sharp(logo).metadata();
  await sharp(Buffer.from(og))
    .composite([{ input: logo, left: 64, top: Math.round((H - (meta.height ?? 330)) / 2) - 26 }])
    .png({ compressionLevel: 9, palette: true, quality: 90, effort: 10 })
    .toFile(join(PUBLIC, 'og-default.png'));

  for (const f of ['favicon.ico', 'favicon.png', 'apple-touch-icon.png', 'og-default.png']) {
    const s = await stat(join(PUBLIC, f));
    console.log(`OK ${f} ${(s.size / 1024).toFixed(1)} KB`);
  }
}

main().catch((err) => {
  console.error('Error generando imágenes sociales:', err);
  process.exit(1);
});
