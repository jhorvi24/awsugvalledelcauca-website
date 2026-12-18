/**
 * Pasaporte Cloud: reglas del sistema de XP, niveles e insignias.
 * Módulo puro: lo usan las páginas (render en build) y los scripts de cliente.
 * El progreso vive solo en el navegador (localStorage), sin cuentas ni servidor.
 */

export type Level = { min: number; name: string; blurb: string };

export const LEVELS: readonly Level[] = [
  { min: 0, name: 'Semilla de caña', blurb: 'Acabas de aterrizar en el Valle.' },
  { min: 100, name: 'Explorador', blurb: 'Ya conoces el terreno.' },
  { min: 250, name: 'Constructor', blurb: 'Empiezas a levantar cosas en la nube.' },
  { min: 500, name: 'Arquitecto', blurb: 'Diseñas pensando en todo el sistema.' },
  { min: 900, name: 'Mentor', blurb: 'Otros aprenden contigo.' },
  { min: 1500, name: 'Héroe del Valle', blurb: 'Leyenda de la comunidad.' },
] as const;

export type ActionId =
  | 'visit'
  | 'watch_talk'
  | 'daily_correct'
  | 'daily_attempt'
  | 'daily_streak'
  | 'arcade_correct'
  | 'arcade_finish'
  | 'roadmap_node'
  | 'add_calendar'
  | 'join_meetup'
  | 'follow_youtube'
  | 'follow_linkedin'
  | 'follow_instagram'
  | 'propose_talk'
  | 'open_terminal'
  | 'konami'
  | 'logo_tap'
  | 'share_passport'
  | 'theme_switch'
  | 'search'
  | 'network_ping';

/** XP por acción. Las acciones "once" solo suman la primera vez (por clave). */
/** label: lo que ya hiciste (toast) · howTo: cómo conseguirlo (lista del pasaporte). */
export const ACTIONS: Record<ActionId, { xp: number; label: string; howTo: string; once?: boolean }> = {
  visit: { xp: 10, label: 'Exploraste una sección nueva', howTo: 'Explora una sección nueva del sitio' },
  watch_talk: { xp: 25, label: 'Viste una charla', howTo: 'Mira una charla' },
  daily_correct: { xp: 30, label: 'Acertaste el reto del día', howTo: 'Acierta el reto del día' },
  daily_attempt: { xp: 10, label: 'Jugaste el reto del día', howTo: 'Juega el reto del día' },
  daily_streak: { xp: 50, label: 'Bonus de racha', howTo: 'Mantén la racha del reto (10 XP por día, hasta 50)' },
  arcade_correct: { xp: 5, label: 'Aciertos en el modo arcade', howTo: 'Responde bien en el modo arcade' },
  arcade_finish: { xp: 20, label: 'Terminaste una ronda arcade', howTo: 'Termina una ronda del modo arcade' },
  roadmap_node: { xp: 40, label: 'Completaste un hito del roadmap', howTo: 'Completa un hito del roadmap' },
  add_calendar: { xp: 15, label: 'Agendaste un evento', howTo: 'Agenda un evento en tu calendario' },
  join_meetup: { xp: 20, label: 'Te uniste en Meetup', howTo: 'Únete al grupo en Meetup', once: true },
  follow_youtube: { xp: 15, label: 'Fuiste al canal de YouTube', howTo: 'Visita el canal de YouTube', once: true },
  follow_linkedin: { xp: 15, label: 'Conectaste en LinkedIn', howTo: 'Conecta con la comunidad en LinkedIn', once: true },
  follow_instagram: { xp: 10, label: 'Fuiste a Instagram', howTo: 'Visita la cuenta de Instagram', once: true },
  propose_talk: { xp: 40, label: 'Abriste una propuesta de charla', howTo: 'Propón una charla', once: true },
  open_terminal: { xp: 50, label: 'Encontraste la terminal secreta', howTo: 'Encuentra la terminal secreta', once: true },
  konami: { xp: 75, label: '¡Modo salsa desbloqueado!', howTo: 'Descubre el modo salsa', once: true },
  logo_tap: { xp: 25, label: 'Curiosidad de ingeniero', howTo: 'Ten curiosidad con el logo', once: true },
  share_passport: { xp: 20, label: 'Compartiste tu pasaporte', howTo: 'Comparte tu pasaporte o tu resultado', once: true },
  theme_switch: { xp: 5, label: 'Probaste el otro lado', howTo: 'Prueba el otro tema', once: true },
  search: { xp: 5, label: 'Usaste la búsqueda', howTo: 'Usa la búsqueda', once: true },
  network_ping: { xp: 15, label: 'Pusiste a hablar la red del Valle', howTo: 'Haz hablar la red del Valle', once: true },
};

export type PassportState = {
  v: 1;
  xp: number;
  /** claves de acciones ya premiadas (p. ej. "visit:/charlas/", "watch_talk:abc", "join_meetup") */
  done: string[];
  badges: string[];
  streak: number;
  bestStreak: number;
  /** último día (AAAA-MM-DD, hora Colombia) en que jugó el reto diario */
  lastDaily: string | null;
  dailyHistory: Record<string, boolean>;
  arcadeBest: number;
  roadmap: string[];
  createdAt: string;
  callsign: string | null;
};

export const emptyState = (): PassportState => ({
  v: 1,
  xp: 0,
  done: [],
  badges: [],
  streak: 0,
  bestStreak: 0,
  lastDaily: null,
  dailyHistory: {},
  arcadeBest: 0,
  roadmap: [],
  createdAt: new Date().toISOString(),
  callsign: null,
});

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const KEY_RE = /^[\w:/.\-]{1,96}$/;
const MAX_LIST = 500;
const int = (v: unknown, max = 1e7) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0);
const keys = (v: unknown) =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && KEY_RE.test(x)))].slice(0, MAX_LIST) : [];

/** Nombre que se muestra mientras la persona no elige uno. */
export const DEFAULT_CALLSIGN = 'builder-del-valle';

/** Mismo formato que acepta el campo de la credencial. */
export const cleanCallsign = (v: string) => v.trim().replace(/[^\w\-áéíóúñ]/gi, '-').slice(0, 24);

/**
 * Convierte cualquier dato (localStorage, código de respaldo) en un estado válido.
 * Lista blanca de claves y tipos estrictos: nada de lo que entra llega sin validar al DOM.
 */
export function sanitizePassport(raw: unknown): PassportState {
  const base = emptyState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const r = raw as Record<string, unknown>;
  const history: Record<string, boolean> = {};
  if (r.dailyHistory && typeof r.dailyHistory === 'object' && !Array.isArray(r.dailyHistory)) {
    for (const [k, v] of Object.entries(r.dailyHistory).slice(-MAX_LIST)) {
      if (DAY_RE.test(k) && typeof v === 'boolean') history[k] = v;
    }
  }
  const created = typeof r.createdAt === 'string' && !Number.isNaN(Date.parse(r.createdAt)) ? new Date(r.createdAt).toISOString() : base.createdAt;
  const callsign = typeof r.callsign === 'string' ? cleanCallsign(r.callsign) || null : null;
  return {
    v: 1,
    xp: int(r.xp),
    done: keys(r.done),
    badges: keys(r.badges),
    streak: int(r.streak, 1e5),
    bestStreak: int(r.bestStreak, 1e5),
    lastDaily: typeof r.lastDaily === 'string' && DAY_RE.test(r.lastDaily) ? r.lastDaily : null,
    dailyHistory: history,
    arcadeBest: int(r.arcadeBest),
    roadmap: keys(r.roadmap),
    createdAt: created,
    callsign,
  };
}

export type Badge = {
  id: string;
  name: string;
  hint: string;
  /** Lo que se muestra al desbloquearla (en pasado) */
  earned: string;
  /** color de acento del token */
  tone: 'cane' | 'signal' | 'accent' | 'lilac' | 'coral';
  glyph: string;
  test: (s: PassportState) => boolean;
};

const count = (s: PassportState, prefix: string) => s.done.filter((d) => d.startsWith(prefix)).length;

export const SECTION_PATHS = ['/', '/eventos/', '/charlas/', '/roadmap/', '/cursos/', '/reto/', '/comunidad/', '/pasaporte/'];

export const BADGES: readonly Badge[] = [
  { id: 'aterrizaje', name: 'Aterrizaje', hint: 'Visita el sitio por primera vez.', earned: 'Llegaste al Valle.', tone: 'cane', glyph: '✦', test: (s) => count(s, 'visit:') >= 1 },
  { id: 'explorador', name: 'Explorador total', hint: 'Recorre todas las secciones del sitio.', earned: 'Recorriste todas las secciones.', tone: 'signal', glyph: '⌖', test: (s) => SECTION_PATHS.every((p) => s.done.includes(`visit:${p}`)) },
  { id: 'cinefilo', name: 'Cinéfilo cloud', hint: 'Mira 3 charlas grabadas.', earned: 'Viste 3 charlas grabadas.', tone: 'accent', glyph: '▶', test: (s) => count(s, 'watch_talk:') >= 3 },
  { id: 'maraton', name: 'Maratón', hint: 'Mira 8 charlas grabadas.', earned: 'Viste 8 charlas grabadas.', tone: 'coral', glyph: '⏵⏵', test: (s) => count(s, 'watch_talk:') >= 8 },
  { id: 'primer-reto', name: 'Primer reto', hint: 'Juega el reto del día.', earned: 'Jugaste tu primer reto del día.', tone: 'cane', glyph: '?', test: (s) => Object.keys(s.dailyHistory).length >= 1 },
  { id: 'racha-3', name: 'Racha de 3', hint: 'Juega el reto 3 días seguidos.', earned: 'Jugaste el reto 3 días seguidos.', tone: 'accent', glyph: '3', test: (s) => s.bestStreak >= 3 },
  { id: 'racha-7', name: 'Semana perfecta', hint: 'Juega el reto 7 días seguidos.', earned: 'Jugaste el reto 7 días seguidos.', tone: 'coral', glyph: '7', test: (s) => s.bestStreak >= 7 },
  { id: 'arcade', name: 'Arcade 800', hint: 'Haz 800 puntos o más en el modo arcade.', earned: 'Hiciste 800 puntos en el modo arcade.', tone: 'lilac', glyph: '★', test: (s) => s.arcadeBest >= 800 },
  { id: 'ruta', name: 'En ruta', hint: 'Completa tu primer hito del roadmap.', earned: 'Completaste tu primer hito del roadmap.', tone: 'signal', glyph: '◆', test: (s) => s.roadmap.length >= 1 },
  { id: 'ruta-5', name: 'Cinco hitos', hint: 'Completa 5 hitos del roadmap.', earned: 'Completaste 5 hitos del roadmap.', tone: 'lilac', glyph: '◆◆', test: (s) => s.roadmap.length >= 5 },
  { id: 'agenda', name: 'Agenda lista', hint: 'Agrega un evento a tu calendario.', earned: 'Agendaste un evento.', tone: 'cane', glyph: '◷', test: (s) => count(s, 'add_calendar') >= 1 },
  { id: 'conector', name: 'Conector', hint: 'Síguenos en Meetup, YouTube y LinkedIn.', earned: 'Nos sigues en Meetup, YouTube y LinkedIn.', tone: 'signal', glyph: '⟷', test: (s) => ['join_meetup', 'follow_youtube', 'follow_linkedin'].every((k) => s.done.includes(k)) },
  { id: 'speaker', name: 'Voz del Valle', hint: 'Propón una charla para un próximo evento.', earned: 'Abriste una propuesta de charla.', tone: 'accent', glyph: '◉', test: (s) => s.done.includes('propose_talk') },
  { id: 'hacker', name: 'Hacker del Valle', hint: 'Hay una terminal escondida. Prueba la tecla\u00a0`', earned: 'Encontraste la terminal secreta.', tone: 'cane', glyph: '>_', test: (s) => s.done.includes('open_terminal') },
  { id: 'salsero', name: 'Salsero', hint: '↑ ↑ ↓ ↓ ← → ← → B A, o búscalo en la paleta (⌘K)', earned: 'Desbloqueaste el modo salsa.', tone: 'coral', glyph: '♪', test: (s) => s.done.includes('konami') },
  { id: 'curioso', name: 'Curioso', hint: 'El logo esconde algo si insistes.', earned: 'Descubriste el secreto del logo.', tone: 'lilac', glyph: '⬡', test: (s) => s.done.includes('logo_tap') },
];

export function levelFor(xp: number) {
  let idx = 0;
  LEVELS.forEach((l, i) => {
    if (xp >= l.min) idx = i;
  });
  const current = LEVELS[idx]!;
  const next = LEVELS[idx + 1];
  const progress = next ? (xp - current.min) / (next.min - current.min) : 1;
  return { index: idx, current, next, progress: Math.max(0, Math.min(1, progress)) };
}

/** Fecha AAAA-MM-DD en hora de Colombia (UTC-5, sin horario de verano). */
export function bogotaDay(d = new Date()): string {
  const t = new Date(d.getTime() - 5 * 3600 * 1000);
  return t.toISOString().slice(0, 10);
}

export function dayDiff(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
}

/** Índice determinista (mismo para todos ese día) para el reto diario. */
export function dailyIndex(day: string, total: number): number {
  let h = 2166136261;
  for (const ch of `ugvalle:${day}`) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % total;
}
