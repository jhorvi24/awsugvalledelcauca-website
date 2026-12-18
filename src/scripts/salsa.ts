import { award, burst, toTopLayer } from './passport-store';

/** Modo salsa: confeti, la interfaz baila 8 compases y un cencerro sintetizado (si hay audio). */
export function salsaMode() {
  const root = document.documentElement;
  if (root.classList.contains('salsa-mode')) return;
  root.classList.add('salsa-mode');
  award('konami');
  const banner = document.createElement('div');
  banner.className = 'salsa-banner';
  banner.setAttribute('role', 'status');
  banner.textContent = '¡Azúcar! Modo salsa activado';
  document.body.append(banner);
  toTopLayer(banner);
  burst(140);
  // Con movimiento reducido no hay baile ni cencerro: solo el aviso y el XP
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ctx = reduced ? null : playClave();
  const stop = () => {
    window.clearTimeout(timer);
    document.removeEventListener('keydown', onKey);
    root.classList.remove('salsa-mode');
    banner.remove();
    void ctx?.close().catch(() => {});
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') stop();
  };
  document.addEventListener('keydown', onKey);
  const timer = window.setTimeout(stop, 8000);
}

/** Patrón de clave 3-2 con un cencerro sintetizado. Solo suena tras una interacción del usuario. */
function playClave(): AudioContext | null {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    const ctx = new AC();
    const beat = 0.25;
    const pattern = [0, 3, 6, 10, 12];
    for (let bar = 0; bar < 4; bar++) {
      for (const step of pattern) {
        const t = ctx.currentTime + 0.05 + (bar * 16 + step) * (beat / 2);
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'square';
        o.frequency.setValueAtTime(820, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.08, t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
        o.connect(g).connect(ctx.destination);
        o.start(t);
        o.stop(t + 0.14);
      }
    }
    window.setTimeout(() => void ctx.close().catch(() => {}), 9000);
    return ctx;
  } catch {
    /* sin audio: el baile visual es suficiente */
    return null;
  }
}
