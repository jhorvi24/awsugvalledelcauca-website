/* ============================================================
   Secreto del logo: tras 5 toques el logo se pone el traje y sale
   flotando como astronauta sobre la página. Se puede arrastrar y
   lanzar, tocarlo para que salude, y vuelve al nav con Esc, tras
   un rato o al tocar el logo vacío.
   ============================================================ */
import { award, burst, toast } from './passport-store';

const PHRASES = [
  'Houston, aquí el Valle del Cauca: todo en orden.',
  'Gravedad cero, latencia baja.',
  'Desde aquí arriba se ve todo el Valle.',
  'Multi-AZ: Cali, Palmira y Jamundí.',
  'Esto sí es serverless: ni piso tengo.',
  'Ping desde la órbita: 0 ms a la salsa.',
  'Recuerda: el free tier no cubre oxígeno.',
];

const LIFETIME_MS = 45_000;
const DRIFT = 46; // px/s de crucero
let active = false;

const astronautSVG = (logoSrc: string) => `
<svg viewBox="0 0 120 150" width="100%" height="100%" aria-hidden="true" focusable="false">
  <defs>
    <clipPath id="sm-visor"><circle cx="60" cy="42" r="24" /></clipPath>
  </defs>
  <g class="sm-jet">
    <path d="M34 112 q6 26 12 0 z" fill="#ff9f1c" />
    <path d="M74 112 q6 26 12 0 z" fill="#ff9f1c" />
    <path d="M37 112 q3 14 6 0 z" fill="#fff3c4" />
    <path d="M77 112 q3 14 6 0 z" fill="#fff3c4" />
  </g>
  <g stroke="#0d1220" stroke-width="3" stroke-linejoin="round">
    <rect x="22" y="58" width="76" height="56" rx="14" fill="#c9d1e3" />
    <rect x="40" y="102" width="16" height="30" rx="8" fill="#f4f6fb" />
    <rect x="64" y="102" width="16" height="30" rx="8" fill="#f4f6fb" />
    <rect x="36" y="124" width="22" height="14" rx="6" fill="#c9d1e3" />
    <rect x="62" y="124" width="22" height="14" rx="6" fill="#c9d1e3" />
    <g class="sm-wave">
      <rect x="12" y="44" width="16" height="40" rx="8" fill="#f4f6fb" transform="rotate(-38 20 80)" />
      <circle cx="7" cy="52" r="8" fill="#c9d1e3" />
    </g>
    <rect x="90" y="64" width="16" height="38" rx="8" fill="#f4f6fb" transform="rotate(-14 98 64)" />
    <circle cx="104" cy="100" r="8" fill="#c9d1e3" />
    <rect x="31" y="60" width="58" height="56" rx="20" fill="#f4f6fb" />
    <rect x="45" y="80" width="30" height="19" rx="4" fill="#0d1220" />
    <line x1="88" y1="16" x2="96" y2="3" />
    <circle cx="60" cy="40" r="34" fill="#f4f6fb" />
    <circle cx="60" cy="42" r="26" fill="#0d1220" />
  </g>
  <circle cx="53" cy="89" r="3" fill="#ff9f1c" />
  <circle cx="60" cy="89" r="3" fill="#38e1ff" />
  <circle cx="67" cy="89" r="3" fill="#7cf5a8" />
  <circle class="sm-beacon" cx="96" cy="3" r="3.5" fill="#ff9f1c" />
  <image href="${logoSrc}" x="35" y="14" width="50" height="57" preserveAspectRatio="xMidYMid slice" clip-path="url(#sm-visor)" />
  <circle cx="60" cy="42" r="25" fill="none" stroke="#9b6cff" stroke-width="3" />
  <path d="M44 32 q5 -11 17 -12" fill="none" stroke="#fff" stroke-opacity="0.6" stroke-width="4" stroke-linecap="round" />
</svg>`;

function starfield() {
  const layer = document.createElement('div');
  layer.className = 'space-stars';
  layer.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 46; i++) {
    const s = document.createElement('i');
    s.style.cssText = `left:${Math.random() * 100}%;top:${Math.random() * 100}%;--d:${(Math.random() * 3).toFixed(2)}s;--s:${(1 + Math.random() * 2).toFixed(1)}px`;
    layer.append(s);
  }
  document.body.append(layer);
  return layer;
}

export function launchSpaceman(logo: HTMLElement) {
  if (active) return;
  active = true;

  const img = logo.querySelector<HTMLImageElement>('img');
  const home = (img ?? logo).getBoundingClientRect();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const W = () => innerWidth;
  const H = () => innerHeight;
  const size = innerWidth < 640 ? 92 : 132;
  const h = size * 1.25;

  // El logo "se pone el traje"
  if (img) {
    img.style.transition = 'opacity 300ms, transform 300ms';
    img.style.opacity = '0';
    img.style.transform = 'scale(0.4) rotate(-20deg)';
  }

  const stars = starfield();
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'spaceman';
  el.style.width = `${size}px`;
  el.style.height = `${h}px`;
  el.setAttribute('aria-label', 'Astronauta del Valle: tócalo para que salude. Esc lo devuelve al logo.');
  el.innerHTML = astronautSVG(img?.currentSrc || img?.src || '/assets/images/logo.png');
  document.body.append(el);

  let x = home.left + home.width / 2 - size / 2;
  let y = home.top + home.height / 2 - h / 2;
  let vx = reduce ? 0 : 260;
  let vy = reduce ? 0 : 190;
  let angle = 0;
  let spin = reduce ? 0 : 40;
  let scale = 0.35;
  let raf = 0;
  let last = performance.now();
  let leaving = false;
  let dragging = false;
  let moved = 0;
  let px = 0;
  let py = 0;
  let pt = 0;

  if (reduce) {
    // Sin movimiento: aparece quieto debajo del logo
    x = Math.min(W() - size - 12, Math.max(12, home.left));
    y = home.bottom + 12;
    scale = 1;
  }

  const paint = () => {
    el.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${angle}deg) scale(${scale})`;
  };

  const tick = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!dragging && !leaving) {
      scale += (1 - scale) * Math.min(1, dt * 5);
      // Deriva: frena hasta velocidad de crucero y vaga un poco
      const speed = Math.hypot(vx, vy);
      if (speed > DRIFT) {
        const k = Math.pow(0.35, dt);
        vx *= k;
        vy *= k;
      } else {
        vx += (Math.random() - 0.5) * 30 * dt;
        vy += (Math.random() - 0.5) * 30 * dt;
      }
      spin += (Math.sign(spin || 1) * 14 - spin) * Math.min(1, dt * 0.8);
      x += vx * dt;
      y += vy * dt;
      angle += spin * dt;
      // Rebote suave contra los bordes de la ventana
      const minY = 70;
      if (x < 0) (x = 0), (vx = Math.abs(vx) * 0.8);
      if (x > W() - size) (x = W() - size), (vx = -Math.abs(vx) * 0.8);
      if (y < minY) (y = minY), (vy = Math.abs(vy) * 0.8);
      if (y > H() - h) (y = H() - h), (vy = -Math.abs(vy) * 0.8);
    }
    paint();
    if (!leaving) raf = requestAnimationFrame(tick);
  };

  const greet = () => {
    const phrase = PHRASES[Math.floor(Math.random() * PHRASES.length)]!;
    toast(`<b>Houston:</b><span>${phrase}</span>`, 'lilac', 2800);
    if (!reduce) {
      spin = (Math.random() > 0.5 ? 1 : -1) * 520;
      el.classList.remove('is-waving');
      void el.offsetWidth;
      el.classList.add('is-waving');
    }
  };

  /* Arrastrar y lanzar (con el click como alternativa) */
  el.addEventListener('pointerdown', (e) => {
    dragging = true;
    moved = 0;
    px = e.clientX;
    py = e.clientY;
    pt = performance.now();
    el.setPointerCapture(e.pointerId);
    el.classList.add('is-grabbed');
  });
  el.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const now = performance.now();
    const dx = e.clientX - px;
    const dy = e.clientY - py;
    const dtm = Math.max(1, now - pt) / 1000;
    x += dx;
    y += dy;
    vx = dx / dtm;
    vy = dy / dtm;
    moved += Math.abs(dx) + Math.abs(dy);
    px = e.clientX;
    py = e.clientY;
    pt = now;
  });
  const release = () => {
    if (!dragging) return;
    dragging = false;
    el.classList.remove('is-grabbed');
    const max = 1400;
    const sp = Math.hypot(vx, vy);
    if (sp > max) {
      vx = (vx / sp) * max;
      vy = (vy / sp) * max;
    }
    if (performance.now() - pt > 80) vx = vy = 0; // soltó sin lanzar
    if (reduce) vx = vy = 0;
  };
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
  el.addEventListener('click', () => {
    const wasDrag = moved > 6;
    moved = 0;
    if (!wasDrag) greet();
  });

  const goHome = () => {
    if (leaving) return;
    leaving = true;
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    removeEventListener('keydown', onKey);
    logo.removeEventListener('click', onLogo, true);
    const target = (img ?? logo).getBoundingClientRect();
    const tx = target.left + target.width / 2 - size / 2;
    const ty = target.top + target.height / 2 - h / 2;
    const finish = () => {
      el.remove();
      stars.classList.add('is-out');
      setTimeout(() => stars.remove(), 600);
      if (img) {
        img.style.opacity = '';
        img.style.transform = '';
      }
      active = false;
    };
    if (reduce) return finish();
    const x0 = x;
    const y0 = y;
    const a0 = angle;
    const t0 = performance.now();
    const back = (now: number) => {
      const t = Math.min(1, (now - t0) / 900);
      const e = 1 - Math.pow(1 - t, 3);
      x = x0 + (tx - x0) * e;
      y = y0 + (ty - y0) * e;
      angle = a0 + (Math.round(a0 / 360) * 360 + 360 - a0) * e;
      scale = 1 - 0.7 * e;
      paint();
      if (t < 1) requestAnimationFrame(back);
      else finish();
    };
    requestAnimationFrame(back);
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') goHome();
  };
  // Tocar el logo vacío lo llama de vuelta (sin navegar)
  const onLogo = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
    goHome();
  };
  addEventListener('keydown', onKey);
  logo.addEventListener('click', onLogo, true);
  const timer = setTimeout(goHome, LIFETIME_MS);

  paint();
  raf = requestAnimationFrame(tick);
  if (!reduce) burst(28, { x: home.left + home.width / 2, y: home.top + home.height / 2 });
  toast('<b>¡Despegue!</b><span>Tócalo, arrástralo y lánzalo. Esc lo trae de vuelta.</span>', 'lilac', 4200);
  award('logo_tap');
}
