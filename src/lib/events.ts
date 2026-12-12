import raw from '../data/events.json';

export type MeetupEvent = {
  id: string;
  title: string;
  description: string;
  modalidad: string;
  tipo: string;
  lugar: string;
  url: string;
  mesCorto: string;
  dia: string;
  fechaLarga: string;
  hora: string;
  startISO: string;
};

type Feed = { generatedAt: string; events: MeetupEvent[] };

const feed = raw as Feed;

/** Margen: un evento se considera "en curso" hasta 3 h después de empezar. */
export const LIVE_WINDOW_MS = 3 * 3600 * 1000;

export function allEvents(): MeetupEvent[] {
  return [...feed.events].sort((a, b) => Date.parse(a.startISO) - Date.parse(b.startISO));
}

/** Calculado en build. El cliente reevalúa con `data-start` (sitio estático). */
export function splitEvents(now = Date.now()) {
  const evs = allEvents();
  const upcoming = evs.filter((e) => Date.parse(e.startISO) + LIVE_WINDOW_MS >= now);
  const past = evs.filter((e) => Date.parse(e.startISO) + LIVE_WINDOW_MS < now).reverse();
  return { upcoming, past, next: upcoming[0] ?? null, generatedAt: feed.generatedAt };
}

export function eventSlug(e: MeetupEvent) {
  return e.id.replace(/[^\w-]/g, '').toLowerCase();
}

/** Archivo .ics (RFC 5545) para "Agregar al calendario". */
export function toICS(e: MeetupEvent): string {
  const start = new Date(e.startISO);
  const end = new Date(start.getTime() + 2 * 3600 * 1000);
  const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const escape = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//AWS UG Valle del Cauca//ugvalledelcauca.com//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${eventSlug(e)}@ugvalledelcauca.com`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${escape(e.title)}`,
    `DESCRIPTION:${escape(`${e.description}\n\nRegistro: ${e.url}`)}`,
    `LOCATION:${escape(e.lugar || e.modalidad)}`,
    `URL:${e.url}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

const fmtDay = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Bogota' });
const fmtShort = new Intl.DateTimeFormat('es-CO', { month: 'short', year: 'numeric', timeZone: 'America/Bogota' });

export const formatDate = (d: Date) => fmtDay.format(d);
export const formatMonth = (d: Date) => fmtShort.format(d).replace('.', '');
