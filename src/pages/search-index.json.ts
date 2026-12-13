import type { APIRoute } from 'astro';
import { allCourses, publishedTalks, roadmap, tagLabel, talkUrl } from '../lib/content';
import { splitEvents } from '../lib/events';

/** Índice liviano para la paleta ⌘K y la terminal (se descarga al abrirlas). */
export const GET: APIRoute = async () => {
  const [talks, courses] = await Promise.all([publishedTalks(), allCourses()]);
  const { upcoming } = splitEvents();
  const items = [
    ...talks.map((t) => ({
      type: 'charla',
      title: t.data.title,
      url: talkUrl(t),
      hint: t.data.tags.map(tagLabel).join(' · '),
      keywords: `${t.data.tags.join(' ')} ${t.data.summary}`,
      date: t.data.date.toISOString(),
    })),
    ...courses.map((c) => ({
      type: 'curso',
      title: c.data.title,
      url: `/cursos/#${c.id}`,
      hint: c.data.provider,
      keywords: `${c.data.tags.join(' ')} ${c.data.certification ?? ''} ${c.data.description}`,
    })),
    ...roadmap().flatMap((track) =>
      track.nodes.map((n) => ({
        type: 'roadmap',
        title: n.title,
        url: `/roadmap/#${n.id}`,
        hint: track.title,
        keywords: `${n.certification ?? ''} ${n.summary}`,
      })),
    ),
    ...upcoming.map((e) => ({
      type: 'evento',
      title: e.title,
      url: '/eventos/',
      hint: `${e.fechaLarga} · ${e.hora}`,
      keywords: `${e.lugar} ${e.modalidad}`,
      date: e.startISO,
    })),
  ];
  return new Response(JSON.stringify({ items }), { headers: { 'Content-Type': 'application/json' } });
};
