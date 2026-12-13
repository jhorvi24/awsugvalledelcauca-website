import { VALLE_NODES } from '../lib/site';
import { award } from './passport-store';

type N = { id: string; name: string; bx: number; by: number; x: number; y: number; vx: number; vy: number; hub: boolean; heat: number };
type Packet = { a: N; b: N; t: number; speed: number; color: string };
type Ripple = { x: number; y: number; r: number; life: number; color: string };

export type NetworkControl = {
  /** Envía paquetes desde un nodo al azar (alternativa de teclado al clic en el canvas). */
  pingRandom: () => void;
  /** Pausa o reanuda la animación (WCAG 2.2.2). */
  setPaused: (paused: boolean) => void;
};

export function mountNetwork(
  canvas: HTMLCanvasElement,
  onPing?: (count: number) => void,
  onRunning?: (running: boolean) => void,
): NetworkControl | undefined {
  const ctx = canvas.getContext('2d');
  if (!ctx) return undefined;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0;
  let H = 0;
  let dpr = 1;
  let colors = readColors();
  let nodes: N[] = [];
  let edges: [N, N][] = [];
  const packets: Packet[] = [];
  const ripples: Ripple[] = [];
  const dust = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), s: Math.random() * 1.4 + 0.3, v: Math.random() * 0.00025 + 0.00005 }));
  const pointer = { x: -9999, y: -9999, active: false };
  let hovered: N | null = null;
  let pings = 0;
  let running = false;
  let raf = 0;
  let last = performance.now();
  let lastDraw = 0;
  // En pantallas táctiles basta con 30 fps: la mitad de CPU y batería
  const frameGap = matchMedia('(pointer: coarse)').matches ? 32 : 0;
  let spawnAcc = 0;

  function readColors() {
    const cs = getComputedStyle(document.documentElement);
    const v = (n: string) => cs.getPropertyValue(n).trim();
    return { accent: v('--accent'), signal: v('--signal'), cane: v('--cane'), lilac: v('--lilac'), text: v('--text'), muted: v('--text-muted'), line: v('--border-strong'), bg: v('--bg') };
  }

  function layout() {
    const r = canvas.getBoundingClientRect();
    W = r.width;
    H = r.height;
    dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    const wide = W > 900;
    const ox = wide ? W * 0.4 : W * 0.04;
    const ow = wide ? W * 0.56 : W * 0.92;
    // En móvil la red ocupa solo la franja superior; el texto va debajo
    // (franja baja: el titular y «Únete en Meetup» deben caber en la primera pantalla)
    const oy = wide ? H * 0.1 : 16;
    const oh = wide ? H * 0.8 : Math.min(150, H * 0.2);
    const prev = new Map(nodes.map((n) => [n.id, n]));
    nodes = VALLE_NODES.map((v) => {
      const bx = ox + v.x * ow;
      const by = oy + v.y * oh;
      const p = prev.get(v.id);
      return { id: v.id, name: v.name, bx, by, x: p ? p.x : bx, y: p ? p.y : by, vx: 0, vy: 0, hub: 'hub' in v && v.hub === true, heat: 0 };
    });
    // 2 vecinos más cercanos + conexión al hub (Cali)
    const set = new Set<string>();
    edges = [];
    const hub = nodes.find((n) => n.hub)!;
    for (const n of nodes) {
      const near = nodes
        .filter((m) => m !== n)
        .sort((a, b) => Math.hypot(a.bx - n.bx, a.by - n.by) - Math.hypot(b.bx - n.bx, b.by - n.by))
        .slice(0, 2);
      if (n !== hub && !near.includes(hub)) near.push(hub);
      for (const m of near) {
        const k = [n.id, m.id].sort().join('|');
        if (!set.has(k)) {
          set.add(k);
          edges.push([n, m]);
        }
      }
    }
  }

  const palette = () => [colors.accent, colors.signal, colors.cane, colors.lilac];

  function spawnPacket(from?: N, color?: string) {
    const options = from ? edges.filter(([a, b]) => a === from || b === from) : edges;
    const e = options[Math.floor(Math.random() * options.length)];
    if (!e) return;
    const forward = from ? e[0] === from : Math.random() > 0.5;
    const [a, b] = forward ? e : [e[1], e[0]];
    packets.push({ a, b, t: 0, speed: 0.00035 + Math.random() * 0.0005, color: color ?? palette()[Math.floor(Math.random() * 4)]! });
  }

  function hex(x: number, y: number, r: number) {
    ctx!.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 6 + (i * Math.PI) / 3;
      ctx!.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
    }
    ctx!.closePath();
  }

  function draw(dt: number, now: number) {
    const c = ctx!;
    c.clearRect(0, 0, W, H);

    // polvo ambiental
    c.fillStyle = colors.muted;
    for (const d of dust) {
      if (!reduced) d.y -= d.v * dt;
      if (d.y < 0) d.y = 1;
      c.globalAlpha = 0.25;
      c.fillRect(d.x * W, d.y * H, d.s, d.s);
    }

    // física suave: atracción al puntero y resorte a la posición base
    hovered = null;
    for (const n of nodes) {
      const dx = pointer.x - n.x;
      const dy = pointer.y - n.y;
      const dist = Math.hypot(dx, dy);
      if (pointer.active && dist < 170 && !reduced) {
        n.vx += (dx / dist) * 0.012 * dt * (1 - dist / 170);
        n.vy += (dy / dist) * 0.012 * dt * (1 - dist / 170);
      }
      n.vx += (n.bx - n.x) * 0.0009 * dt;
      n.vy += (n.by - n.y) * 0.0009 * dt;
      n.vx *= 0.86;
      n.vy *= 0.86;
      n.x += n.vx;
      n.y += n.vy;
      n.heat = Math.max(0, n.heat - dt * 0.0012);
      if (dist < 26) hovered = n;
    }

    // aristas
    c.lineWidth = 1;
    for (const [a, b] of edges) {
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const near = pointer.active ? Math.max(0, 1 - Math.hypot(pointer.x - mx, pointer.y - my) / 260) : 0;
      c.globalAlpha = 0.22 + near * 0.5 + Math.max(a.heat, b.heat) * 0.4;
      c.strokeStyle = near > 0.2 ? colors.signal : colors.line;
      c.beginPath();
      c.moveTo(a.x, a.y);
      c.lineTo(b.x, b.y);
      c.stroke();
    }

    // enlace del puntero a nodos cercanos
    if (pointer.active) {
      c.setLineDash([3, 5]);
      c.strokeStyle = colors.signal;
      for (const n of nodes) {
        const d = Math.hypot(pointer.x - n.x, pointer.y - n.y);
        if (d < 190) {
          c.globalAlpha = (1 - d / 190) * 0.7;
          c.beginPath();
          c.moveTo(pointer.x, pointer.y);
          c.lineTo(n.x, n.y);
          c.stroke();
        }
      }
      c.setLineDash([]);
    }

    // paquetes
    for (let i = packets.length - 1; i >= 0; i--) {
      const p = packets[i]!;
      if (!reduced) p.t += p.speed * dt;
      if (p.t >= 1) {
        p.b.heat = Math.min(1, p.b.heat + 0.6);
        packets.splice(i, 1);
        continue;
      }
      const e = p.t < 0.5 ? 2 * p.t * p.t : 1 - Math.pow(-2 * p.t + 2, 2) / 2;
      const x = p.a.x + (p.b.x - p.a.x) * e;
      const y = p.a.y + (p.b.y - p.a.y) * e;
      const tx = p.a.x + (p.b.x - p.a.x) * Math.max(0, e - 0.06);
      const ty = p.a.y + (p.b.y - p.a.y) * Math.max(0, e - 0.06);
      const g = c.createLinearGradient(tx, ty, x, y);
      g.addColorStop(0, 'transparent');
      g.addColorStop(1, p.color);
      c.globalAlpha = 0.9;
      c.strokeStyle = g;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(tx, ty);
      c.lineTo(x, y);
      c.stroke();
      c.fillStyle = p.color;
      c.shadowColor = p.color;
      c.shadowBlur = 12;
      c.beginPath();
      c.arc(x, y, 2.4, 0, Math.PI * 2);
      c.fill();
      c.shadowBlur = 0;
    }
    c.lineWidth = 1;

    // ondas de ping
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i]!;
      r.r += dt * 0.12;
      r.life -= dt * 0.0012;
      if (r.life <= 0) {
        ripples.splice(i, 1);
        continue;
      }
      c.globalAlpha = r.life * 0.8;
      c.strokeStyle = r.color;
      hex(r.x, r.y, r.r);
      c.stroke();
    }

    // nodos
    const t = now / 1000;
    for (const n of nodes) {
      const isH = n === hovered;
      const r = n.hub ? 9 : 5;
      if (n.hub) {
        for (let k = 0; k < 2; k++) {
          const phase = ((t * 0.5 + k * 0.5) % 1) as number;
          c.globalAlpha = (1 - phase) * 0.55;
          c.strokeStyle = colors.accent;
          hex(n.x, n.y, r + phase * 34);
          c.stroke();
        }
      }
      c.globalAlpha = 1;
      c.fillStyle = n.hub ? colors.accent : isH || n.heat > 0.3 ? colors.cane : colors.bg;
      c.strokeStyle = n.hub ? colors.accent : isH ? colors.cane : colors.signal;
      c.lineWidth = 1.5;
      hex(n.x, n.y, r + (isH ? 2 : 0) + n.heat * 2);
      c.fill();
      c.stroke();
      c.lineWidth = 1;
      c.font = `${n.hub ? 600 : 500} ${n.hub ? 13 : 11}px "JetBrains Mono Variable", ui-monospace, monospace`;
      c.fillStyle = isH || n.hub ? colors.text : colors.muted;
      c.globalAlpha = isH || n.hub ? 1 : 0.85;
      c.fillText(n.name, n.x + r + 8, n.y + 4);
      if (isH) {
        c.fillStyle = colors.cane;
        c.fillText(`${(Math.abs(Math.sin(t + n.bx)) * 9 + 2).toFixed(1)} ms`, n.x + r + 8, n.y + 18);
      }
    }
    c.globalAlpha = 1;
    canvas.style.cursor = hovered ? 'pointer' : 'crosshair';
  }

  function loop(now: number) {
    if (frameGap && now - lastDraw < frameGap) {
      if (running) raf = requestAnimationFrame(loop);
      return;
    }
    lastDraw = now;
    const dt = Math.min(48, now - last);
    last = now;
    spawnAcc += dt;
    if (spawnAcc > 260 && packets.length < 40) {
      spawnAcc = 0;
      spawnPacket();
    }
    draw(dt, now);
    if (running) raf = requestAnimationFrame(loop);
  }

  function ping(x: number, y: number) {
    const target = nodes.reduce((best, n) => (Math.hypot(n.x - x, n.y - y) < Math.hypot(best.x - x, best.y - y) ? n : best), nodes[0]!);
    ripples.push({ x: target.x, y: target.y, r: 6, life: 1, color: colors.cane });
    target.heat = 1;
    for (let i = 0; i < 6; i++) spawnPacket(target, colors.cane);
    pings++;
    onPing?.(pings);
    if (pings === 10) award('network_ping');
  }

  const toLocal = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const host = canvas.parentElement ?? canvas;
  host.addEventListener('pointermove', (e) => {
    const p = toLocal(e);
    pointer.x = p.x;
    pointer.y = p.y;
    pointer.active = e.pointerType === 'mouse';
  });
  host.addEventListener('pointerleave', () => (pointer.active = false));
  canvas.addEventListener('pointerdown', (e) => {
    const p = toLocal(e);
    ping(p.x, p.y);
  });

  new ResizeObserver(() => {
    layout();
    if (reduced) draw(16, performance.now());
  }).observe(canvas);
  window.addEventListener('theme:change', () => {
    colors = readColors();
    if (reduced) draw(16, performance.now());
  });

  layout();
  for (let i = 0; i < 14; i++) {
    spawnPacket();
    packets[packets.length - 1]!.t = Math.random();
  }

  const pingRandom = () => {
    const n = nodes[Math.floor(Math.random() * nodes.length)];
    if (!n) return;
    ping(n.x, n.y);
    if (reduced || !running) draw(16, performance.now());
  };

  if (reduced) {
    draw(16, performance.now());
    return { pingRandom, setPaused: () => {} };
  }

  // Corre solo si está en pantalla, la pestaña visible y la carga inicial ya terminó
  let inView = false;
  let ready = false;
  let paused = false;
  const sync = () => {
    const should = ready && inView && !paused && document.visibilityState === 'visible';
    if (should && !running) {
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(loop);
      onRunning?.(true);
    } else if (!should && running) {
      running = false;
      cancelAnimationFrame(raf);
      onRunning?.(false);
    }
  };
  new IntersectionObserver(([en]) => {
    inView = !!en?.isIntersecting;
    sync();
  }).observe(canvas);
  document.addEventListener('visibilitychange', sync);

  // Un primer cuadro estático de inmediato; la animación arranca cuando el navegador queda libre
  draw(16, performance.now());
  const start = () => {
    ready = true;
    sync();
  };
  if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 1500 });
  else setTimeout(start, 300);

  return {
    pingRandom,
    setPaused: (p) => {
      paused = p;
      sync();
    },
  };
}
