import { defineCollection, reference } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';

/** Solo https: un PR no puede colar `javascript:`, `data:` ni `http:` en un enlace. */
const httpsUrl = () => z.url({ protocol: /^https$/, error: 'Debe ser una URL https://' });

const level = z.union([z.literal(100), z.literal(200), z.literal(300), z.literal(400)], {
  error: 'El nivel debe ser 100, 200, 300 o 400.',
});

const talks = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/talks' }),
  schema: z.object({
    title: z.string({ error: 'Cada charla necesita un título (title).' }).min(4),
    date: z.coerce.date({ error: 'La fecha (date) debe tener formato AAAA-MM-DD.' }),
    event: z.string().optional(),
    speakers: z.array(reference('speakers')).default([]),
    level,
    tags: z.array(z.string()).min(1, 'Agrega al menos un tag a la charla.'),
    youtubeId: z.string().regex(/^[\w-]{11}$/, 'youtubeId debe ser el ID de 11 caracteres del video.').optional(),
    slidesUrl: httpsUrl().optional(),
    repoUrl: httpsUrl().optional(),
    summary: z.string().max(260, 'El resumen (summary) debe tener máximo 260 caracteres.'),
    duration: z.number().int().positive().optional(),
    featured: z.boolean().default(false),
    draft: z.boolean().default(false),
  }),
});

const speakers = defineCollection({
  loader: file('src/data/speakers.yaml'),
  schema: z.object({
    name: z.string(),
    role: z.string().optional(),
    company: z.string().optional(),
    bio: z.string().optional(),
    avatar: z.string().optional(),
    links: z
      .object({
        linkedin: httpsUrl().optional(),
        github: httpsUrl().optional(),
        x: httpsUrl().optional(),
        web: httpsUrl().optional(),
      })
      .partial()
      .optional(),
    // Sin consentimiento explícito solo mostramos el nombre como crédito de la charla.
    consentPublish: z.boolean({ error: 'consentPublish es obligatorio (true/false) para cada speaker.' }),
  }),
});

const courses = defineCollection({
  loader: file('src/data/courses.yaml'),
  schema: z.object({
    title: z.string(),
    provider: z.string(),
    url: httpsUrl(),
    cost: z.enum(['free', 'paid', 'freemium']),
    level,
    language: z.enum(['es', 'en', 'multi']),
    format: z.string(),
    certification: z.string().optional(),
    durationHours: z.number().positive().optional(),
    official: z.boolean().default(false),
    tags: z.array(z.string()).default([]),
    description: z.string(),
    lastChecked: z.coerce.string(),
  }),
});

export const collections = { talks, speakers, courses };
