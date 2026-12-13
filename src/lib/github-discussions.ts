import { SITE } from './site';

/**
 * Discusiones recientes de GitHub Discussions, consultadas en build.
 * Requiere el secret GITHUB_DISCUSSIONS_TOKEN (fine-grained, Discussions: read-only).
 * Sin token, o si la API falla, devuelve [] y el sitio muestra una invitación.
 *
 * Moderación: el sitio solo muestra discusiones abiertas por organizadores (OWNER, MEMBER,
 * COLLABORATOR) o marcadas con la etiqueta `destacado`, que solo puede poner quien modera.
 * Así un spam o un phishing en Discussions no termina publicado en el dominio de la comunidad.
 */

const TRUSTED = new Set(['OWNER', 'MEMBER', 'COLLABORATOR']);
export const FEATURED_LABEL = 'destacado';

export type Discussion = {
  title: string;
  url: string;
  category: { name: string; emoji: string };
  author: { login: string; avatarUrl: string } | null;
  comments: number;
  upvotes: number;
  createdAt: string;
};

/** Categorías de conversación (ver docs/COMMUNITY_SETUP.md). */
export const DISCUSSION_CATEGORIES = [
  { slug: 'anuncios', name: 'Anuncios', emoji: '📣', text: 'Noticias de la comunidad y próximos meetups. Publican los organizadores, todos comentan.' },
  { slug: 'preguntas-y-respuestas', name: 'Preguntas y respuestas', emoji: '🙋', text: 'Dudas técnicas sobre AWS. Se marca la respuesta que resolvió el problema.' },
  { slug: 'charlas', name: 'Charlas', emoji: '🎤', text: 'Un hilo por charla para preguntarle al speaker y compartir recursos.' },
  { slug: 'mostrar-y-contar', name: 'Mostrar y contar', emoji: '🚀', text: 'Proyectos, demos y logros: lo que construiste en la nube.' },
  { slug: 'empleos', name: 'Empleos', emoji: '💼', text: 'Vacantes cloud en Cali, el Valle y remoto.' },
  { slug: 'ideas-para-eventos', name: 'Ideas para eventos', emoji: '💡', text: 'Propuestas de charlas, talleres y temas para los próximos encuentros.' },
] as const;

type GqlNode = {
  title: string;
  url: string;
  createdAt: string;
  upvoteCount: number;
  comments: { totalCount: number };
  category: { name: string; emoji: string; emojiHTML?: string };
  author: { login: string; avatarUrl: string } | null;
  authorAssociation: string;
  labels: { nodes: { name: string }[] } | null;
};

type GqlResponse = {
  data?: { repository?: { discussions?: { nodes?: GqlNode[] } } | null };
  errors?: { message: string }[];
};

const QUERY = `query($owner:String!,$name:String!,$n:Int!){
  repository(owner:$owner,name:$name){
    discussions(first:$n, orderBy:{field:CREATED_AT, direction:DESC}){
      nodes{ title url createdAt upvoteCount comments{ totalCount } category{ name emoji } author{ login avatarUrl(size:64) } authorAssociation labels(first:10){ nodes{ name } } }
    }
  }
}`;

/** GitHub entrega el emoji de la categoría como shortcode (":bulb:"). Mapeamos los habituales. */
const SHORTCODES: Record<string, string> = {
  ':mega:': '📣',
  ':loudspeaker:': '📢',
  ':pray:': '🙏',
  ':raising_hand:': '🙋',
  ':speech_balloon:': '💬',
  ':microphone:': '🎤',
  ':raised_hands:': '🙌',
  ':rocket:': '🚀',
  ':briefcase:': '💼',
  ':bulb:': '💡',
  ':ballot_box:': '🗳️',
};

let cache: Promise<Discussion[]> | null = null;

export function recentDiscussions(n = 8): Promise<Discussion[]> {
  cache ??= fetchDiscussions(n);
  return cache;
}

async function fetchDiscussions(n: number): Promise<Discussion[]> {
  const token = import.meta.env.GITHUB_DISCUSSIONS_TOKEN as string | undefined;
  if (!token) return [];
  const [owner, name] = SITE.githubRepo.split('/');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: {
        Authorization: `bearer ${token}`,
        'Content-Type': 'application/json',
        'User-Agent': 'ugvalle-site-build',
      },
      // Pedimos de más porque luego filtramos por moderación
      body: JSON.stringify({ query: QUERY, variables: { owner, name, n: Math.min(50, n * 5) } }),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as GqlResponse;
    if (json.errors?.length) throw new Error(json.errors.map((e) => e.message).join('; '));
    const nodes = json.data?.repository?.discussions?.nodes ?? [];
    const repoUrl = `https://github.com/${SITE.githubRepo}/discussions/`;
    return nodes
      .filter((d) => TRUSTED.has(d.authorAssociation) || d.labels?.nodes.some((l) => l.name.toLowerCase() === FEATURED_LABEL))
      .filter((d) => d.url.startsWith(repoUrl))
      .slice(0, n)
      .map((d) => ({
        title: d.title,
        url: d.url,
        createdAt: d.createdAt,
        upvotes: d.upvoteCount,
        comments: d.comments.totalCount,
        category: { name: d.category.name, emoji: SHORTCODES[d.category.emoji] ?? '💬' },
        author:
          d.author && d.author.avatarUrl.startsWith('https://avatars.githubusercontent.com/')
            ? d.author
            : d.author
              ? { login: d.author.login, avatarUrl: '' }
              : null,
      }));
  } catch (err) {
    console.warn('[github-discussions] No se pudieron traer las discusiones:', (err as Error).message);
    return [];
  } finally {
    clearTimeout(timer);
  }
}
