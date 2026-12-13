import { getCollection, type CollectionEntry } from 'astro:content';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';

export type Talk = CollectionEntry<'talks'>;
export type Speaker = CollectionEntry<'speakers'>;
export type Course = CollectionEntry<'courses'>;

export type RoadmapNode = {
  id: string;
  title: string;
  certification?: string;
  summary: string;
  objectives: string[];
  estimatedHours?: number;
  courses?: string[];
  talkTags?: string[];
  prerequisites?: string[];
};

export type RoadmapTrack = {
  id: string;
  title: string;
  tagline: string;
  color: 'caña' | 'señal' | 'atardecer' | 'coral' | 'lila';
  nodes: RoadmapNode[];
};

export const TRACK_TOKEN: Record<RoadmapTrack['color'], string> = {
  caña: 'var(--cane)',
  señal: 'var(--signal)',
  atardecer: 'var(--accent)',
  coral: 'var(--coral)',
  lila: 'var(--lilac)',
};

let roadmapCache: RoadmapTrack[] | null = null;

/** Lee src/data/roadmap.yaml en build (nunca llega al cliente). */
export function roadmap(): RoadmapTrack[] {
  if (roadmapCache) return roadmapCache;
  let doc: { tracks?: RoadmapTrack[] } = {};
  try {
    doc = parse(readFileSync(join(process.cwd(), 'src/data/roadmap.yaml'), 'utf8')) ?? {};
  } catch (err) {
    console.warn('[roadmap] No se pudo leer src/data/roadmap.yaml:', (err as Error).message);
  }
  roadmapCache = (doc.tracks ?? []).map((t) => ({
    ...t,
    nodes: t.nodes ?? [],
  }));
  return roadmapCache;
}

export async function publishedTalks(): Promise<Talk[]> {
  const all = await getCollection('talks', ({ data }) => !data.draft);
  return all.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

export async function speakersById(): Promise<Map<string, Speaker>> {
  const all = await getCollection('speakers');
  return new Map(all.map((s) => [s.id, s]));
}

export async function allCourses(): Promise<Course[]> {
  return getCollection('courses');
}

/** Slug de URL de una charla: el id que genera el loader a partir del nombre del archivo. */
export const talkSlug = (t: Talk) => t.id.replace(/\.md$/, '');

export const talkUrl = (t: Talk) => `/charlas/${talkSlug(t)}/`;

type ThumbQ = 'hqdefault' | 'sddefault' | 'maxresdefault' | 'mqdefault';
/** Miniatura JPG (para JSON-LD y Open Graph, que esperan JPG). */
export const ytThumb = (id: string, q: ThumbQ = 'hqdefault') => `https://i.ytimg.com/vi/${id}/${q}.jpg`;
/** Miniatura WebP para mostrar en la página: entre un 45 % y un 55 % más liviana que el JPG. */
export const ytWebp = (id: string, q: ThumbQ = 'hqdefault') => `https://i.ytimg.com/vi_webp/${id}/${q}.webp`;
/** srcset WebP: 480w (hq), 640w (sd) y opcionalmente 1280w (maxres). */
export const ytSrcset = (id: string, maxres = false) =>
  [`${ytWebp(id, 'hqdefault')} 480w`, `${ytWebp(id, 'sddefault')} 640w`, ...(maxres ? [`${ytWebp(id, 'maxresdefault')} 1280w`] : [])].join(', ');

export function relatedTalks(talk: Talk, all: Talk[], n = 3): Talk[] {
  return all
    .filter((t) => t.id !== talk.id)
    .map((t) => ({ t, score: t.data.tags.filter((tag) => talk.data.tags.includes(tag)).length }))
    .sort((a, b) => b.score - a.score || b.t.data.date.getTime() - a.t.data.date.getTime())
    .slice(0, n)
    .map((x) => x.t);
}

export const LEVEL_LABEL: Record<number, string> = {
  100: 'Introductorio',
  200: 'Intermedio',
  300: 'Avanzado',
  400: 'Experto',
};

/* Etiquetas legibles para los tags (el slug se sigue usando en la URL y los filtros). */
const TAG_LABEL: Record<string, string> = {
  'ia-generativa': 'IA generativa',
  'recuperacion-ante-desastres': 'Recuperación ante desastres',
  'multi-region': 'Multi-región',
  iac: 'IaC',
  'zero-trust': 'Zero Trust',
  vpc: 'VPC',
  'strands-agents': 'Strands Agents',
  'rto-rpo': 'RTO/RPO',
  'redes-hibridas': 'Redes híbridas',
  optimizacion: 'Optimización',
  mcp: 'MCP',
  localstack: 'LocalStack',
  itil: 'ITIL',
  iam: 'IAM',
  'gestion-de-cambios': 'Gestión de cambios',
  finops: 'FinOps',
  ecs: 'ECS',
  dynamodb: 'DynamoDB',
  'desarrollo-agentico': 'Desarrollo agéntico',
  cloudwatch: 'CloudWatch',
  cloudformation: 'CloudFormation',
  'ci-cd': 'CI/CD',
  'bedrock-agentcore': 'Bedrock AgentCore',
  'aws-summit': 'AWS Summit',
  'aws-backup': 'AWS Backup',
};

/** "gobierno-de-datos" → "Gobierno de datos"; los casos especiales salen de TAG_LABEL. */
export function tagLabel(tag: string): string {
  if (TAG_LABEL[tag]) return TAG_LABEL[tag];
  const t = tag.replace(/-/g, ' ');
  return t.charAt(0).toUpperCase() + t.slice(1);
}
