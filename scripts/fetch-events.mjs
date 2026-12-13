#!/usr/bin/env node
/* ============================================================
   fetch-events.mjs
   ------------------------------------------------------------
   Descarga el feed iCal publico del grupo de Meetup, parsea los
   eventos futuros y genera src/data/events.json para que el sitio
   los renderice dinamicamente.

   No requiere credenciales: usa el feed .ics publico del grupo.

   Uso:
       node scripts/fetch-events.mjs

   Variables de entorno (opcionales):
       MEETUP_GROUP   urlname del grupo (default: aws-user-group-valle-del-cauca)
       MAX_EVENTS     numero maximo de eventos a publicar (default: 6)
   ============================================================ */

import { writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

const GROUP = process.env.MEETUP_GROUP || 'aws-user-group-valle-del-cauca';
const MAX_EVENTS = Number(process.env.MAX_EVENTS || 6);
const ICAL_URL = `https://www.meetup.com/${GROUP}/events/ical/`;
const OUTPUT = join(ROOT, 'src', 'data', 'events.json');

const MESES_ES = [
    'ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN',
    'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'
];
const MESES_LARGO_ES = [
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
];
const DIAS_ES = [
    'domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'
];

/**
 * Descarga texto de una URL siguiendo redirecciones.
 */
async function fetchText(url) {
    const res = await fetch(url, {
        headers: {
            'User-Agent': 'awsug-valle-website/1.0 (+https://github.com/awsugvalle)',
            'Accept': 'text/calendar, text/plain, */*'
        },
        redirect: 'follow'
    });
    if (!res.ok) {
        throw new Error(`HTTP ${res.status} al descargar ${url}`);
    }
    return res.text();
}

/**
 * Desdobla lineas plegadas del formato iCal (RFC 5545): una linea de
 * continuacion empieza con espacio o tab y se une a la anterior.
 */
function unfoldLines(raw) {
    const lines = raw.replace(/\r\n/g, '\n').split('\n');
    const out = [];
    for (const line of lines) {
        if ((line.startsWith(' ') || line.startsWith('\t')) && out.length > 0) {
            out[out.length - 1] += line.slice(1);
        } else {
            out.push(line);
        }
    }
    return out;
}

/**
 * Decodifica valores de texto iCal: \n -> salto, \, \; \\ escapados.
 */
function decodeICalText(value) {
    return value
        .replace(/\\n/gi, '\n')
        .replace(/\\,/g, ',')
        .replace(/\\;/g, ';')
        .replace(/\\\\/g, '\\');
}

/**
 * Parsea una fecha iCal tipo 20260926T100000 (con o sin Z).
 * Se interpreta en la zona horaria del grupo (America/Bogota = -05:00),
 * generando un timestamp UTC correcto.
 */
function parseICalDate(value) {
    const m = value.match(/(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?/);
    if (!m) return null;
    const [, y, mo, d, h, mi, s, z] = m;
    if (z) {
        return new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +s));
    }
    // Hora local Colombia (UTC-5): sumamos 5h para obtener UTC.
    return new Date(Date.UTC(+y, +mo - 1, +d, +h + 5, +mi, +s));
}

/**
 * Extrae los VEVENT de un texto iCal como objetos crudos {clave: valor}.
 */
function parseVEvents(raw) {
    const lines = unfoldLines(raw);
    const events = [];
    let current = null;

    for (const line of lines) {
        if (line === 'BEGIN:VEVENT') {
            current = {};
            continue;
        }
        if (line === 'END:VEVENT') {
            if (current) events.push(current);
            current = null;
            continue;
        }
        if (!current) continue;

        const idx = line.indexOf(':');
        if (idx === -1) continue;
        const rawKey = line.slice(0, idx);
        const value = line.slice(idx + 1);
        const key = rawKey.split(';')[0]; // ignora parametros como ;TZID=...
        current[key] = value;
    }
    return events;
}

/**
 * Deriva la modalidad (Presencial / Virtual) a partir de la descripcion
 * y la ubicacion del evento.
 */
function inferModalidad(texto, location) {
    const t = `${texto} ${location}`.toLowerCase();
    if (/(online|virtual|zoom|teams|meet|youtube|en linea|en l\u00ednea|streaming)/.test(t)) {
        return 'Virtual';
    }
    return 'Presencial';
}

/**
 * Intenta extraer una ubicacion legible desde la descripcion.
 * Busca lineas tipo "Lugar: ...".
 */
function extractLugar(descripcion, location) {
    if (location && location.trim()) return location.trim();
    const m = descripcion.match(/(?:lugar|ubicaci[o\u00f3]n)\s*:?\s*([^\n]+)/i);
    if (m) return m[1].replace(/[*_#]/g, '').trim();
    return '';
}

/**
 * Genera una descripcion corta (primer parrafo util) sin markdown ni emojis
 * de encabezado, limitada en longitud.
 */
function shortDescription(descripcion) {
    const cleaned = descripcion
        .replace(/^AWS User Group Valle del Cauca\s*/i, '')
        .replace(/\*\*/g, '')
        .replace(/[*_#]/g, '')
        .trim();
    const parrafos = cleaned.split('\n').map(p => p.trim()).filter(Boolean);
    let texto = parrafos[0] || '';
    if (texto.length < 40 && parrafos[1]) {
        texto = parrafos[1];
    }
    const MAX = 180;
    if (texto.length > MAX) {
        texto = texto.slice(0, MAX).replace(/\s+\S*$/, '') + '...';
    }
    return texto;
}

/**
 * Texto plano y acotado: el feed viene de un tercero y se publica sin revision
 * humana (cron), asi que quitamos etiquetas y los caracteres < > antes de guardar.
 */
function plain(str, max) {
    const t = String(str || '')
        .replace(/<[^>]*>/g, '')
        .replace(/[<>]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
    return t.length > max ? t.slice(0, max).replace(/\s+\S*$/, '') + '...' : t;
}

/** Solo enlaces https de meetup.com; cualquier otra cosa cae al grupo. */
function safeMeetupUrl(raw) {
    const fallback = `https://www.meetup.com/${GROUP}/events/`;
    try {
        const u = new URL(String(raw || '').trim());
        if (u.protocol === 'https:' && (u.hostname === 'www.meetup.com' || u.hostname === 'meetup.com')) return u.href;
    } catch {
        /* URL invalida */
    }
    return fallback;
}

function capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
}

/**
 * Convierte un VEVENT crudo en el objeto que consume el frontend.
 */
function toEvent(ve) {
    const start = parseICalDate(ve.DTSTART || '');
    if (!start) return null;

    const summary = plain(decodeICalText(ve.SUMMARY || ''), 140) || 'Evento AWS UG Valle del Cauca';
    const descripcionFull = decodeICalText(ve.DESCRIPTION || '');
    const location = decodeICalText(ve.LOCATION || '');
    const url = safeMeetupUrl(ve.URL);

    const lugar = extractLugar(descripcionFull, location);
    const modalidad = inferModalidad(descripcionFull, lugar);

    // Partes de fecha en horario Colombia (UTC-5).
    const bogota = new Date(start.getTime() - 5 * 3600 * 1000);
    const dia = bogota.getUTCDate();
    const mes = bogota.getUTCMonth();
    const anio = bogota.getUTCFullYear();
    const diaSemana = DIAS_ES[bogota.getUTCDay()];
    let hora = bogota.getUTCHours();
    const min = bogota.getUTCMinutes();
    const ampm = hora >= 12 ? 'PM' : 'AM';
    const hora12 = ((hora + 11) % 12) + 1;
    const horaStr = `${hora12}:${String(min).padStart(2, '0')} ${ampm}`;

    return {
        id: (ve.UID || url).replace(/@meetup\.com$/, ''),
        title: summary,
        description: plain(shortDescription(descripcionFull), 200),
        modalidad,
        tipo: 'Charla',
        lugar: plain(modalidad === 'Virtual' ? (lugar || 'Online') : lugar, 120),
        url,
        // Datos para render
        mesCorto: MESES_ES[mes],
        dia: String(dia).padStart(2, '0'),
        fechaLarga: `${capitalize(diaSemana)} ${dia} de ${MESES_LARGO_ES[mes]} ${anio}`,
        hora: horaStr,
        // ISO para ordenar/filtrar en cliente si hace falta
        startISO: start.toISOString()
    };
}

/**
 * Valida que el texto descargado luzca como un feed iCal real y no,
 * por ejemplo, una pagina de error HTML, un feed vacio o truncado.
 * Lanza un error si el feed no supera las comprobaciones.
 */
function assertLooksLikeICal(raw) {
    if (!raw || raw.length < 40) {
        throw new Error('El feed descargado esta vacio o es demasiado corto.');
    }
    if (!raw.includes('BEGIN:VCALENDAR')) {
        throw new Error('El feed no parece iCal (falta BEGIN:VCALENDAR). Posible cambio de formato o pagina de error.');
    }
    if (!raw.includes('END:VCALENDAR')) {
        throw new Error('El feed iCal parece truncado (falta END:VCALENDAR).');
    }
}

/**
 * Valida que cada evento tenga los campos minimos para renderizarse.
 * Un evento incompleto suele indicar que el formato del feed cambio.
 */
function validateEvents(eventos) {
    for (const e of eventos) {
        if (!e.title || !e.startISO || !e.url) {
            throw new Error(`Evento con campos obligatorios faltantes: ${JSON.stringify(e).slice(0, 120)}`);
        }
        if (Number.isNaN(new Date(e.startISO).getTime())) {
            throw new Error(`Evento con fecha invalida: ${e.title}`);
        }
    }
}

async function main() {
    console.log(`Descargando eventos de: ${ICAL_URL}`);
    const raw = await fetchText(ICAL_URL);

    // --- Fail-safe 1: el feed crudo debe lucir como iCal valido ---
    assertLooksLikeICal(raw);

    const vevents = parseVEvents(raw);

    // --- Fail-safe 2: si el feed tiene VEVENTs pero ninguno parsea,
    // es senal de cambio de formato: fallamos en vez de publicar vacio.
    const totalVEvents = (raw.match(/BEGIN:VEVENT/g) || []).length;

    const now = Date.now();
    const eventos = vevents
        .map(toEvent)
        .filter(Boolean)
        .filter(e => new Date(e.startISO).getTime() >= now - 3 * 3600 * 1000) // margen 3h
        .sort((a, b) => new Date(a.startISO) - new Date(b.startISO))
        .slice(0, MAX_EVENTS);

    if (totalVEvents > 0 && vevents.length === 0) {
        throw new Error(`El feed declara ${totalVEvents} VEVENT(s) pero no se pudo parsear ninguno. Posible cambio de formato; se conserva el events.json anterior.`);
    }

    // --- Fail-safe 3: los eventos resultantes deben ser coherentes ---
    validateEvents(eventos);

    // 0 eventos futuros es un estado legitimo (no hay eventos programados),
    // pero solo lo aceptamos si el feed en si mismo era valido, cosa que
    // ya garantizaron los fail-safes anteriores.
    const payload = {
        group: GROUP,
        source: ICAL_URL,
        generatedAt: new Date().toISOString(),
        count: eventos.length,
        events: eventos
    };

    await mkdir(dirname(OUTPUT), { recursive: true });
    await writeFile(OUTPUT, JSON.stringify(payload, null, 2) + '\n', 'utf8');

    console.log(`OK: ${eventos.length} evento(s) escritos en ${OUTPUT}`);
    if (eventos.length === 0) {
        console.warn('Aviso: el feed es valido pero no hay eventos futuros programados.');
    }
}

main().catch(err => {
    console.error('Error generando events.json (se conserva la version anterior):', err.message);
    process.exit(1);
});
