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

export const ytThumb = (id: string, q: 'hqdefault' | 'maxresdefault' | 'mqdefault' = 'hqdefault') =>
  `https://i.ytimg.com/vi/${id}/${q}.jpg`;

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
