import { ACTIONS, BADGES, emptyState, levelFor, sanitizePassport, type ActionId, type PassportState } from '../lib/passport';

const KEY = 'ugv:passport:v1';
const EVT = 'passport:change';

let memory: PassportState | null = null;

function read(): PassportState {
  if (memory) return memory;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      memory = sanitizePassport(JSON.parse(raw));
      return memory;
    }
  } catch {
    /* almacenamiento bloqueado o corrupto: seguimos en memoria */
  }
  memory = emptyState();
  return memory;
}

function write(s: PassportState) {
  memory = s;
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* modo privado o cuota llena: el progreso vive solo en esta pestaña */
  }
}

export function getPassport(): PassportState {
  return read();
}

export type ChangeDetail = {
  state: PassportState;
  gained: number;
  label?: string;
  newBadges: string[];
  levelUp: boolean;
};

export function onPassportChange(fn: (d: ChangeDetail) => void) {
  const h = (e: Event) => fn((e as CustomEvent<ChangeDetail>).detail);
  window.addEventListener(EVT, h);
  return () => window.removeEventListener(EVT, h);
}

/** Aplica una mutación, recalcula insignias y notifica. */
export function updatePassport(mutate: (s: PassportState) => void, gained = 0, label?: string) {
  const s = structuredClone(read());
  const before = levelFor(s.xp).index;
  mutate(s);
  const newBadges: string[] = [];
  for (const b of BADGES) {
    if (!s.badges.includes(b.id) && b.test(s)) {
      s.badges.push(b.id);
      newBadges.push(b.id);
    }
  }
  write(s);
  const levelUp = levelFor(s.xp).index > before;
  const detail: ChangeDetail = { state: s, gained, label, newBadges, levelUp };
  window.dispatchEvent(new CustomEvent(EVT, { detail }));
  notify(detail);
  return detail;
}

/**
 * Otorga XP por una acción. `key` distingue repeticiones (p. ej. el id de la charla).
 * Devuelve false si esa acción+clave ya se había premiado.
 */
export function award(action: ActionId, key?: string, opts: { xp?: number; silent?: boolean } = {}): boolean {
  const def = ACTIONS[action];
  const doneKey = def.once || !key ? action : `${action}:${key}`;
  const s = read();
  const repeatable = action === 'arcade_correct' || action === 'arcade_finish';
  if (!repeatable && s.done.includes(doneKey)) return false;
  const xp = opts.xp ?? def.xp;
  updatePassport(
    (st) => {
      st.xp += xp;
      if (!repeatable) st.done.push(doneKey);
    },
    opts.silent ? 0 : xp,
    def.label,
  );
  return true;
}

/* ------------------------------------------------------------------
   Notificaciones: toast de XP, insignia y subida de nivel
   ------------------------------------------------------------------ */
const canPopover = typeof HTMLElement !== 'undefined' && 'showPopover' in HTMLElement.prototype;

/** Sube un elemento efímero a la capa superior para que no quede detrás de un <dialog> modal. */
export function toTopLayer(el: HTMLElement) {
  if (!canPopover) return;
  el.classList.add('top-layer');
  el.popover = 'manual';
  el.showPopover();
}

function toastHost(): HTMLElement {
  let host = document.getElementById('xp-toasts');
  if (!host) {
    host = document.createElement('div');
    host.id = 'xp-toasts';
    host.setAttribute('role', 'status');
    host.setAttribute('aria-live', 'polite');
    // En la capa superior (top layer) los toasts quedan por encima de la paleta y la terminal,
    // que son <dialog> modales; si no, se verían borrosos detrás del backdrop.
    if (canPopover) host.popover = 'manual';
    document.body.append(host);
  }
  if (canPopover) {
    // Volver a mostrarlo lo sube por encima de un diálogo abierto después
    if (host.matches(':popover-open')) host.hidePopover();
    host.showPopover();
  }
  return host;
}

export function toast(html: string, tone: 'cane' | 'accent' | 'lilac' | 'signal' = 'cane', ms = 2600) {
  const host = toastHost();
  while (host.children.length >= 4) host.firstElementChild?.remove();
  const el = document.createElement('div');
  el.className = `xp-toast tone-${tone}`;
  el.innerHTML = html;
  host.append(el);
  requestAnimationFrame(() => el.classList.add('in'));
  const remove = () => {
    el.remove();
    if (canPopover && !host.children.length && host.matches(':popover-open')) host.hidePopover();
  };
  window.setTimeout(() => {
    el.classList.remove('in');
    el.addEventListener('transitionend', remove, { once: true });
    window.setTimeout(remove, 600);
  }, ms);
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function notify(d: ChangeDetail) {
  if (d.gained > 0) {
    toast(`<b class="mono">+${d.gained} XP</b><span>${esc(d.label ?? '')}</span>`, 'cane');
  }
  for (const id of d.newBadges) {
    const b = BADGES.find((x) => x.id === id);
    if (b) {
      toast(
        `<span class="xp-toast-hex hex" data-tone="${b.tone}" aria-hidden="true">${esc(b.glyph)}</span><span><b>Insignia desbloqueada: ${esc(b.name)}</b><small>${esc(b.earned)}</small></span>`,
        'lilac',
        4200,
      );
    }
  }
  if (d.levelUp) {
    const lv = levelFor(d.state.xp).current;
    celebrate(`Subiste a ${lv.name}`, lv.blurb);
  } else if (d.newBadges.length) {
    burst(18);
  }
}

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Confeti hexagonal con los colores del Valle (canvas efímero). */
export function burst(n = 60, origin?: { x: number; y: number }) {
  if (reduced()) return;
  const c = document.createElement('canvas');
  c.className = 'confetti-canvas';
  c.setAttribute('aria-hidden', 'true');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = innerWidth * dpr;
  c.height = innerHeight * dpr;
  document.body.append(c);
  toTopLayer(c);
  const ctx = c.getContext('2d');
  if (!ctx) return c.remove();
  ctx.scale(dpr, dpr);
  const css = getComputedStyle(document.documentElement);
  const colors = ['--accent', '--signal', '--cane', '--lilac', '--coral'].map((v) => css.getPropertyValue(v).trim());
  const ox = origin?.x ?? innerWidth / 2;
  const oy = origin?.y ?? innerHeight * 0.35;
  const parts = Array.from({ length: n }, () => {
    const a = Math.random() * Math.PI * 2;
    const v = 4 + Math.random() * 9;
    return {
      x: ox,
      y: oy,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 4,
      r: 4 + Math.random() * 6,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.3,
      color: colors[Math.floor(Math.random() * colors.length)] || '#ff9f1c',
      life: 1,
    };
  });
  const hex = (x: number, y: number, r: number, rot: number) => {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = rot + (i * Math.PI) / 3;
      ctx.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
    }
    ctx.closePath();
  };
  let frame = 0;
  const tick = () => {
    frame++;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    let alive = 0;
    for (const p of parts) {
      p.vy += 0.28;
      p.vx *= 0.985;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      p.life -= 0.009;
      if (p.life > 0 && p.y < innerHeight + 20) {
        alive++;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        hex(p.x, p.y, p.r, p.rot);
        ctx.fill();
      }
    }
    if (alive && frame < 400) requestAnimationFrame(tick);
    else c.remove();
  };
  requestAnimationFrame(tick);
}

export function celebrate(title: string, subtitle: string) {
  burst(110);
  const el = document.createElement('div');
  el.className = 'levelup';
  el.setAttribute('role', 'alert');
  el.innerHTML = `<div class="levelup-card glass"><span class="levelup-kicker mono">Nivel nuevo</span><strong>${esc(title)}</strong><span>${esc(subtitle)}</span></div>`;
  document.body.append(el);
  toTopLayer(el);
  requestAnimationFrame(() => el.classList.add('in'));
  window.setTimeout(() => {
    el.classList.remove('in');
    window.setTimeout(() => el.remove(), 500);
  }, 3200);
}
