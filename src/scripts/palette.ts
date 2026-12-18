import { award } from './passport-store';

type Item = { type: string; title: string; url?: string; hint?: string; keywords?: string; run?: () => void };

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

let index: Item[] | null = null;
async function loadIndex(): Promise<Item[]> {
  if (index) return index;
  try {
    const res = await fetch('/search-index.json');
    const data = (await res.json()) as { items: Item[] };
    index = data.items;
  } catch {
    index = [];
  }
  return index;
}

const goto = (url: string) => () => (location.href = url);

/** El extracto de Pagefind trae etiquetas y entidades (&gt;); se pasa a texto plano antes de escaparlo. */
const plainText = (html: string) => (new DOMParser().parseFromString(html, 'text/html').body.textContent ?? '').replace(/\s+/g, ' ').trim();

const COMMANDS: Item[] = [
  { type: 'ir a', title: 'Próximos eventos', run: goto('/eventos/'), keywords: 'meetup agenda calendario' },
  { type: 'ir a', title: 'Archivo de charlas', run: goto('/charlas/'), keywords: 'videos youtube' },
  { type: 'ir a', title: 'Roadmap de certificaciones', run: goto('/roadmap/'), keywords: 'ruta aprender certificacion' },
  { type: 'ir a', title: 'Cursos recomendados', run: goto('/cursos/'), keywords: 'gratis aprender skill builder' },
  { type: 'jugar', title: 'Reto del día', run: goto('/reto/'), keywords: 'quiz pregunta diaria racha' },
  { type: 'jugar', title: 'Modo arcade (60 segundos)', run: goto('/reto/#arcade'), keywords: 'quiz juego puntos' },
  { type: 'ir a', title: 'Mi Pasaporte Cloud', run: goto('/pasaporte/'), keywords: 'xp nivel insignias logros' },
  { type: 'ir a', title: 'Comunidad y discusiones', run: goto('/comunidad/'), keywords: 'foro preguntas github' },
  { type: 'acción', title: 'Proponer una charla', run: goto('/comunidad/#proponer'), keywords: 'speaker hablar' },
  {
    type: 'acción',
    title: 'Cambiar tema claro / oscuro',
    run: () => document.querySelector<HTMLElement>('[data-theme-toggle]')?.click(),
    keywords: 'dark light modo',
  },
  { type: 'acción', title: 'Abrir terminal', run: () => import('./terminal').then((m) => m.openTerminal()), keywords: 'cli consola hacker' },
  { type: 'secreto', title: '¿Te atreves? Modo salsa', run: () => import('./salsa').then((m) => m.salsaMode()), keywords: 'salsa konami baile secreto easter' },
  {
    type: 'acción',
    title: 'Charla al azar',
    keywords: 'random sorpresa',
    run: async () => {
      const talks = (await loadIndex()).filter((i) => i.type === 'charla' && i.url);
      const pick = talks[Math.floor(Math.random() * talks.length)];
      if (pick?.url) location.href = pick.url;
    },
  },
];

function score(item: Item, q: string): number {
  if (!q) return 1;
  const title = norm(item.title);
  const hay = `${title} ${norm(item.keywords ?? '')} ${norm(item.hint ?? '')} ${norm(item.type)}`;
  const tokens = q.split(/\s+/).filter(Boolean);
  if (!tokens.every((t) => hay.includes(t))) return 0;
  let s = 1;
  for (const t of tokens) {
    if (title.startsWith(t)) s += 6;
    else if (title.includes(` ${t}`)) s += 4;
    else if (title.includes(t)) s += 2;
  }
  return s;
}

function highlight(text: string, q: string) {
  if (!q) return esc(text);
  const n = norm(text);
  const t = q.split(/\s+/)[0] ?? '';
  const i = t ? n.indexOf(t) : -1;
  if (i < 0) return esc(text);
  return `${esc(text.slice(0, i))}<mark>${esc(text.slice(i, i + t.length))}</mark>${esc(text.slice(i + t.length))}`;
}

type Pagefind = { search: (q: string) => Promise<{ results: { data: () => Promise<{ url: string; meta: { title?: string }; excerpt: string }> }[] }> };
let pagefind: Pagefind | null | undefined;
async function loadPagefind(): Promise<Pagefind | null> {
  if (pagefind !== undefined) return pagefind;
  try {
    const url = '/pagefind/pagefind.js';
    pagefind = (await import(/* @vite-ignore */ url)) as Pagefind;
  } catch {
    pagefind = null; // en `astro dev` no existe el índice: usamos solo el índice rápido
  }
  return pagefind;
}

let wired = false;
let selected = 0;
let current: Item[] = [];

export async function openPalette() {
  const dlg = document.querySelector<HTMLDialogElement>('[data-palette]');
  const input = document.querySelector<HTMLInputElement>('[data-palette-input]');
  const list = document.querySelector<HTMLUListElement>('[data-palette-results]');
  if (!dlg || !input || !list) return;
  if (!dlg.open) dlg.showModal();
  input.value = '';
  input.focus();

  const render = (items: Item[], extra: Item[] = []) => {
    const q = norm(input.value.trim());
    current = [...items, ...extra];
    selected = Math.min(selected, Math.max(0, current.length - 1));
    if (!current.length) {
      list.innerHTML = `<li class="palette-empty">Sin resultados para “${esc(input.value)}”. Prueba con un servicio: <b>lambda</b>, <b>bedrock</b>, <b>s3</b>…</li>`;
      input.removeAttribute('aria-activedescendant');
      return;
    }
    let lastGroup = '';
    list.innerHTML = current
      .map((it, i) => {
        const group = it.run ? 'Comandos' : it.type === 'contenido' ? 'En el contenido' : 'Sitio';
        const head = group !== lastGroup ? `<li class="palette-group" role="presentation">${group}</li>` : '';
        lastGroup = group;
        return `${head}<li id="pal-${i}" class="palette-item" role="option" aria-selected="${i === selected}" data-i="${i}">
          <span class="palette-type">${esc(it.type)}</span>
          <span class="palette-title">${highlight(it.title, q)}</span>
          ${it.hint ? `<span class="palette-hint">${esc(it.hint)}</span>` : ''}
        </li>`;
      })
      .join('');
    input.setAttribute('aria-activedescendant', `pal-${selected}`);
    list.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  };

  const run = (it: Item | undefined) => {
    if (!it) return;
    dlg.close();
    if (it.run) it.run();
    else if (it.url) location.href = it.url;
  };

  let seq = 0;
  const update = async () => {
    const q = norm(input.value.trim());
    const idx = await loadIndex();
    const pool = [...COMMANDS, ...idx];
    const ranked = pool
      .map((it) => ({ it, s: score(it, q) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, q ? 14 : 9)
      .map((x) => x.it);
    selected = 0;
    render(ranked);
    if (q.length >= 3) {
      award('search');
      const my = ++seq;
      const pf = await loadPagefind();
      if (!pf || my !== seq) return;
      const res = await pf.search(input.value.trim());
      const top = await Promise.all(res.results.slice(0, 5).map((r) => r.data()));
      if (my !== seq) return;
      const extra = top
        .filter((d) => !ranked.some((r) => r.url === d.url))
        .map<Item>((d) => ({ type: 'contenido', title: d.meta.title ?? d.url, url: d.url, hint: plainText(d.excerpt).slice(0, 80) }));
      render(ranked, extra);
    }
  };

  if (!wired) {
    wired = true;
    let t = 0;
    input.addEventListener('input', () => {
      clearTimeout(t);
      t = window.setTimeout(update, 60);
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const d = e.key === 'ArrowDown' ? 1 : -1;
        selected = (selected + d + current.length) % Math.max(1, current.length);
        list.querySelectorAll('.palette-item').forEach((el, i) => el.setAttribute('aria-selected', String(i === selected)));
        input.setAttribute('aria-activedescendant', `pal-${selected}`);
        list.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter') {
        e.preventDefault();
        run(current[selected]);
      } else if (e.key === 'Escape') {
        // type=search consume el primer Escape para limpiar: cerramos siempre al primero
        e.preventDefault();
        dlg.close();
      }
    });
    list.addEventListener('click', (e) => {
      const li = (e.target as Element).closest<HTMLElement>('[data-i]');
      if (li) run(current[Number(li.dataset.i)]);
    });
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) dlg.close();
    });
  }
  update();
}
