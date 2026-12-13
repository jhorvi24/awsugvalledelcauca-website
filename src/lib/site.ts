export const SITE = {
  name: 'AWS User Group Valle del Cauca',
  shortName: 'AWS UG Valle',
  url: 'https://ugvalledelcauca.com',
  locale: 'es-CO',
  description:
    'Comunidad de entusiastas de Amazon Web Services en el Valle del Cauca, Colombia. Charlas, eventos gratuitos, rutas de certificación y una comunidad que construye en la nube desde el Valle.',
  tagline: 'Compartimos conocimiento, experiencias y pasión por la nube.',
  githubRepo: 'jhorvi24/awsugvalledelcauca-website',
} as const;

export const LINKS = {
  meetup: 'https://www.meetup.com/aws-user-group-valle-del-cauca/',
  youtube: 'https://youtube.com/@awsugvalle',
  linkedin: 'https://www.linkedin.com/company/awsugvalle/',
  instagram: 'https://www.instagram.com/awsugvalle/',
  github: `https://github.com/${SITE.githubRepo}`,
  discussions: `https://github.com/${SITE.githubRepo}/discussions`,
  proposeTalk: `https://github.com/${SITE.githubRepo}/discussions/new?category=ideas-para-eventos&title=${encodeURIComponent('Propuesta de charla: ')}&body=${encodeURIComponent(
    '**Título tentativo:**\n\n**De qué trata (2–3 frases):**\n\n**Nivel (100–400):**\n\n**Servicios AWS que vas a mostrar:**\n\n**¿Presencial o virtual?:**\n',
  )}`,
} as const;

export const NAV = [
  { href: '/eventos/', label: 'Eventos' },
  { href: '/charlas/', label: 'Charlas' },
  { href: '/roadmap/', label: 'Roadmap' },
  { href: '/cursos/', label: 'Cursos' },
  { href: '/reto/', label: 'Reto' },
  { href: '/comunidad/', label: 'Comunidad' },
] as const;

/** Nodos de la red del Valle del Cauca (posición relativa 0–1 sobre un lienzo apaisado). */
export const VALLE_NODES = [
  { id: 'cali', name: 'Cali', x: 0.56, y: 0.7, hub: true },
  { id: 'jamundi', name: 'Jamundí', x: 0.52, y: 0.86 },
  { id: 'yumbo', name: 'Yumbo', x: 0.55, y: 0.6 },
  { id: 'palmira', name: 'Palmira', x: 0.7, y: 0.68 },
  { id: 'buenaventura', name: 'Buenaventura', x: 0.16, y: 0.66 },
  { id: 'buga', name: 'Buga', x: 0.68, y: 0.45 },
  { id: 'tulua', name: 'Tuluá', x: 0.7, y: 0.33 },
  { id: 'cartago', name: 'Cartago', x: 0.74, y: 0.08 },
  { id: 'sevilla', name: 'Sevilla', x: 0.85, y: 0.22 },
  { id: 'candelaria', name: 'Candelaria', x: 0.66, y: 0.8 },
  { id: 'dagua', name: 'Dagua', x: 0.4, y: 0.64 },
  { id: 'roldanillo', name: 'Roldanillo', x: 0.58, y: 0.2 },
] as const;
