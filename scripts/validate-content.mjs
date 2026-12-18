#!/usr/bin/env node
// Valida los datos de contenido del sitio: charlas, speakers, cursos, roadmap y quiz.
// Uso: node scripts/validate-content.mjs
// Usa js-yaml o yaml si están instalados; si no, recurre a `npx --yes js-yaml`.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DATA = join(ROOT, "src", "data");
const TALKS = join(ROOT, "src", "content", "talks");

const errors = [];
const warnings = [];
const err = (where, msg) => errors.push(`✗ ${where}: ${msg}`);
const warn = (where, msg) => warnings.push(`! ${where}: ${msg}`);

// ── Parser YAML ────────────────────────────────────────────
let parseYaml;
try {
  const m = await import("js-yaml");
  parseYaml = (text) => (m.load ?? m.default.load)(text);
} catch {
  try {
    const m = await import("yaml");
    parseYaml = (text) => (m.parse ?? m.default.parse)(text);
  } catch {
    parseYaml = (text) => {
      const out = execFileSync("npx", ["--yes", "js-yaml"], { input: text, encoding: "utf8" });
      return JSON.parse(out);
    };
  }
}

function loadYaml(file) {
  try {
    return parseYaml(readFileSync(file, "utf8"));
  } catch (e) {
    err(basename(file), `YAML inválido: ${e.message}`);
    return null;
  }
}

function loadJson(file) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    err(basename(file), `JSON inválido: ${e.message}`);
    return null;
  }
}

const LEVELS = [100, 200, 300, 400];
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const CERT = /^[A-Z]{3}-C0\d$/;
const isStr = (v) => typeof v === "string" && v.trim().length > 0;

function uniqueIds(list, where) {
  const seen = new Set();
  for (const item of list) {
    if (!isStr(item?.id)) err(where, `elemento sin id: ${JSON.stringify(item).slice(0, 80)}`);
    else if (seen.has(item.id)) err(where, `id duplicado "${item.id}"`);
    else seen.add(item.id);
  }
  return seen;
}

// ── Speakers ───────────────────────────────────────────────
const speakers = loadYaml(join(DATA, "speakers.yaml")) ?? [];
if (!Array.isArray(speakers)) err("speakers.yaml", "debe ser un array");
const speakerIds = uniqueIds(Array.isArray(speakers) ? speakers : [], "speakers.yaml");
for (const s of Array.isArray(speakers) ? speakers : []) {
  const w = `speakers.yaml#${s.id}`;
  if (!KEBAB.test(s.id ?? "")) err(w, "id debe ser kebab-case");
  if (!isStr(s.name)) err(w, "falta name");
  if (typeof s.consentPublish !== "boolean") err(w, "consentPublish debe ser booleano");
  if (s.consentPublish !== false) warn(w, "consentPublish es true: confirma que hay consentimiento registrado");
  if (s.links) {
    for (const [k, v] of Object.entries(s.links)) {
      if (!["linkedin", "github", "x", "web"].includes(k)) err(w, `link desconocido "${k}"`);
      if (!/^https:\/\//.test(v)) err(w, `link ${k} debe ser https`);
    }
  }
}

// ── Courses ────────────────────────────────────────────────
const courses = loadYaml(join(DATA, "courses.yaml")) ?? [];
if (!Array.isArray(courses)) err("courses.yaml", "debe ser un array");
const courseIds = uniqueIds(Array.isArray(courses) ? courses : [], "courses.yaml");
const COST = ["free", "paid", "freemium"];
const LANG = ["es", "en", "multi"];
const FORMAT = ["curso", "workshop", "lab", "juego", "guia", "documentacion", "comunidad"];
const urls = new Set();
for (const c of Array.isArray(courses) ? courses : []) {
  const w = `courses.yaml#${c.id}`;
  for (const f of ["title", "provider", "url", "description", "lastChecked"]) if (!isStr(c[f])) err(w, `falta ${f}`);
  if (!/^https:\/\//.test(c.url ?? "")) err(w, "url debe ser https");
  if (urls.has(c.url)) err(w, `url duplicada ${c.url}`);
  urls.add(c.url);
  if (!COST.includes(c.cost)) err(w, `cost inválido "${c.cost}"`);
  if (!LEVELS.includes(c.level)) err(w, `level inválido "${c.level}"`);
  if (!LANG.includes(c.language)) err(w, `language inválido "${c.language}"`);
  if (!FORMAT.includes(c.format)) err(w, `format inválido "${c.format}"`);
  if (typeof c.official !== "boolean") err(w, "official debe ser booleano");
  if (c.certification !== undefined && !CERT.test(c.certification)) err(w, `certification con formato raro "${c.certification}"`);
  if (!ISO_DATE.test(c.lastChecked ?? "")) err(w, "lastChecked debe ser YYYY-MM-DD");
  if (!Array.isArray(c.tags) || c.tags.length === 0) err(w, "tags vacío");
  else for (const t of c.tags) if (!KEBAB.test(t)) err(w, `tag no kebab-case "${t}"`);
}
if (courses.length < 18 || courses.length > 24) warn("courses.yaml", `${courses.length} cursos (objetivo 18–24)`);

// ── Talks ──────────────────────────────────────────────────
const talkTags = new Set();
let talkCount = 0;
let featuredCount = 0;
const ytIds = new Set();
if (!existsSync(TALKS)) err("talks", "no existe src/content/talks");
else {
  for (const file of readdirSync(TALKS).filter((f) => f.endsWith(".md") || f.endsWith(".mdx"))) {
    talkCount++;
    const w = `talks/${file}`;
    const raw = readFileSync(join(TALKS, file), "utf8");
    const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    if (!m) { err(w, "frontmatter no encontrado"); continue; }
    let fm;
    try { fm = parseYaml(m[1]); } catch (e) { err(w, `frontmatter inválido: ${e.message}`); continue; }
    const body = m[2].trim();
    if (!/^\d{4}-\d{2}-[a-z0-9-]+\.mdx?$/.test(file)) err(w, "nombre debe ser YYYY-MM-slug.md");
    if (!isStr(fm.title)) err(w, "falta title");
    const date = fm.date instanceof Date ? fm.date.toISOString().slice(0, 10) : String(fm.date ?? "");
    if (!ISO_DATE.test(date)) err(w, `date inválida "${fm.date}"`);
    else if (!file.startsWith(date.slice(0, 7))) err(w, `el prefijo del archivo no coincide con date ${date}`);
    if (!Array.isArray(fm.speakers)) err(w, "speakers debe ser un array");
    else for (const s of fm.speakers) if (!speakerIds.has(s)) err(w, `speaker "${s}" no existe en speakers.yaml`);
    if (!LEVELS.includes(fm.level)) err(w, `level inválido "${fm.level}"`);
    if (!Array.isArray(fm.tags) || fm.tags.length < 2 || fm.tags.length > 5) err(w, "tags debe tener 2–5 elementos");
    else for (const t of fm.tags) { if (!KEBAB.test(t)) err(w, `tag no kebab-case "${t}"`); talkTags.add(t); }
    if (fm.youtubeId !== undefined) {
      if (!/^[A-Za-z0-9_-]{11}$/.test(fm.youtubeId)) err(w, `youtubeId inválido "${fm.youtubeId}"`);
      if (ytIds.has(fm.youtubeId)) err(w, `youtubeId duplicado ${fm.youtubeId}`);
      ytIds.add(fm.youtubeId);
    }
    for (const f of ["slidesUrl", "repoUrl"]) if (fm[f] !== undefined && !/^https:\/\//.test(fm[f])) err(w, `${f} debe ser https`);
    if (!isStr(fm.summary)) err(w, "falta summary");
    else if (fm.summary.length > 220) err(w, `summary tiene ${fm.summary.length} caracteres (máx. 220)`);
    if (fm.duration !== undefined && !(Number.isInteger(fm.duration) && fm.duration > 0)) err(w, "duration debe ser entero positivo");
    if (typeof fm.featured !== "boolean") err(w, "featured debe ser booleano");
    if (fm.featured) featuredCount++;
    if (typeof fm.draft !== "boolean") err(w, "draft debe ser booleano");
    if (!body.includes("## De qué trata")) warn(w, "el cuerpo no tiene la sección «De qué trata»");
    if (!body.includes("## Lo que vas a aprender")) warn(w, "el cuerpo no tiene la sección «Lo que vas a aprender»");
  }
}
if (featuredCount !== 3) warn("talks", `${featuredCount} charlas destacadas (se esperan 3)`);

// ── Roadmap ────────────────────────────────────────────────
const roadmap = loadYaml(join(DATA, "roadmap.yaml"));
const COLORS = ["caña", "señal", "atardecer", "coral", "lila"];
let nodeCount = 0;
if (roadmap) {
  const tracks = roadmap.tracks;
  if (!Array.isArray(tracks)) err("roadmap.yaml", "falta tracks");
  else {
    if (tracks.length !== 5) warn("roadmap.yaml", `${tracks.length} tracks (se esperan 5)`);
    uniqueIds(tracks, "roadmap.yaml(tracks)");
    const allNodes = tracks.flatMap((t) => t.nodes ?? []);
    const nodeIds = uniqueIds(allNodes, "roadmap.yaml(nodes)");
    nodeCount = allNodes.length;
    if (nodeCount < 18 || nodeCount > 22) warn("roadmap.yaml", `${nodeCount} nodos (objetivo 18–22)`);
    for (const t of tracks) {
      const tw = `roadmap.yaml#${t.id}`;
      if (!isStr(t.title) || !isStr(t.tagline)) err(tw, "falta title o tagline");
      if (!COLORS.includes(t.color)) err(tw, `color inválido "${t.color}"`);
      if (!Array.isArray(t.nodes) || t.nodes.length < 3 || t.nodes.length > 5) err(tw, "cada track debe tener 3–5 nodos");
      for (const n of t.nodes ?? []) {
        const w = `${tw}/${n.id}`;
        if (!isStr(n.title) || !isStr(n.summary)) err(w, "falta title o summary");
        if (n.certification !== undefined && !CERT.test(n.certification)) err(w, `certification con formato raro "${n.certification}"`);
        if (!Array.isArray(n.objectives) || n.objectives.length < 3 || n.objectives.length > 4) err(w, "objectives debe tener 3–4 elementos");
        if (!(Number.isInteger(n.estimatedHours) && n.estimatedHours > 0)) err(w, "estimatedHours debe ser entero positivo");
        if (!Array.isArray(n.courses) || n.courses.length < 1 || n.courses.length > 3) err(w, "courses debe tener 1–3 ids");
        for (const c of n.courses ?? []) if (!courseIds.has(c)) err(w, `curso "${c}" no existe en courses.yaml`);
        for (const p of n.prerequisites ?? []) if (!nodeIds.has(p)) err(w, `prerrequisito "${p}" no existe`);
        if (!Array.isArray(n.talkTags)) err(w, "talkTags debe ser un array");
        else if (!n.talkTags.some((tag) => talkTags.has(tag))) warn(w, "ningún talkTag coincide con tags de charlas");
        for (const tag of n.talkTags ?? []) if (!talkTags.has(tag)) warn(w, `talkTag "${tag}" no aparece en ninguna charla (por ahora)`);
      }
    }
  }
}

// ── Quiz ───────────────────────────────────────────────────
const quiz = loadJson(join(DATA, "quiz.json")) ?? [];
if (!Array.isArray(quiz)) err("quiz.json", "debe ser un array");
else {
  uniqueIds(quiz, "quiz.json");
  const pos = [0, 0, 0, 0];
  const texts = new Set();
  for (const q of quiz) {
    const w = `quiz.json#${q.id}`;
    if (!isStr(q.question)) err(w, "falta question");
    if (texts.has(q.question)) err(w, "pregunta duplicada");
    texts.add(q.question);
    if (!Array.isArray(q.options) || q.options.length !== 4) err(w, "options debe tener 4 elementos");
    else if (new Set(q.options).size !== 4) err(w, "options repetidas");
    if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) err(w, `answer fuera de rango "${q.answer}"`);
    else pos[q.answer]++;
    if (!isStr(q.explanation)) err(w, "falta explanation");
    if (!isStr(q.service)) err(w, "falta service");
    if (!LEVELS.includes(q.level)) err(w, `level inválido "${q.level}"`);
    if (!Array.isArray(q.tags) || q.tags.length === 0) err(w, "tags vacío");
  }
  if (quiz.length !== 90) warn("quiz.json", `${quiz.length} preguntas (se esperan 90)`);
  const min = Math.min(...pos), max = Math.max(...pos);
  if (max - min > 3) warn("quiz.json", `posiciones de respuesta desbalanceadas: ${pos.join("/")}`);
}

// ── Events ─────────────────────────────────────────────────
const events = loadJson(join(DATA, "events.json"));
if (events && !Array.isArray(events.events)) err("events.json", "falta el array events");

// ── Reporte ────────────────────────────────────────────────
console.log(
  `Charlas: ${talkCount} · Speakers: ${speakerIds.size} · Cursos: ${courseIds.size} · Nodos de roadmap: ${nodeCount} · Preguntas: ${Array.isArray(quiz) ? quiz.length : 0}`,
);
for (const w of warnings) console.log(w);
for (const e of errors) console.error(e);
if (errors.length) {
  console.error(`\n${errors.length} error(es).`);
  process.exit(1);
}
console.log(`\nOK: contenido válido${warnings.length ? ` (${warnings.length} aviso(s))` : ""}.`);
