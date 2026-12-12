import rss from '@astrojs/rss';
import type { APIRoute } from 'astro';
import { publishedTalks, talkUrl } from '../lib/content';
import { SITE } from '../lib/site';

/** Feed RSS de las charlas publicadas, de la más reciente a la más antigua. */
export const GET: APIRoute = async (context) => {
  const talks = await publishedTalks();
  return rss({
    title: `Charlas del ${SITE.name}`,
    description: 'Charlas grabadas de la comunidad AWS del Valle del Cauca: serverless, IA generativa, redes, FinOps, arquitectura y más.',
    site: context.site ?? SITE.url,
    customData: '<language>es-CO</language>',
    items: talks.map((t) => ({
      title: t.data.title,
      link: talkUrl(t),
      pubDate: t.data.date,
      description: t.data.summary,
      categories: t.data.tags,
    })),
  });
};
