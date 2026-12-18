# Video de presentación (motion graphics)

Intro de unos 80 segundos en estilo arcade: qué es la comunidad, el Pasaporte Cloud, un recorrido por las secciones, los retos, cómo usar el roadmap, los eventos y cómo se construye comunidad. La música es un chiptune original generado por código.

Todo se genera desde este directorio. Las salidas quedan en `promo/out/`, que no se versiona.

| Archivo | Qué hace |
|---|---|
| `timeline.mjs` | Fuente única de tiempos: 160 BPM, escenas por compases, golpes del arcade, hitos del roadmap y efectos de sonido. La usan la música y la animación. |
| `music.mjs` | Sintetizador chiptune (pulso, triángulo, ruido LFSR) que escribe `out/music.wav`. |
| `index.html`, `intro.css`, `intro.js` | Composición 1920×1080 con GSAP. Una línea de tiempo en pausa, posicionable fotograma a fotograma. |

## Regenerar

Requisitos: las dependencias del repo (`pnpm install`, que trae `gsap` y las fuentes), un Chromium para Playwright y `ffmpeg`.

```bash
# 1. Música
node promo/music.mjs

# 2. Capturas de la web (tema oscuro, 1440×1500) en promo/out/shots/<id>.jpg
#    ids: home charlas eventos roadmap cursos reto comunidad pasaporte
pnpm build && pnpm preview   # y capturar cada ruta

# 3. Servir el repo desde la raíz (la composición importa /node_modules y /public)
python3 -m http.server 4330 --bind 127.0.0.1

# 4. Ver en vivo con música: http://127.0.0.1:4330/promo/  (botón PRESS START)
#    Modo render (sin escalar ni audio): http://127.0.0.1:4330/promo/?render
#    En modo render la página expone window.__ready, window.__duration y window.__seek(t).

# 5. Capturar 30 fps con Playwright (seek + screenshot por fotograma) y unir con la música
ffmpeg -framerate 30 -i frames/f%05d.jpg -i promo/out/music.wav \
  -c:v libx264 -pix_fmt yuv420p -crf 18 -preset slow -movflags +faststart \
  -c:a aac -b:a 192k -shortest promo/out/ugvalle-intro.mp4
```

Si cambias la duración de una escena, cámbiala en `timeline.mjs` y regenera música y video: los dos leen los mismos tiempos.

Los datos que aparecen son los reales de la web (17 charlas, 15 con video, 14 encuentros, las 5 rutas con sus 22 hitos y certificaciones, los XP por acción). La tarjeta del próximo encuentro y su cuenta regresiva son una demostración de la interfaz.
