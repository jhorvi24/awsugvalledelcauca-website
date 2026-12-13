/* ============================================================
   Video de presentación del AWS UG Valle del Cauca.
   Una sola línea de tiempo GSAP en pausa: en modo render se
   posiciona fotograma a fotograma (window.__seek) y en modo en
   vivo sigue a la música. Tiempos en promo/timeline.mjs.
   ============================================================ */
import { gsap } from '/node_modules/gsap/index.js';
import { ARCADE_HITS, AT, BEAT, DURATION, ROADMAP_NODE_TIMES, TOUR, TRACKS, t } from './timeline.mjs';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (markup) => {
  const d = document.createElement('div');
  d.innerHTML = markup.trim();
  return d.firstElementChild;
};
let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

const LOGO = '/public/assets/images/logo.png';
const world = $('#world');
const tl = gsap.timeline({ paused: true, defaults: { ease: 'power3.out' } });

/* ---------- utilidades de animación ---------- */
const call = (fn, at) => tl.call(fn, null, at);
const flash = (at, o = 0.7, d = 0.45) => tl.fromTo('.flash', { opacity: o }, { opacity: 0, duration: d, ease: 'power2.out', immediateRender: false }, at);
const shake = (at, a = 14) => tl.fromTo(world, { x: -a, y: a / 2 }, { x: 0, y: 0, duration: 0.35, ease: 'elastic.out(1, 0.3)', immediateRender: false }, at);
const wipe = (at) => tl.fromTo('.wipe', { x: -3100 }, { x: 2100, duration: 0.8, ease: 'none', immediateRender: false }, at - 0.39);
const counter = (node, from, to, at, dur = 0.35, fmt = (v) => v.toLocaleString('es-CO')) => {
  const o = { v: from };
  tl.to(o, { v: to, duration: dur, ease: 'power1.out', onUpdate: () => (node.textContent = fmt(Math.round(o.v))) }, at);
};
const type = (node, at, step = 0.04) => {
  const text = node.textContent;
  node.textContent = '';
  const spans = [...text].map((ch) => {
    const s = document.createElement('span');
    s.textContent = ch;
    s.style.opacity = '0';
    node.append(s);
    return s;
  });
  tl.to(spans, { opacity: 1, duration: 0.01, stagger: step, ease: 'none' }, at);
};
const blink = (node, at, times = 6, gap = 0.16) =>
  tl.fromTo(node, { opacity: 1 }, { opacity: 0, duration: 0.01, repeat: times * 2 - 1, yoyo: true, repeatDelay: gap, ease: 'none', immediateRender: false }, at);
const COLORS = ['#ff9f1c', '#38e1ff', '#7cf5a8', '#b79cff', '#ff6b81'];
const burst = (x, y, at, n = 26, spread = 360) => {
  for (let i = 0; i < n; i++) {
    const s = el(`<i class="spark" style="left:${x}px;top:${y}px;background:${COLORS[i % 5]};opacity:0"></i>`);
    $('#fx').append(s);
    const a = rnd() * Math.PI * 2;
    const d = spread * (0.35 + rnd() * 0.65);
    tl.fromTo(s, { opacity: 1, x: 0, y: 0, scale: 1, rotation: 0 }, { x: Math.cos(a) * d, y: Math.sin(a) * d + 80, scale: 0.2, rotation: rnd() * 540, opacity: 0, duration: 1, ease: 'power3.out', immediateRender: false }, at);
  }
};
const scene = (id, markup) => {
  const s = el(`<section class="scene" id="s-${id}">${markup}</section>`);
  world.append(s);
  return s;
};
const show = (node, from, to) => {
  tl.set(node, { visibility: 'visible' }, from);
  if (to !== undefined) tl.set(node, { visibility: 'hidden' }, to);
};
const hudXP = $('[data-hud-xp]');
let xpNow = 0;
const gainXP = (amount, at) => {
  counter(hudXP, xpNow, xpNow + amount, at, 0.4);
  xpNow += amount;
};
const hudStage = (text, at) => call(() => ($('[data-hud-stage]').textContent = text), at);
const pop = (parent, text, x, y, at, color = 'var(--cane)') => {
  const p = el(`<span class="xp-pop" style="left:${x}px;top:${y}px;color:${color};opacity:0">${text}</span>`);
  parent.append(p);
  tl.fromTo(p, { opacity: 0, y: 20, scale: 0.6 }, { opacity: 1, y: -20, scale: 1, duration: 0.3, ease: 'back.out(2)', immediateRender: false }, at);
  tl.to(p, { opacity: 0, y: -70, duration: 0.4, ease: 'power1.in' }, at + 0.7);
};
const stageCard = (s, n, name, at) => {
  const card = el(`<div class="stagecard"><p class="px">STAGE ${n}</p><h2>${name}</h2></div>`);
  const label = el(`<div class="stagelabel" style="opacity:0"><span class="px">STAGE ${n}</span>${name}</div>`);
  s.append(card, label);
  flash(at, 0.55);
  tl.fromTo(card, { opacity: 0, scale: 1.4 }, { opacity: 1, scale: 1, duration: 0.3, ease: 'power4.out' }, at);
  tl.to(card, { opacity: 0, scale: 0.8, duration: 0.25, ease: 'power2.in' }, at + 0.62);
  tl.to(label, { opacity: 1, duration: 0.3 }, at + 0.8);
  hudStage(`STAGE ${n} · ${name.toUpperCase()}`, at);
};

/* ---------- red del Valle (mismas coordenadas que el hero de la web) ---------- */
const VALLE = [
  ['Cali', 0.56, 0.7, 1], ['Jamundí', 0.52, 0.86], ['Yumbo', 0.55, 0.6], ['Palmira', 0.7, 0.68], ['Buenaventura', 0.16, 0.66], ['Buga', 0.68, 0.45],
  ['Tuluá', 0.7, 0.33], ['Cartago', 0.74, 0.08], ['Sevilla', 0.85, 0.22], ['Candelaria', 0.66, 0.8], ['Dagua', 0.4, 0.64], ['Roldanillo', 0.58, 0.2],
];
function valle(parent, box, at, until) {
  const P = VALLE.map(([name, x, y, hub]) => ({ name, hub: !!hub, x: box.x + x * box.w, y: box.y + y * box.h }));
  const edges = new Set();
  P.forEach((p, i) => {
    P.map((q, j) => [j, Math.hypot(p.x - q.x, p.y - q.y)])
      .filter(([j]) => j !== i)
      .sort((a, b) => a[1] - b[1])
      .slice(0, 2)
      .forEach(([j]) => edges.add([Math.min(i, j), Math.max(i, j)].join('-')));
    if (!p.hub) edges.add([0, i].sort((a, b) => a - b).join('-'));
  });
  const E = [...edges].map((k) => k.split('-').map(Number));
  const hex = (x, y, r) =>
    Array.from({ length: 6 }, (_, k) => {
      const a = -Math.PI / 2 + (k * Math.PI) / 3;
      return `${(x + r * Math.cos(a)).toFixed(1)},${(y + r * Math.sin(a)).toFixed(1)}`;
    }).join(' ');
  const svg = el(`<svg class="valle" viewBox="0 0 1920 1080">
    ${E.map(([a, b]) => `<line class="v-edge" x1="${P[a].x}" y1="${P[a].y}" x2="${P[b].x}" y2="${P[b].y}" />`).join('')}
    ${P.filter((p) => p.hub).map((p) => `<polygon class="v-hubring" points="${hex(p.x, p.y, 46)}" />`).join('')}
    ${P.map((p) => `<polygon class="v-node ${p.hub ? 'v-hub' : ''}" points="${hex(p.x, p.y, p.hub ? 18 : 11)}" />`).join('')}
    ${P.map((p) => `<text class="v-label ${p.hub ? 'hub' : ''}" x="${p.x + (p.hub ? 30 : 20)}" y="${p.y + 7}">${p.name}</text>`).join('')}
    ${E.slice(0, 12).map(() => '<circle class="v-packet" r="5" cx="-20" cy="-20" />').join('')}
  </svg>`);
  parent.append(svg);
  $$('.v-edge', svg).forEach((ln) => {
    const len = Math.hypot(ln.x2.baseVal.value - ln.x1.baseVal.value, ln.y2.baseVal.value - ln.y1.baseVal.value);
    gsap.set(ln, { strokeDasharray: len, strokeDashoffset: len });
  });
  tl.to($$('.v-edge', svg), { strokeDashoffset: 0, duration: 0.6, stagger: 0.025, ease: 'power2.out' }, at);
  tl.from($$('.v-node, .v-hubring', svg), { scale: 0, transformOrigin: '50% 50%', duration: 0.4, stagger: 0.04, ease: 'back.out(3)' }, at + 0.15);
  tl.from($$('.v-label', svg), { opacity: 0, duration: 0.4, stagger: 0.03 }, at + 0.4);
  tl.fromTo($$('.v-hubring', svg), { scale: 1, opacity: 0.8, transformOrigin: '50% 50%' }, { scale: 1.6, opacity: 0, duration: BEAT * 4, repeat: Math.floor((until - at) / (BEAT * 4)), ease: 'power2.out', immediateRender: false }, at + 0.5);
  $$('.v-packet', svg).forEach((c, i) => {
    const [a, b] = E[(i * 5) % E.length];
    const [p, q] = rnd() > 0.5 ? [P[a], P[b]] : [P[b], P[a]];
    const dur = 0.9 + rnd() * 0.9;
    c.setAttribute('fill', COLORS[i % 5]);
    tl.fromTo(c, { attr: { cx: p.x, cy: p.y } }, { attr: { cx: q.x, cy: q.y }, duration: dur, repeat: Math.max(0, Math.floor((until - at - 0.8) / dur) - 1), ease: 'none', immediateRender: false }, at + 0.8 + rnd() * 0.6);
  });
  return P;
}

/* ---------- astronauta (mismo que el secreto de la web) ---------- */
const ASTRO = `<svg class="astro" viewBox="0 0 120 150"><defs><clipPath id="v-visor"><circle cx="60" cy="42" r="24"/></clipPath></defs>
<g><path d="M34 112 q6 26 12 0 z" fill="#ff9f1c"/><path d="M74 112 q6 26 12 0 z" fill="#ff9f1c"/></g>
<g stroke="#0d1220" stroke-width="3" stroke-linejoin="round"><rect x="22" y="58" width="76" height="56" rx="14" fill="#c9d1e3"/><rect x="40" y="102" width="16" height="30" rx="8" fill="#f4f6fb"/><rect x="64" y="102" width="16" height="30" rx="8" fill="#f4f6fb"/><rect x="36" y="124" width="22" height="14" rx="6" fill="#c9d1e3"/><rect x="62" y="124" width="22" height="14" rx="6" fill="#c9d1e3"/><rect x="12" y="44" width="16" height="40" rx="8" fill="#f4f6fb" transform="rotate(-38 20 80)"/><circle cx="7" cy="52" r="8" fill="#c9d1e3"/><rect x="90" y="64" width="16" height="38" rx="8" fill="#f4f6fb" transform="rotate(-14 98 64)"/><circle cx="104" cy="100" r="8" fill="#c9d1e3"/><rect x="31" y="60" width="58" height="56" rx="20" fill="#f4f6fb"/><rect x="45" y="80" width="30" height="19" rx="4" fill="#0d1220"/><line x1="88" y1="16" x2="96" y2="3"/><circle cx="60" cy="40" r="34" fill="#f4f6fb"/><circle cx="60" cy="42" r="26" fill="#0d1220"/></g>
<circle cx="53" cy="89" r="3" fill="#ff9f1c"/><circle cx="60" cy="89" r="3" fill="#38e1ff"/><circle cx="67" cy="89" r="3" fill="#7cf5a8"/><circle cx="96" cy="3" r="3.5" fill="#ff9f1c"/>
<image href="${LOGO}" x="35" y="14" width="50" height="57" preserveAspectRatio="xMidYMid slice" clip-path="url(#v-visor)"/><circle cx="60" cy="42" r="25" fill="none" stroke="#9b6cff" stroke-width="3"/><path d="M44 32 q5 -11 17 -12" fill="none" stroke="#fff" stroke-opacity="0.6" stroke-width="4" stroke-linecap="round"/></svg>`;
const HAND = `<svg class="hand" viewBox="0 0 34 50"><path d="M2 2 L2 40 L12 31 L19 48 L26 45 L19 28 L32 28 Z" fill="#fff" stroke="#070a12" stroke-width="3" stroke-linejoin="round"/></svg>`;

/* ============================================================
   ESCENAS
   ============================================================ */
function buildIntro() {
  const s = scene(
    'intro',
    `<div class="power-line"></div>
     <div class="boot"><p class="px boot-1">AWS USER GROUP</p><p class="px boot-2">VALLE DEL CAUCA</p><p class="px insert" style="opacity:0">INSERT COIN</p></div>
     <div class="coin hex">UG</div>
     <div class="ring hex"></div><div class="ring hex"></div>
     <img class="intro-logo" src="${LOGO}" alt="" style="opacity:0">`,
  );
  show(s, 0, AT.title + 0.02);
  tl.set(['.bg', '.hud'], { opacity: 0 }, 0);
  tl.fromTo($('.power-line', s), { scaleX: 0 }, { scaleX: 1, duration: 0.25, ease: 'power2.in' }, 0.05);
  tl.to($('.power-line', s), { scaleY: 300, opacity: 0, duration: 0.35, ease: 'power2.out' }, 0.32);
  flash(0.32, 0.5, 0.5);
  tl.to('.bg', { opacity: 1, duration: 0.6 }, 0.45);
  type($('.boot-1', s), 0.6);
  type($('.boot-2', s), 1.05);
  tl.set($('.insert', s), { opacity: 1 }, 1.7);
  blink($('.insert', s), 1.7, 2, 0.12);
  // la moneda cae en el beat 6 (sonido de moneda)
  tl.fromTo($('.coin', s), { y: 0, rotationY: 0 }, { y: 760, rotationY: 900, duration: 0.55, ease: 'power2.in' }, t('intro', 6) - 0.55);
  tl.to($('.coin', s), { scale: 0, duration: 0.1 }, t('intro', 6));
  burst(960, 640, t('intro', 6), 30, 420);
  flash(t('intro', 6), 0.35);
  shake(t('intro', 6));
  call(() => ($('[data-hud-credit]').textContent = '01'), t('intro', 6));
  tl.to($('.boot', s), { y: -80, opacity: 0, duration: 0.4, ease: 'power2.in' }, t('intro', 6) + 0.2);
  tl.fromTo($('.intro-logo', s), { opacity: 0, scale: 0, rotation: -160 }, { opacity: 1, scale: 1, rotation: 0, duration: 0.9, ease: 'back.out(1.5)' }, t('intro', 7.5));
  $$('.ring', s).forEach((r, i) => {
    tl.fromTo(r, { scale: 0.6, opacity: 0.9 }, { scale: 1.55, opacity: 0, duration: BEAT * 2, repeat: 2, ease: 'power2.out', immediateRender: false }, t('intro', 8 + i));
  });
  tl.to('.hud', { opacity: 1, duration: 0.5 }, t('intro', 9));
  tl.to($('.intro-logo', s), { scale: 0.2, opacity: 0, rotation: 120, duration: 0.45, ease: 'power3.in' }, t('intro', 15) - 0.1);
}

function buildTitle() {
  const s = scene(
    'title',
    `<div class="title-wrap">
       <p class="px kicker">VALLE DEL CAUCA · COLOMBIA</p>
       <h1 class="headline"><span class="w">Construimos</span> <span class="w">la <em>nube</em></span> <span class="w">desde</span> <span class="w">el <em>Valle.</em></span></h1>
       <p class="sub">La comunidad de entusiastas de AWS del Valle del Cauca.</p>
       <ul class="chips"><li>Gratis</li><li>Abierta</li><li>En español</li><li>Hecha en el Valle del Cauca</li></ul>
     </div>`,
  );
  show(s, AT.title, AT.passport + 0.02);
  flash(AT.title, 0.8, 0.5);
  valle(s, { x: 1100, y: 160, w: 720, h: 820 }, AT.title + 0.1, AT.passport);
  type($('.kicker', s), AT.title, 0.025);
  $$('.w', s).forEach((w, i) => {
    tl.fromTo(w, { opacity: 0, scale: 1.8, filter: 'blur(14px)' }, { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 0.28, ease: 'power4.out' }, t('title', i));
    shake(t('title', i), 10);
  });
  tl.from($('.sub', s), { opacity: 0, y: 30, duration: 0.5 }, t('title', 5));
  tl.from($$('.chips li', s), { opacity: 0, y: 30, scale: 0.8, duration: 0.35, stagger: BEAT / 2, ease: 'back.out(2)' }, t('title', 7));
  hudStage('VALLE DEL CAUCA · COLOMBIA', AT.title);
  wipe(AT.passport);
}

function buildPassport() {
  const badges = [
    ['✦', '#7cf5a8'], ['▶', '#ff9f1c'], ['?', '#7cf5a8'], ['3', '#ff9f1c'], ['◆', '#38e1ff'], ['★', '#b79cff'], ['◷', '#7cf5a8'], ['♪', '#ff6b81'],
  ];
  const toasts = [
    ['+10 XP', 'Exploraste una sección nueva'],
    ['+25 XP', 'Viste una charla'],
    ['+30 XP', 'Acertaste el reto del día'],
    ['+40 XP', 'Completaste un hito del roadmap'],
  ];
  const s = scene(
    'passport',
    `<div class="p-left">
       <p class="px player">PLAYER 1</p>
       <h2 class="h2">Tu <em>Pasaporte</em> Cloud</h2>
       <p class="lead">Todo lo que haces en la web suma XP: ver charlas, jugar el reto, avanzar en el roadmap.</p>
       <p class="note mono">Sin cuentas · tu progreso vive en tu navegador</p>
     </div>
     <div class="passport-card panel">
       <div class="pc-head mono"><span>AWS UG · VALLE DEL CAUCA</span><span>PASAPORTE CLOUD</span></div>
       <div class="pc-main"><div class="pc-hex hex"><span class="pc-lv">1</span></div>
         <div><p class="pc-name">builder-del-valle</p><p class="pc-level">Semilla de caña</p></div></div>
       <div class="pc-xp"><span class="mono"><b class="pc-xpn">0</b> XP</span><span class="mono pc-next">100 para Explorador</span></div>
       <div class="pc-bar"><i></i></div>
       <ul class="pc-badges">${badges.map(([g]) => `<li class="badge hex">${g}</li>`).join('')}</ul>
     </div>
     <div class="toasts">${toasts.map(([a, b]) => `<div class="toast" style="opacity:0"><b>${a}</b><span>${b}</span></div>`).join('')}</div>`,
  );
  show(s, AT.passport, AT.tour + 0.02);
  hudStage('PLAYER 1', AT.passport);
  tl.from($$('.p-left > *', s), { opacity: 0, x: -60, duration: 0.5, stagger: 0.08 }, AT.passport + 0.1);
  blink($('.player', s), AT.passport + 0.6, 3, 0.18);
  tl.from($('.passport-card', s), { opacity: 0, y: 80, rotation: -3, duration: 0.6 }, AT.passport + 0.2);
  const xpN = $('.pc-xpn', s);
  const bar = $('.pc-bar i', s);
  const steps = [10, 35, 65, 105];
  $$('.toast', s).forEach((tt, i) => {
    const at = t('passport', 2 + i * 2);
    tl.fromTo(tt, { opacity: 0, x: 120 }, { opacity: 1, x: 0, duration: 0.25, ease: 'back.out(1.6)' }, at);
    if (i < 3) tl.to(tt, { opacity: 0, y: -30, duration: 0.2 }, at + BEAT * 2 - 0.05);
    else tl.to(tt, { opacity: 0, y: -30, duration: 0.25 }, t('passport', 14));
    counter(xpN, i ? steps[i - 1] : 0, steps[i], at, 0.35, String);
    tl.to(bar, { scaleX: Math.min(1, steps[i] / 100), duration: 0.35 }, at);
    gainXP(steps[i] - (i ? steps[i - 1] : 0), at);
  });
  // subida de nivel
  const lvAt = t('passport', 8);
  const hex = $('.pc-hex', s);
  tl.to(hex, { rotationY: 360, scale: 1.18, duration: 0.45, ease: 'power2.inOut' }, lvAt);
  tl.to(hex, { scale: 1, duration: 0.3, ease: 'back.out(3)' }, lvAt + 0.45);
  call(() => {
    $('.pc-lv', s).textContent = '2';
    $('.pc-level', s).textContent = 'Explorador';
    $('.pc-next', s).textContent = '145 para Constructor';
  }, lvAt + 0.2);
  tl.to(bar, { scaleX: 5 / 150, duration: 0.4 }, lvAt + 0.35);
  burst(1060 + 85, 200 + 44 + 60 + 95, lvAt + 0.15, 34, 380);
  flash(lvAt, 0.3);
  $$('.badge', s).forEach((b, i) => {
    const at = t('passport', 10 + i * 0.5);
    call(() => {
      b.style.background = badges[i][1];
      b.style.color = '#070a12';
    }, at);
    tl.fromTo(b, { scale: 1.45 }, { scale: 1, duration: 0.3, ease: 'back.out(3)', immediateRender: false }, at);
  });
  wipe(AT.tour);
}

function buildTour() {
  const s = scene(
    'tour',
    `<div class="menu"><p class="px menu-title">SELECT STAGE</p>
       <ol class="menu-list">${TOUR.map((p) => `<li>${p.label}</li>`).join('')}</ol>
       <span class="menu-cursor">▶</span></div>
     <div class="browser"><div class="b-bar"><i></i><i></i><i></i><span class="b-url mono">ugvalledelcauca.com<b>/</b></span></div>
       <div class="b-view">${TOUR.map((p) => `<img class="shot" src="./out/shots/${p.id}.jpg" alt="">`).join('')}</div></div>
     <p class="tour-caption">${TOUR.map((p) => `<span>${p.text}</span>`).join('')}</p>`,
  );
  show(s, AT.tour, AT.retos + 0.02);
  hudStage('MAPA DEL SITIO', AT.tour);
  type($('.menu-title', s), AT.tour, 0.03);
  tl.from($$('.menu-list li', s), { opacity: 0, x: -40, duration: 0.3, stagger: 0.05 }, AT.tour + 0.1);
  tl.from($('.browser', s), { opacity: 0, x: 260, duration: 0.6 }, AT.tour + 0.05);
  const items = $$('.menu-list li', s);
  const cursor = $('.menu-cursor', s);
  const shots = $$('.shot', s);
  const caps = $$('.tour-caption span', s);
  TOUR.forEach((p, i) => {
    const at = t('tour', i * 4);
    const y = items[i].offsetTop + 8;
    tl.to(cursor, { y, x: 0, duration: i ? 0.18 : 0.01, ease: 'power2.out' }, at);
    call(() => {
      items.forEach((li, k) => li.classList.toggle('on', k === i));
      $('.b-url b', s).textContent = p.path;
    }, at);
    tl.fromTo(items[i], { x: 0 }, { x: 22, duration: 0.15, yoyo: true, repeat: 1, immediateRender: false }, at);
    tl.fromTo(shots[i], { opacity: 0, y: 0 }, { opacity: 1, y: 0, duration: 0.14, ease: 'none', immediateRender: false }, at);
    tl.to(shots[i], { y: -170, duration: 1.45, ease: 'sine.inOut' }, at + 0.1);
    if (i) tl.to(shots[i - 1], { opacity: 0, duration: 0.1 }, at + 0.12);
    tl.fromTo($('.b-view', s), { x: -10 }, { x: 0, duration: 0.2, ease: 'elastic.out(1,0.4)', immediateRender: false }, at);
    tl.fromTo(caps[i], { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.25, immediateRender: false }, at + 0.05);
    if (i < TOUR.length - 1) tl.to(caps[i], { opacity: 0, y: -16, duration: 0.15 }, at + BEAT * 4 - 0.15);
    gainXP(10, at);
  });
}

function buildRetos() {
  const ARC = [
    ['Funciones sin servidor', 'AWS Lambda'], ['Almacenamiento de objetos', 'Amazon S3'], ['Base NoSQL serverless', 'DynamoDB'], ['CDN global', 'CloudFront'],
    ['Modelos fundacionales', 'Amazon Bedrock'], ['Contenedores sin servidores', 'AWS Fargate'], ['Infraestructura como código', 'CloudFormation'],
    ['DNS administrado', 'Route 53'], ['Colas de mensajes', 'Amazon SQS'], ['Métricas y alarmas', 'CloudWatch'], ['Identidades y permisos', 'AWS IAM'],
    ['Bus de eventos', 'EventBridge'], ['Data warehouse', 'Redshift'], ['Detección de amenazas', 'GuardDuty'],
  ];
  const s = scene(
    'retos',
    `<div class="daily panel">
       <div class="d-head"><div><h3>Reto del día</h3><p>La misma pregunta para toda la comunidad.</p></div>
         <div class="streak">🔥 <b class="streak-n">3</b> días</div></div>
       <p class="d-meta mono">SQS · nivel 200</p>
       <p class="d-q">Tu sistema de pedidos exige orden estricto y procesar cada mensaje una sola vez. ¿Qué cola eliges?</p>
       <div class="d-opts"><div class="opt"><span>A</span>Un tema de SNS estándar</div><div class="opt opt-b"><span>B</span>Una cola SQS FIFO</div>
         <div class="opt"><span>C</span>Un stream de Kinesis</div><div class="opt"><span>D</span>Una cola SQS estándar</div></div>
       <p class="d-expl" style="opacity:0">Las colas FIFO garantizan el orden y el procesamiento exactamente una vez.</p>
     </div>
     <div class="side d-side"><p class="px">UNA PREGUNTA<br>AL DÍA</p><p>Acierta, suma XP y no rompas tu racha.</p></div>
     <div class="arcade panel" style="opacity:0">
       <div class="a-hud"><div><span class="px">SCORE</span><b class="a-score">0</b></div><b class="a-combo px">x1</b><div style="text-align:right"><span class="px">TIME</span><b class="a-time">60</b></div></div>
       <div class="a-bar"><i></i></div>
       <div class="a-qs">${ARC.map(([q, a]) => `<div class="a-item"><p>${q}</p><h3>${a} <i>✓</i></h3></div>`).join('')}</div>
       <p class="px a-record">¡NUEVO RÉCORD!</p>
     </div>
     <div class="side a-side" style="opacity:0"><p class="px">MODO ARCADE</p><p>60 segundos, combos hasta x5. ¿Quién tiene el récord del Valle?</p></div>`,
  );
  // el emoji se reemplaza por un glifo dibujado para no depender de fuentes de emoji
  $('.streak', s).firstChild.textContent = '▲ ';
  show(s, AT.retos, AT.roadmap + 0.02);
  stageCard(s, 1, 'Retos', AT.retos);
  const daily = $('.daily', s);
  tl.from(daily, { opacity: 0, y: 60, duration: 0.5 }, t('retos', 2.2));
  tl.from($('.d-side', s), { opacity: 0, x: 60, duration: 0.5 }, t('retos', 2.6));
  const hand = el(HAND);
  s.append(hand);
  const optA = $$('.opt', s)[0];
  const optB = $('.opt-b', s);
  const center = (node) => {
    let x = node.offsetWidth / 2;
    let y = node.offsetHeight / 2 + 10;
    for (let n = node; n && n !== s; n = n.offsetParent) {
      x += n.offsetLeft;
      y += n.offsetTop;
    }
    return { x, y };
  };
  const a = center(optA);
  const b = center(optB);
  tl.fromTo(hand, { x: 1500, y: 1000, opacity: 0 }, { x: a.x, y: a.y, opacity: 1, duration: 0.45, ease: 'power2.out', immediateRender: false }, t('retos', 4.6));
  tl.to(hand, { x: b.x, y: b.y, duration: 0.3, ease: 'power2.inOut' }, t('retos', 6) - 0.15);
  tl.to(hand, { scale: 0.8, duration: 0.08, yoyo: true, repeat: 1 }, t('retos', 7));
  tl.to(optB, { scale: 0.97, duration: 0.08, yoyo: true, repeat: 1 }, t('retos', 7));
  call(() => optB.classList.add('ok'), t('retos', 7.5));
  flash(t('retos', 7.5), 0.18, 0.3);
  tl.fromTo($('.streak', s), { scale: 1 }, { scale: 1.3, duration: 0.15, yoyo: true, repeat: 1, immediateRender: false }, t('retos', 7.5));
  call(() => ($('.streak-n', s).textContent = '4'), t('retos', 7.6));
  pop(s, '+30 XP', b.x + 200, b.y - 80, t('retos', 8));
  gainXP(30, t('retos', 8));
  tl.to($('.d-expl', s), { opacity: 1, duration: 0.4 }, t('retos', 8.5));
  tl.to(hand, { opacity: 0, duration: 0.2 }, t('retos', 10));
  // arcade
  tl.to([daily, $('.d-side', s)], { opacity: 0, x: -160, duration: 0.3, ease: 'power2.in' }, t('retos', 12.5));
  const arc = $('.arcade', s);
  tl.fromTo(arc, { opacity: 0, x: 200 }, { opacity: 1, x: 0, duration: 0.4, immediateRender: false }, t('retos', 13));
  tl.fromTo($('.a-side', s), { opacity: 0, x: 60 }, { opacity: 1, x: 0, duration: 0.4, immediateRender: false }, t('retos', 13.3));
  tl.fromTo($('.a-bar i', s), { scaleX: 1 }, { scaleX: 0.58, duration: ARCADE_HITS.at(-1) - ARCADE_HITS[0] + BEAT, ease: 'none', immediateRender: false }, ARCADE_HITS[0]);
  counter($('.a-time', s), 60, 41, ARCADE_HITS[0], ARCADE_HITS.at(-1) - ARCADE_HITS[0] + BEAT, String);
  const items = $$('.a-item', s);
  let score = 0;
  ARCADE_HITS.forEach((at, k) => {
    const combo = Math.min(5, Math.floor(k / 2) + 1);
    const gain = 100 * combo;
    tl.fromTo(items[k], { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.12, immediateRender: false }, at - 0.06);
    if (k < items.length - 1) tl.to(items[k], { opacity: 0, y: -24, duration: 0.08 }, at + BEAT - 0.1);
    counter($('.a-score', s), score, score + gain, at, 0.2, (v) => v.toLocaleString('es-CO'));
    score += gain;
    call(() => ($('.a-combo', s).textContent = `x${combo}`), at);
    if (k % 2 === 0 && k > 0) tl.fromTo($('.a-combo', s), { scale: 1.5 }, { scale: 1, duration: 0.25, ease: 'back.out(3)', immediateRender: false }, at);
    pop(arc, `+${gain}`, 820, 330, at, combo >= 4 ? 'var(--accent)' : 'var(--lilac)');
  });
  const rec = $('.a-record', s);
  tl.to(rec, { opacity: 1, duration: 0.05 }, t('retos', 28));
  blink(rec, t('retos', 28) + 0.1, 4, 0.14);
  burst(670, 820, t('retos', 28), 34, 460);
  gainXP(80, t('retos', 28));
  wipe(AT.roadmap);
}

function buildRoadmap() {
  const SP = 170;
  const s = scene(
    'roadmap',
    `<div class="rm-tracks">${TRACKS.map(
      (tr) => `<div class="rm-row" style="--c:${tr.color}">
        <span class="rm-name">${tr.title}<small>${tr.nodes} hitos</small></span>
        <div><svg class="rm-svg" width="${(tr.nodes - 1) * SP + 60}" height="60" viewBox="-30 -30 ${(tr.nodes - 1) * SP + 60} 60">
          <line class="rm-base" x1="0" y1="0" x2="${(tr.nodes - 1) * SP}" y2="0"/>
          <line class="rm-fill" x1="0" y1="0" x2="${(tr.nodes - 1) * SP}" y2="0" stroke-dasharray="${(tr.nodes - 1) * SP}" stroke-dashoffset="${(tr.nodes - 1) * SP}"/>
          ${Array.from({ length: tr.nodes }, (_, i) => `<g transform="translate(${i * SP} 0)"><polygon class="rm-node" points="0,-26 22.5,-13 22.5,13 0,26 -22.5,13 -22.5,-13"/><path class="rm-check" d="M-9 0 l6 7 l12 -13"/></g>`).join('')}
        </svg>
        <div class="rm-certs">${tr.certs.map((c) => `<span class="cert">${c}</span>`).join('')}</div></div>
      </div>`,
    ).join('')}</div>
     <div class="rm-side">
       <div class="rm-ring"><svg viewBox="0 0 300 300"><circle cx="150" cy="150" r="128" fill="none" stroke="#131a2c" stroke-width="22"/>
         <circle class="rm-prog" cx="150" cy="150" r="128" fill="none" stroke="#7cf5a8" stroke-width="22" stroke-linecap="round" stroke-dasharray="804.2" stroke-dashoffset="804.2"/></svg><b class="rm-pct">0%</b></div>
       <ol class="rm-steps"><li><span>1</span>Elige tu ruta</li><li><span>2</span>Marca cada hito al completarlo</li><li><span>3</span>Sigue cursos y charlas sugeridas</li><li><span>4</span>Llega a tu certificación</li></ol>
     </div>
     <p class="px rm-done">¡22 HITOS · RUTA COMPLETA!</p>`,
  );
  show(s, AT.roadmap, AT.eventos + 0.02);
  stageCard(s, 2, 'Roadmap', AT.roadmap);
  tl.from($$('.rm-row', s), { opacity: 0, x: -80, duration: 0.45, stagger: 0.08 }, t('roadmap', 2.1));
  tl.from($('.rm-side', s), { opacity: 0, x: 80, duration: 0.5 }, t('roadmap', 2.3));
  const steps = $$('.rm-steps li', s);
  [2.5, 4, 12, 20].forEach((b, i) => call(() => steps.forEach((li, k) => li.classList.toggle('on', k <= i)), t('roadmap', b)));
  const rows = $$('.rm-row', s);
  const pct = $('.rm-pct', s);
  let k = 0;
  let pctNow = 0;
  TRACKS.forEach((tr, r) => {
    const nodes = $$('.rm-node', rows[r]);
    const checks = $$('.rm-check', rows[r]);
    const fill = $('.rm-fill', rows[r]);
    nodes.forEach((n, i) => {
      const at = ROADMAP_NODE_TIMES[k++];
      tl.to(n, { attr: { fill: tr.color }, duration: 0.1 }, at);
      tl.fromTo(n, { scale: 1.5 }, { scale: 1, duration: 0.3, ease: 'back.out(3)', immediateRender: false }, at);
      tl.to(checks[i], { opacity: 1, duration: 0.1 }, at + 0.05);
      tl.to(fill, { attr: { 'stroke-dashoffset': (tr.nodes - 1 - i) * SP }, duration: 0.25 }, at);
      const p = Math.round((k / 22) * 100);
      counter(pct, pctNow, p, at, 0.25, (v) => `${v}%`);
      tl.to($('.rm-prog', s), { attr: { 'stroke-dashoffset': 804.2 * (1 - k / 22) }, duration: 0.25 }, at);
      pctNow = p;
      gainXP(40, at);
      if (i === 0 && r % 2 === 0) {
        const box = rows[r].offsetTop;
        pop(s, '+40 XP', 110 + 350 + i * SP, 240 + box - 40, at, tr.color);
      }
    });
    const done = ROADMAP_NODE_TIMES[k - 1] + 0.12;
    $$('.cert', rows[r]).forEach((c, j) => {
      call(() => c.classList.add('on'), done + j * 0.06);
      tl.fromTo(c, { scale: 1.4 }, { scale: 1, duration: 0.3, ease: 'back.out(3)', immediateRender: false }, done + j * 0.06);
    });
  });
  const doneEl = $('.rm-done', s);
  tl.fromTo(doneEl, { opacity: 0, scale: 1.6 }, { opacity: 1, scale: 1, duration: 0.3, ease: 'back.out(2)', immediateRender: false }, t('roadmap', 27));
  burst(960, 940, t('roadmap', 30), 40, 520);
  flash(t('roadmap', 30), 0.25);
  wipe(AT.eventos);
}

function buildEventos() {
  const s = scene(
    'eventos',
    `<div class="ev-card panel">
       <p class="px ev-kicker">PRÓXIMO ENCUENTRO</p>
       <h3>Meetup AWS del Valle del Cauca</h3>
       <p class="ev-meta">Presencial o virtual · gratis · con charlas de la comunidad</p>
       <div class="ev-count"><div><b class="cd-d">03</b><span>días</span></div><div><b class="cd-h">14</b><span>horas</span></div><div><b class="cd-m">22</b><span>min</span></div><div><b class="cd-s">09</b><span>seg</span></div></div>
       <div class="ev-btns"><span class="btn primary">Únete en Meetup</span><span class="btn ev-cal">Añadir al calendario</span></div>
     </div>
     <div class="ev-side">
       <p class="px">14 ENCUENTROS</p>
       <div class="ev-line">${Array.from({ length: 14 }, (_, i) => `<span class="ev-dot hex" style="left:${20 + i * 52}px"></span>`).join('')}
         <span class="ev-year" style="left:0">2025</span><span class="ev-year" style="left:560px">2026</span></div>
       <p class="ev-big"><b class="ev-n">0</b>charlas grabadas en YouTube</p>
       <p class="ev-cap">Te avisa Meetup y lo agendas con un clic. Si no pudiste ir, la charla queda grabada.</p>
     </div>`,
  );
  show(s, AT.eventos, AT.comunidad + 0.02);
  stageCard(s, 3, 'Eventos', AT.eventos);
  tl.from($('.ev-card', s), { opacity: 0, y: 60, duration: 0.5 }, t('eventos', 2.1));
  tl.from($('.ev-side', s), { opacity: 0, x: 60, duration: 0.5 }, t('eventos', 2.4));
  tl.from($$('.ev-dot', s), { scale: 0, duration: 0.3, stagger: 0.05, ease: 'back.out(3)' }, t('eventos', 3));
  counter($('.ev-n', s), 0, 17, t('eventos', 4), 0.9, String);
  for (let i = 1; i <= 5; i++) {
    const at = AT.eventos + 0.8 + i;
    call(() => ($('.cd-s', s).textContent = String(9 - i).padStart(2, '0')), at);
    tl.fromTo($('.cd-s', s), { y: -8 }, { y: 0, duration: 0.2, immediateRender: false }, at);
  }
  const hand = el(HAND);
  s.append(hand);
  const cal = $('.ev-cal', s);
  let x = cal.offsetWidth / 2;
  let y = cal.offsetHeight / 2 + 8;
  for (let n = cal; n && n !== s; n = n.offsetParent) {
    x += n.offsetLeft;
    y += n.offsetTop;
  }
  tl.fromTo(hand, { x: 1300, y: 1050, opacity: 0 }, { x, y, opacity: 1, duration: 0.5, ease: 'power2.out', immediateRender: false }, t('eventos', 6.4));
  tl.to(hand, { scale: 0.8, duration: 0.08, yoyo: true, repeat: 1 }, t('eventos', 8));
  tl.to(cal, { scale: 0.95, duration: 0.08, yoyo: true, repeat: 1 }, t('eventos', 8));
  call(() => {
    cal.textContent = '✓ Agendado';
    cal.classList.add('done');
  }, t('eventos', 8.2));
  pop(s, '+15 XP', x + 95, y + 16, t('eventos', 9));
  gainXP(15, t('eventos', 9));
  tl.to(hand, { opacity: 0, duration: 0.2 }, t('eventos', 12));
  wipe(AT.comunidad);
}

function buildComunidad() {
  const s = scene(
    'comunidad',
    `<div class="c-copy"><h2 class="h2">La comunidad la construimos <em>entre todos</em></h2>
       <p class="lead">Aprendemos, compartimos y nos ayudamos. Con respeto: tenemos código de conducta.</p></div>
     <ul class="c-pillars">${[
       ['Aprendizaje continuo', 'Talleres, charlas y hands-on labs.'],
       ['Networking', 'Conecta con la industria y crece.'],
       ['Innovación regional', 'Cloud para el suroccidente colombiano.'],
       ['Certificaciones', 'Grupos de estudio y recursos.'],
     ]
       .map(([h, p]) => `<li class="panel"><h3>${h}</h3><p>${p}</p></li>`)
       .join('')}</ul>
     <div class="secrets" style="opacity:0"><p class="px">+ SECRETOS ESCONDIDOS</p>
       <h2>La web también se juega. ¿Los encuentras todos?</h2>
       <div class="keys"><div class="key panel"><kbd>⌘K</kbd><span>Búsqueda</span></div><div class="key panel"><kbd>\`</kbd><span>Terminal</span></div>
         <div class="key panel"><kbd>↑↑↓↓←→←→BA</kbd><span>Modo salsa</span></div><div class="key panel"><kbd>5× LOGO</kbd><span>Astronauta</span></div></div></div>`,
  );
  show(s, AT.comunidad, AT.outro + 0.02);
  stageCard(s, 4, 'Comunidad', AT.comunidad);
  const net = el('<div class="c-net"></div>');
  s.prepend(net);
  const P = valle(net, { x: 800, y: 150, w: 620, h: 600 }, t('comunidad', 2), AT.comunidad + 8.4);
  tl.from($('.c-copy', s), { opacity: 0, x: -60, duration: 0.5 }, t('comunidad', 2.4));
  const B = [
    ['Cali', 'Ven al próximo encuentro', '#ff9f1c'], ['Palmira', 'Propón una charla', '#7cf5a8'], ['Buga', 'Pregunta en Discussions', '#38e1ff'],
    ['Yumbo', 'Comparte lo que aprendes', '#b79cff'], ['Jamundí', 'Mentorea a alguien', '#ff6b81'], ['Tuluá', 'Suban de nivel juntos', '#7cf5a8'],
  ];
  // burbujas en columna a la derecha del mapa, cada una unida a su ciudad
  const links = el('<svg class="valle" viewBox="0 0 1920 1080"></svg>');
  net.append(links);
  const bubbles = B.map(([city, text, c], i) => {
    const p = P.find((q) => q.name === city);
    const bx = 1440;
    const by = 196 + i * 84;
    const ln = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    Object.entries({ x1: p.x, y1: p.y, x2: bx, y2: by + 30, stroke: c, 'stroke-width': 2, 'stroke-dasharray': '6 6', opacity: 0 }).forEach(([k, v]) => ln.setAttribute(k, v));
    links.append(ln);
    const b = el(`<div class="bubble" style="--b:${c};left:${bx}px;top:${by}px;opacity:0">${text}</div>`);
    s.append(b);
    const at = t('comunidad', 3 + i * 2);
    tl.to(ln, { attr: { opacity: 0.8 }, duration: 0.2 }, at - 0.05);
    tl.fromTo(b, { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: 0.3, ease: 'back.out(2.4)', immediateRender: false }, at);
    burst(p.x, p.y, at, 10, 120);
    return b;
  });
  tl.from($$('.c-pillars li', s), { opacity: 0, y: 80, duration: 0.45, stagger: 0.1 }, t('comunidad', 14));
  tl.to(bubbles, { opacity: 0.25, duration: 0.4 }, t('comunidad', 14));
  // secretos + astronauta
  const out = [net, $('.c-copy', s), $('.c-pillars', s), ...bubbles];
  tl.to(out, { opacity: 0, duration: 0.3, ease: 'power2.in' }, t('comunidad', 22));
  tl.to($('.secrets', s), { opacity: 1, duration: 0.4 }, t('comunidad', 22.6));
  tl.from($$('.key', s), { opacity: 0, y: 60, scale: 0.8, duration: 0.35, stagger: 0.1, ease: 'back.out(2)' }, t('comunidad', 23.5));
  const astro = el(ASTRO);
  s.append(astro);
  tl.fromTo(astro, { x: -320, y: 790, rotation: -30, opacity: 1 }, { x: 2000, y: 720, rotation: 330, duration: AT.outro - t('comunidad', 22.8), ease: 'none', immediateRender: false }, t('comunidad', 22.8));
  tl.set(astro, { opacity: 0 }, 0);
  tl.set(astro, { opacity: 1 }, t('comunidad', 22.8));
}

function buildOutro() {
  const s = scene(
    'outro',
    `<div class="levelup"><p class="px">LEVEL UP!</p><p>Nivel 5 · Mentor · <span class="lu-xp">0</span> XP</p></div>
     <div class="final" style="opacity:0"><img src="${LOGO}" alt=""><h2>¿Listo, <em>Player 1</em>?</h2>
       <p class="url">ugvalledelcauca.com</p><p class="px press">PRESS START</p>
       <p class="sub2">Únete en Meetup · Charlas en YouTube · @awsugvalle</p></div>
     <p class="disclaimer" style="opacity:0">Comunidad independiente de entusiastas. No es un sitio oficial de AWS.</p>`,
  );
  show(s, AT.outro);
  hudStage('GAME ON', AT.outro);
  flash(AT.outro, 0.9, 0.6);
  shake(AT.outro, 20);
  tl.fromTo($('.levelup .px', s), { scale: 3, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.4, ease: 'back.out(1.8)' }, AT.outro);
  tl.from($('.levelup p:last-child', s), { opacity: 0, y: 30, duration: 0.4 }, AT.outro + 0.35);
  counter($('.lu-xp', s), 0, xpNow, AT.outro + 0.35, 0.8);
  [0, 1, 2].forEach((i) => burst([560, 1360, 960][i], [420, 420, 700][i], t('outro', i), 30, 480));
  tl.to($('.levelup', s), { opacity: 0, scale: 0.9, duration: 0.3, ease: 'power2.in' }, t('outro', 3.6));
  const fin = $('.final', s);
  tl.to(fin, { opacity: 1, duration: 0.01 }, t('outro', 4));
  tl.from($('.final h2', s), { opacity: 0, scale: 1.4, duration: 0.35, ease: 'power4.out' }, t('outro', 4));
  tl.from($('.final img', s), { opacity: 0, scale: 0, rotation: -120, duration: 0.6, ease: 'back.out(1.6)' }, t('outro', 6));
  tl.from($('.final .url', s), { opacity: 0, y: 30, duration: 0.4 }, t('outro', 6.5));
  tl.from($('.final .sub2', s), { opacity: 0, duration: 0.5 }, t('outro', 9));
  tl.set($('.press', s), { opacity: 0 }, 0);
  tl.set($('.press', s), { opacity: 1 }, t('outro', 8));
  blink($('.press', s), t('outro', 8.2), 8, 0.22);
  tl.to($('.disclaimer', s), { opacity: 1, duration: 0.6 }, t('outro', 11));
  tl.to('.hud', { opacity: 0, duration: 0.5 }, DURATION - 2.2);
  tl.to('.blackout', { opacity: 1, duration: 1.1, ease: 'power1.in' }, DURATION - 1.3);
}

/* ---------- pulso de la grilla en cada beat ---------- */
function beatPulse() {
  for (let at = AT.title; at < AT.outro + 4 * 1.5; at += BEAT) {
    tl.fromTo('.grid', { opacity: 1 }, { opacity: 0.5, duration: BEAT * 0.95, ease: 'power2.out', immediateRender: false }, at);
  }
  for (let at = AT.title; at < DURATION - 2; at += BEAT * 4) {
    tl.fromTo('.g1', { scale: 1.08 }, { scale: 1, duration: BEAT * 4, ease: 'sine.out', immediateRender: false }, at);
  }
}

/* ============================================================ */
async function init() {
  // cargar las fuentes antes de medir posiciones (cursor del menú, mano que hace clic)
  await Promise.all(
    ['800 100px "Unbounded Variable"', '600 40px "Unbounded Variable"', '400 20px "Press Start 2P"', '400 20px "Geist Variable"', '600 20px "Geist Variable"', '400 20px "JetBrains Mono Variable"'].map((f) => document.fonts.load(f)),
  );
  await document.fonts.ready;
  await Promise.all(
    [...document.images, ...[...new Set(TOUR.map((p) => `./out/shots/${p.id}.jpg`))].map((src) => Object.assign(new Image(), { src }))].map(
      (img) => (img.complete ? null : new Promise((r) => (img.onload = img.onerror = r))),
    ),
  );
  buildIntro();
  buildTitle();
  buildPassport();
  buildTour();
  buildRetos();
  buildRoadmap();
  buildEventos();
  buildComunidad();
  buildOutro();
  beatPulse();
  tl.seek(0, false);
  await Promise.all([...document.images].map((img) => (img.complete ? null : new Promise((r) => (img.onload = img.onerror = r)))));

  window.__duration = DURATION;
  window.__seek = (time) => {
    tl.seek(time, false);
  };
  window.__ready = true;

  if (!new URLSearchParams(location.search).has('render')) {
    const stage = $('#stage');
    const fit = () => {
      const k = Math.min(innerWidth / 1920, innerHeight / 1080);
      stage.style.transform = `translate(${(innerWidth - 1920 * k) / 2}px, ${(innerHeight - 1080 * k) / 2}px) scale(${k})`;
    };
    fit();
    addEventListener('resize', fit);
    const audio = $('#music');
    const btn = $('#start');
    btn.hidden = false;
    btn.addEventListener('click', () => {
      btn.hidden = true;
      audio.currentTime = 0;
      audio.play();
      gsap.ticker.add(() => tl.seek(audio.currentTime, false));
    });
  }
}
init();
