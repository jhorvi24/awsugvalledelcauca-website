import type { APIRoute } from 'astro';
import { publishedTalks, talkUrl } from '../lib/content';
import { LINKS, SITE } from '../lib/site';

/** llms.txt: resumen del sitio en texto plano para asistentes de IA (https://llmstxt.org). */
export const GET: APIRoute = async () => {
  const talks = await publishedTalks();
  const abs = (p: string) => new URL(p, SITE.url).href;
  const body = [
    `# ${SITE.name}`,
    '',
    `> ${SITE.description}`,
    '',
    'Comunidad independiente y sin ánimo de lucro, organizada por voluntarios en el Valle del Cauca, Colombia. No es un sitio oficial de Amazon Web Services. Todos los eventos son gratuitos y abiertos.',
    '',
    '## Secciones',
    '',
    `- [Eventos](${abs('/eventos/')}): próximos encuentros (publicados en Meetup) y archivo de eventos pasados.`,
    `- [Charlas](${abs('/charlas/')}): archivo de charlas grabadas con video, nivel (100–400), tags y speakers.`,
    `- [Roadmap](${abs('/roadmap/')}): rutas de aprendizaje por certificación AWS (fundamentos, arquitectura, desarrollo y DevOps, datos e IA, seguridad).`,
    `- [Cursos](${abs('/cursos/')}): recursos curados, priorizando los gratuitos y oficiales de AWS.`,
    `- [Reto del día](${abs('/reto/')}): una pregunta diaria de AWS y un modo arcade.`,
    `- [Comunidad](${abs('/comunidad/')}): discusiones en GitHub Discussions, cómo participar y cómo proponer una charla.`,
    `- [Código de conducta](${abs('/codigo-de-conducta/')})`,
    '',
    '## Canales oficiales de la comunidad',
    '',
    `- Meetup: ${LINKS.meetup}`,
    `- YouTube: ${LINKS.youtube}`,
    `- LinkedIn: ${LINKS.linkedin}`,
    `- Instagram: ${LINKS.instagram}`,
    `- Discusiones: ${LINKS.discussions}`,
    '',
    '## Charlas',
    '',
    ...talks.map((t) => `- [${t.data.title}](${abs(talkUrl(t))}) (nivel ${t.data.level}, ${t.data.date.toISOString().slice(0, 10)}): ${t.data.summary}`),
    '',
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
