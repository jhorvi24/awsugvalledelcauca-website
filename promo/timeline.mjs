/* ============================================================
   Línea de tiempo compartida del video de presentación.
   La usan la música (music.mjs, en Node) y la animación
   (intro.js, en el navegador): así imagen y sonido caen en el
   mismo beat. Todo en segundos.
   ============================================================ */

export const BPM = 160;
export const BEAT = 60 / BPM; // 0.375 s
export const BAR = BEAT * 4; // 1.5 s
export const FPS = 30;

/** Escenas en compases (múltiplos de 4 para que las frases musicales cuadren) */
export const SCENES = [
  { id: 'intro', bars: 4 },
  { id: 'title', bars: 4 },
  { id: 'passport', bars: 4 },
  { id: 'tour', bars: 8 },
  { id: 'retos', bars: 8 },
  { id: 'roadmap', bars: 8 },
  { id: 'eventos', bars: 4 },
  { id: 'comunidad', bars: 8 },
  { id: 'outro', bars: 4 },
];

let acc = 0;
/** Inicio (s) y compás inicial de cada escena */
export const AT = {};
export const BAR_AT = {};
for (const s of SCENES) {
  AT[s.id] = acc * BAR;
  BAR_AT[s.id] = acc;
  acc += s.bars;
}
export const TOTAL_BARS = acc;
export const TAIL = 2.4;
export const DURATION = TOTAL_BARS * BAR + TAIL;

/** Tiempo absoluto a partir de escena + beats */
export const t = (scene, beats = 0) => AT[scene] + beats * BEAT;

/* ---------- Páginas del recorrido (una por compás) ---------- */
export const TOUR = [
  { id: 'home', label: 'Inicio', path: '/', text: 'Tu base: el próximo encuentro, las charlas nuevas y el reto del día.' },
  { id: 'charlas', label: 'Charlas', path: '/charlas/', text: '17 charlas, 15 con video, con filtros por nivel, tema y speaker.' },
  { id: 'eventos', label: 'Eventos', path: '/eventos/', text: 'Los próximos encuentros y la historia de la comunidad.' },
  { id: 'roadmap', label: 'Roadmap', path: '/roadmap/', text: 'Rutas hacia tu certificación AWS, hito por hito.' },
  { id: 'cursos', label: 'Cursos', path: '/cursos/', text: '24 cursos curados, priorizando lo gratuito y oficial.' },
  { id: 'reto', label: 'Reto', path: '/reto/', text: 'Una pregunta diaria y un modo arcade de 60 segundos.' },
  { id: 'comunidad', label: 'Comunidad', path: '/comunidad/', text: 'Propón charlas, conversa y súmate a la comunidad.' },
  { id: 'pasaporte', label: 'Pasaporte', path: '/pasaporte/', text: 'Tu nivel, tus insignias y tu credencial para compartir.' },
];

/* ---------- Roadmap: datos reales de src/data/roadmap.yaml ---------- */
export const TRACKS = [
  { id: 'fundamentos', title: 'Fundamentos', color: '#7cf5a8', nodes: 3, certs: ['CLF-C02'] },
  { id: 'arquitectura', title: 'Arquitectura', color: '#38e1ff', nodes: 5, certs: ['SAA-C03', 'SAP-C03'] },
  { id: 'devops', title: 'Desarrollo y DevOps', color: '#ff9f1c', nodes: 5, certs: ['DVA-C03', 'DOP-C02'] },
  { id: 'ia', title: 'Datos e IA', color: '#b79cff', nodes: 5, certs: ['AIF-C01', 'MLA-C02', 'AIP-C01'] },
  { id: 'seguridad', title: 'Seguridad', color: '#ff6b81', nodes: 4, certs: ['SCS-C03'] },
];
// Un hito se enciende cada medio beat desde el beat 4 de la escena
export const ROADMAP_NODE_TIMES = [];
{
  let k = 0;
  for (const tr of TRACKS) for (let i = 0; i < tr.nodes; i++) ROADMAP_NODE_TIMES.push(t('roadmap', 4 + k++ * 1));
}

/* ---------- Arcade: un acierto por beat ---------- */
/* Escena de retos (32 beats): 0-2 tarjeta · 2-12 reto diario · 14-27 arcade · 28 récord */
export const ARCADE_HITS = Array.from({ length: 14 }, (_, i) => t('retos', 14 + i));

/* ---------- Efectos de sonido (los dispara music.mjs) ---------- */
export const SFX = [
  { at: t('intro', 6), type: 'coin' },
  { at: t('intro', 8), type: 'power' },
  { at: t('title', 0), type: 'hit' },
  { at: t('title', 1), type: 'hit' },
  { at: t('title', 2), type: 'hit' },
  { at: t('title', 3), type: 'hit' },
  { at: t('passport', 2), type: 'xp' },
  { at: t('passport', 4), type: 'xp' },
  { at: t('passport', 6), type: 'xp' },
  { at: t('passport', 8), type: 'levelup' },
  ...[10, 10.5, 11, 11.5, 12, 12.5, 13, 13.5].map((b) => ({ at: t('passport', b), type: 'blip' })),
  ...TOUR.map((_, i) => ({ at: t('tour', i * 4), type: 'select' })),
  { at: t('retos', 0), type: 'stage' },
  { at: t('retos', 5), type: 'blip' },
  { at: t('retos', 6), type: 'blip' },
  { at: t('retos', 7), type: 'click' },
  { at: t('retos', 7.5), type: 'correct' },
  { at: t('retos', 8), type: 'xp' },
  { at: t('retos', 12.5), type: 'whoosh' },
  ...ARCADE_HITS.map((at) => ({ at, type: 'correct-short' })),
  { at: t('retos', 28), type: 'levelup' },
  { at: t('roadmap', 0), type: 'stage' },
  ...ROADMAP_NODE_TIMES.map((at) => ({ at, type: 'blip' })),
  { at: t('roadmap', 30), type: 'levelup' },
  { at: t('eventos', 0), type: 'stage' },
  { at: t('eventos', 8), type: 'click' },
  { at: t('eventos', 9), type: 'coin' },
  { at: t('comunidad', 0), type: 'stage' },
  ...[3, 5, 7, 9, 11, 13].map((b) => ({ at: t('comunidad', b), type: 'ping' })),
  { at: t('comunidad', 22), type: 'whoosh' },
  { at: t('outro', 0), type: 'levelup' },
  { at: t('outro', 6), type: 'power' },
];
