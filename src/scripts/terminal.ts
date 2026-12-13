import { BADGES, cleanCallsign, DEFAULT_CALLSIGN, levelFor } from '../lib/passport';
import { award, getPassport } from './passport-store';

type Item = { type: string; title: string; url?: string; hint?: string; date?: string };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

let out: HTMLElement;
let input: HTMLInputElement;
const history: string[] = [];
let hIdx = 0;
let idx: Item[] | null = null;

async function index(): Promise<Item[]> {
  if (idx) return idx;
  try {
    idx = ((await (await fetch('/search-index.json')).json()) as { items: Item[] }).items;
  } catch {
    idx = [];
  }
  return idx;
}

function print(html: string, cls = '') {
  const line = document.createElement('div');
  if (cls) line.className = cls;
  line.innerHTML = html;
  out.append(line);
  out.scrollTop = out.scrollHeight;
}

async function typeOut(lines: string[], cls = '') {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const l of lines) {
    print(l, cls);
    if (!reduced) await new Promise((r) => setTimeout(r, 35));
  }
}

const SECTIONS: Record<string, string> = {
  inicio: '/',
  eventos: '/eventos/',
  charlas: '/charlas/',
  roadmap: '/roadmap/',
  cursos: '/cursos/',
  reto: '/reto/',
  comunidad: '/comunidad/',
  pasaporte: '/pasaporte/',
  speakers: '/speakers/',
};

const BANNER = [
  '<span class="t-ok">   ⬡ AWS User Group · Valle del Cauca</span>',
  '<span class="t-dim">   Cali, Colombia · 3.4516° N, 76.5320° O</span>',
  '',
  'Escribe <span class="t-sig">help</span> para ver los comandos. <span class="t-dim">Tab autocompleta.</span>',
];

const COMMANDS: Record<string, { help: string; run: (args: string[]) => Promise<void> | void }> = {
  help: {
    help: 'lista de comandos',
    run: () =>
      typeOut(
        Object.entries(COMMANDS)
          .filter(([k]) => !k.startsWith('_'))
          .map(([k, v]) => `  <span class="t-sig">${k.padEnd(14)}</span><span class="t-dim">${v.help}</span>`),
      ),
  },
  whoami: {
    help: 'tu nivel y XP',
    run: () => {
      const s = getPassport();
      const lv = levelFor(s.xp);
      return typeOut([
        `<span class="t-ok">${esc(s.callsign ?? DEFAULT_CALLSIGN)}</span> · nivel ${lv.index + 1} <span class="t-warn">${esc(lv.current.name)}</span>`,
        `XP: ${esc(String(s.xp))}${lv.next ? ` <span class="t-dim">(faltan ${esc(String(lv.next.min - s.xp))} para ${esc(lv.next.name)})</span>` : ''}`,
        `Insignias: ${esc(String(s.badges.length))}/${BADGES.length} · racha del reto: ${esc(String(s.streak))} ${s.streak === 1 ? 'día' : 'días'}`,
      ]);
    },
  },
  eventos: {
    help: 'próximos eventos',
    run: async () => {
      const ev = (await index()).filter((i) => i.type === 'evento');
      if (!ev.length) return typeOut(['<span class="t-warn">No hay eventos publicados todavía.</span> Síguenos en <a href="https://www.meetup.com/aws-user-group-valle-del-cauca/" target="_blank" rel="noopener">Meetup</a> para enterarte primero.']);
      return typeOut(ev.map((e) => `<span class="t-ok">●</span> ${esc(e.title)} <span class="t-dim">— ${esc(e.hint ?? '')}</span>`));
    },
  },
  charlas: {
    help: 'últimas charlas',
    run: async () => {
      const t = (await index()).filter((i) => i.type === 'charla').slice(0, 6);
      return typeOut(t.map((x) => `<span class="t-warn">▶</span> <a href="${esc(x.url ?? '/charlas/')}">${esc(x.title)}</a>`));
    },
  },
  ls: { help: 'secciones del sitio', run: () => typeOut([Object.keys(SECTIONS).map((s) => `<span class="t-sig">${s}/</span>`).join('  ')]) },
  cd: {
    help: 'ir a una sección (cd charlas)',
    run: (a) => {
      const key = (a[0] ?? '').replace(/\/$/, '');
      // Object.hasOwn: "cd __proto__" no debe tratarse como una sección
      const to = Object.hasOwn(SECTIONS, key) ? SECTIONS[key] : undefined;
      if (!to) return typeOut([`<span class="t-err">cd: no existe "${esc(a[0] ?? '')}"</span>. Prueba <span class="t-sig">ls</span>.`]);
      print(`<span class="t-dim">navegando a ${to}…</span>`);
      setTimeout(() => (location.href = to), 300);
    },
  },
  aws: {
    help: 'prueba: aws s3 ls',
    run: (a) => {
      const cmd = a.join(' ');
      if (cmd.startsWith('s3 ls'))
        return typeOut([
          '2019-11-02 19:00:00 s3://salsa-calena-backups',
          '2021-03-14 08:30:00 s3://pandebono-cache-edge',
          '2022-07-20 16:45:00 s3://farallones-data-lake',
          '2024-05-01 07:00:00 s3://cholado-glacier-deep-archive',
          '2026-09-26 10:00:00 s3://ugvalle-charlas-raw',
        ]);
      if (cmd.startsWith('ec2 describe-instances'))
        return typeOut(['{ "Reservations": [ { "Instances": [ { "InstanceId": "i-0salsa4ever", "State": { "Name": "running" }, "Tags": [{ "Key": "Ritmo", "Value": "guaguancó" }] } ] } ] }']);
      if (cmd.startsWith('sts get-caller-identity'))
        return typeOut([`{ "UserId": "AIDAVALLEDELCAUCA", "Account": "000000000057", "Arn": "arn:aws:iam::000000000057:user/${esc(getPassport().callsign ?? DEFAULT_CALLSIGN)}" }`]);
      if (cmd.startsWith('bedrock'))
        return typeOut(['<span class="t-ok">Claude dice:</span> "Cali es la sucursal del cielo y también de la nube."']);
      return typeOut([
        '<span class="t-dim">Comandos simulados:</span> aws s3 ls · aws ec2 describe-instances · aws sts get-caller-identity · aws bedrock invoke-model',
      ]);
    },
  },
  ping: {
    help: 'ping cali',
    run: async (a) => {
      const host = esc(a[0] ?? 'cali');
      for (let i = 0; i < 4; i++) {
        print(`64 bytes de ${host}.valle: icmp_seq=${i} ttl=57 tiempo=${(Math.random() * 8 + 2).toFixed(1)} ms`);
        await new Promise((r) => setTimeout(r, 220));
      }
      print('<span class="t-ok">0% de paquetes perdidos. La comunidad responde.</span>');
    },
  },
  date: {
    help: 'hora en Cali',
    run: () =>
      typeOut([
        new Intl.DateTimeFormat('es-CO', { dateStyle: 'full', timeStyle: 'medium', timeZone: 'America/Bogota' }).format(new Date()) + ' (COT)',
      ]),
  },
  callsign: {
    help: 'ponle nombre a tu pasaporte (callsign ana-dev)',
    run: async (a) => {
      // Mismo formato que el campo del pasaporte (acepta tildes y ñ)
      const name = cleanCallsign(a.join('-')).replace(/^-+|-+$/g, '');
      if (!name) return typeOut(['Uso: <span class="t-sig">callsign tu-nombre</span>']);
      const { updatePassport } = await import('./passport-store');
      updatePassport((s) => {
        s.callsign = name;
      });
      return typeOut([`<span class="t-ok">✓</span> Callsign guardado: <span class="t-warn">${esc(name)}</span>`]);
    },
  },
  neofetch: {
    help: 'info del sistema',
    run: () => {
      const s = getPassport();
      return typeOut([
        '<span class="t-ok">    ⬡⬡⬡      </span> <span class="t-warn">ugvalle</span>@<span class="t-warn">cali</span>',
        '<span class="t-ok">  ⬡⬡   ⬡⬡    </span> OS: Valle del Cauca (región sa-west-cali-1, no oficial)',
        `<span class="t-ok"> ⬡⬡  ♪  ⬡⬡   </span> Uptime: desde ${new Date(s.createdAt).toLocaleDateString('es-CO')}`,
        '<span class="t-ok">  ⬡⬡   ⬡⬡    </span> Shell: comunidad 100% voluntaria',
        `<span class="t-ok">    ⬡⬡⬡      </span> XP: ${s.xp} · Insignias: ${s.badges.length}`,
      ]);
    },
  },
  salsa: { help: '¿te atreves?', run: () => import('./salsa').then((m) => m.salsaMode()) },
  sudo: {
    help: 'privilegios…',
    run: (a) => {
      if (a[0] === 'salsa') return import('./salsa').then((m) => m.salsaMode());
      return typeOut(['<span class="t-err">Permiso denegado.</span> En esta comunidad el único root es el café. Prueba <span class="t-sig">sudo salsa</span>.']);
    },
  },
  reto: { help: 'ir al reto del día', run: () => COMMANDS.cd!.run(['reto']) },
  tema: { help: 'cambia claro/oscuro', run: () => document.querySelector<HTMLElement>('[data-theme-toggle]')?.click() },
  clear: { help: 'limpiar', run: () => void (out.innerHTML = '') },
  exit: { help: 'cerrar', run: () => document.querySelector<HTMLDialogElement>('[data-terminal]')?.close() },
};

async function exec(line: string) {
  const raw = line.trim();
  print(`<span class="t-warn">❯</span> <span class="t-cmd">${esc(raw)}</span>`);
  if (!raw) return;
  history.push(raw);
  hIdx = history.length;
  const [cmd, ...args] = raw.split(/\s+/);
  const name = (cmd ?? '').toLowerCase();
  const c = Object.hasOwn(COMMANDS, name) ? COMMANDS[name] : undefined;
  if (!c) {
    print(`<span class="t-err">comando no encontrado: ${esc(cmd ?? '')}</span>. Escribe <span class="t-sig">help</span>.`);
    return;
  }
  await c.run(args);
}

let wired = false;
export function openTerminal() {
  const dlg = document.querySelector<HTMLDialogElement>('[data-terminal]');
  if (!dlg) return;
  out = dlg.querySelector('[data-term-out]')!;
  input = dlg.querySelector('[data-term-input]')!;
  if (!dlg.open) dlg.showModal();
  input.focus();
  if (!wired) {
    wired = true;
    typeOut(BANNER);
    award('open_terminal');
    dlg.querySelector('[data-term-form]')!.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = input.value;
      input.value = '';
      exec(v);
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        hIdx = Math.max(0, hIdx - 1);
        input.value = history[hIdx] ?? '';
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        hIdx = Math.min(history.length, hIdx + 1);
        input.value = history[hIdx] ?? '';
      } else if (e.key === 'Tab' && !e.shiftKey && input.value.trim()) {
        // Autocompletar solo con algo escrito: con el campo vacío, Tab mueve el foco a los botones
        const v = input.value.toLowerCase();
        const pool = v.startsWith('cd ') ? Object.keys(SECTIONS).map((s) => `cd ${s}`) : Object.keys(COMMANDS);
        const m = pool.filter((k) => k.startsWith(v));
        if (m.length) e.preventDefault();
        if (m.length === 1) input.value = `${m[0]} `;
        else if (m.length > 1) print(`<span class="t-dim">${m.join('  ')}</span>`);
      } else if (e.key === 'l' && e.ctrlKey) {
        e.preventDefault();
        out.innerHTML = '';
      }
    });
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) dlg.close();
    });
  }
}
