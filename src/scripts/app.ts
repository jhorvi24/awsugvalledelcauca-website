import { ACTIONS, SECTION_PATHS, levelFor, type ActionId } from '../lib/passport';
import { award, getPassport, onPassportChange, toast } from './passport-store';

const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel);
const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => [...root.querySelectorAll<T>(sel)];

/* Atajo visible según plataforma: ⌘K en Apple, Ctrl K en el resto */
{
  const apple = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  if (!apple) document.querySelectorAll('[data-kbd-mod]').forEach((k) => (k.textContent = 'Ctrl K'));
}

/* ---------------- HUD del pasaporte ---------------- */
function renderHud(bump = false) {
  const s = getPassport();
  const lv = levelFor(s.xp);
  $$('[data-hud-level]').forEach((el) => (el.textContent = String(lv.index + 1)));
  $$('[data-hud-name]').forEach((el) => (el.textContent = lv.current.name));
  $$('[data-hud-xp]').forEach((el) => (el.textContent = s.xp.toLocaleString('es-CO')));
  $$<SVGPolygonElement>('[data-hud-fill]').forEach((el) => {
    el.style.strokeDasharray = `${Math.round(lv.progress * 100)} 100`;
  });
  if (bump) {
    $$('[data-hud]').forEach((el) => {
      el.classList.remove('bump');
      void (el as HTMLElement).offsetWidth;
      el.classList.add('bump');
    });
  }
}
renderHud();
onPassportChange(() => renderHud(true));
window.addEventListener('storage', (e) => e.key === 'ugv:passport:v1' && location.reload());

/* ---------------- XP por visitar secciones ---------------- */
const path = location.pathname.endsWith('/') ? location.pathname : `${location.pathname}/`;
if (SECTION_PATHS.includes(path)) {
  // Cuando el navegador queda libre: el toast y el recálculo de insignias no compiten con la carga
  const visit = () => {
    const first = getPassport().done.length === 0;
    award('visit', path);
    if (first) {
      window.setTimeout(
        () => toast('<b>Empezaste tu Pasaporte Cloud</b><span>Tu XP y tus insignias están en el hexágono de arriba.</span>', 'signal', 5200),
        900,
      );
    }
  };
  const later = () => ('requestIdleCallback' in window ? requestIdleCallback(visit, { timeout: 2500 }) : setTimeout(visit, 300));
  window.setTimeout(later, 900);
}

/* ---------------- Clics que otorgan XP: data-award="accion" [data-award-key] ---------------- */
document.addEventListener('click', (e) => {
  const el = (e.target as Element).closest<HTMLElement>('[data-award]');
  if (!el) return;
  const action = el.dataset.award as ActionId;
  if (Object.hasOwn(ACTIONS, action)) award(action, el.dataset.awardKey);
});

/* ---------------- Tema ---------------- */
const syncThemeBtn = () =>
  document.querySelectorAll('[data-theme-toggle]').forEach((b) => b.setAttribute('aria-pressed', String(document.documentElement.dataset.theme === 'light')));
syncThemeBtn();
window.addEventListener('theme:change', syncThemeBtn);

document.addEventListener('click', (e) => {
  if (!(e.target as Element).closest('[data-theme-toggle]')) return;
  const root = document.documentElement;
  const next = root.dataset.theme === 'light' ? 'dark' : 'light';
  const apply = () => {
    root.dataset.theme = next;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', next === 'light' ? '#F4F6FB' : '#070A12');
    try {
      localStorage.setItem('ugv:theme', next);
    } catch {
      /* sin almacenamiento: el tema dura esta visita */
    }
    window.dispatchEvent(new CustomEvent('theme:change', { detail: next }));
  };
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (doc.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) doc.startViewTransition(apply);
  else apply();
  award('theme_switch');
});

/* ---------------- Nav: sombra al hacer scroll + menú móvil ---------------- */
const shell = $('[data-nav]');
const onScroll = () => shell?.toggleAttribute('data-scrolled', scrollY > 8);
onScroll();
addEventListener('scroll', onScroll, { passive: true });

const menu = $('[data-menu]');
const menuBtn = $('[data-menu-open]');
// Mientras el menú está abierto, el resto de la página es inerte: el foco no se escapa detrás del overlay.
const behindMenu = () =>
  [...document.body.children, shell?.querySelector('nav')].filter(
    (el): el is HTMLElement => el instanceof HTMLElement && el !== shell && el.tagName !== 'SCRIPT',
  );
function setMenu(open: boolean) {
  if (!menu || !menuBtn) return;
  menu.hidden = !open;
  menuBtn.setAttribute('aria-expanded', String(open));
  document.body.style.overflow = open ? 'hidden' : '';
  behindMenu().forEach((el) => (el.inert = open));
  if (open) $('[data-menu-close]')?.focus();
  else menuBtn.focus();
}
menuBtn?.addEventListener('click', () => setMenu(true));
$('[data-menu-close]')?.addEventListener('click', () => setMenu(false));
// Buscar desde el menú: se cierra primero para que la paleta devuelva el foco al botón del menú
$('[data-menu-search]')?.addEventListener('click', () => setMenu(false));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && menu && !menu.hidden) setMenu(false);
});

/* ---------------- Spotlight que sigue al puntero en .spot ---------------- */
document.addEventListener(
  'pointermove',
  (e) => {
    const card = (e.target as Element).closest<HTMLElement>('.spot');
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${e.clientX - r.left}px`);
    card.style.setProperty('--my', `${e.clientY - r.top}px`);
  },
  { passive: true },
);

/* ---------------- Revelado al hacer scroll (una sola vez) ---------------- */
const io = new IntersectionObserver(
  (entries) => {
    for (const en of entries) {
      if (en.isIntersecting) {
        en.target.classList.add('is-in');
        io.unobserve(en.target);
      }
    }
  },
  { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
);
$$('.reveal').forEach((el) => io.observe(el));

/* ---------------- Paleta ⌘K y terminal (carga diferida) ---------------- */
const openPalette = () => import('./palette').then((m) => m.openPalette());
const openTerminal = () => import('./terminal').then((m) => m.openTerminal());

document.addEventListener('click', (e) => {
  const t = e.target as Element;
  if (t.closest('[data-open-palette]')) openPalette();
  if (t.closest('[data-open-terminal]')) openTerminal();
});

const isTyping = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

/* ---------------- Atajos + código Konami ---------------- */
const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
let k = 0;
document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    openPalette();
    return;
  }
  if (isTyping(e.target)) return;
  if (e.key === '/' && !e.metaKey && !e.ctrlKey) {
    e.preventDefault();
    openPalette();
    return;
  }
  if (e.key === '`' || e.key === 'Dead') {
    e.preventDefault();
    openTerminal();
    return;
  }
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  k = key === KONAMI[k] ? k + 1 : key === KONAMI[0] ? 1 : 0;
  if (k === KONAMI.length) {
    k = 0;
    import('./salsa').then((m) => m.salsaMode());
  }
});

/* ---------------- Logo: 5 toques seguidos = secreto ---------------- */
document.addEventListener('click', (e) => {
  const logo = (e.target as Element).closest('[data-logo]');
  if (!logo) return;
  let taps: number[] = [];
  try {
    taps = JSON.parse(sessionStorage.getItem('ugv:taps') || '[]');
  } catch {
    /* ignorar */
  }
  const now = Date.now();
  taps = [...taps.filter((t) => now - t < 4000), now];
  try {
    sessionStorage.setItem('ugv:taps', JSON.stringify(taps));
  } catch {
    /* ignorar */
  }
  if (taps.length >= 5) {
    e.preventDefault();
    try {
      sessionStorage.removeItem('ugv:taps');
    } catch {
      /* ignorar */
    }
    import('./spaceman').then((m) => m.launchSpaceman(logo as HTMLElement));
  }
});

/* ---------------- Reloj de Cali en el footer ---------------- */
const clock = $$('[data-cali-clock]');
if (clock.length) {
  const fmt = new Intl.DateTimeFormat('es-CO', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Bogota' });
  const tick = () => clock.forEach((c) => (c.textContent = fmt.format(new Date())));
  tick();
  setInterval(tick, 15000);
}
