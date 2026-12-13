# Pasaporte Cloud (gamificación)

El Pasaporte Cloud convierte la visita al sitio en un recorrido: ver charlas, jugar el reto, avanzar en el roadmap y conectar con la comunidad suman XP, suben de nivel y desbloquean insignias.

**No hay cuentas ni servidor.** Todo vive en el `localStorage` del navegador de cada persona. Se puede respaldar y restaurar con un código desde `/pasaporte/`.

## Archivos

| Archivo | Responsabilidad |
|---|---|
| `src/lib/passport.ts` | Fuente de verdad pura (sirve en build y en el cliente): `LEVELS`, `ACTIONS`, `BADGES`, `PassportState`, `sanitizePassport`, `cleanCallsign`, `bogotaDay`, `dailyIndex` |
| `src/scripts/passport-store.ts` | Navegador: `getPassport`, `award`, `updatePassport`, `onPassportChange`, toasts, subida de nivel, confeti y `toTopLayer` |
| `src/scripts/app.ts` | XP por `data-award`, XP por visita, HUD del nav, atajos y secretos |
| `src/pages/pasaporte/index.astro` | Credencial, insignias, escalera de niveles, «Cómo ganar XP», respaldo y restauración |
| `src/components/game/DailyQuiz.astro` | Reto del día y racha |
| `src/pages/reto/index.astro` | Modo arcade |

## Estado

Clave en `localStorage`: **`ugv:passport:v1`**.

```ts
type PassportState = {
  v: 1;
  xp: number;
  done: string[];                         // acciones ya premiadas: "visit:/charlas/", "watch_talk:<slug>", "join_meetup"
  badges: string[];                       // ids de insignias desbloqueadas
  streak: number; bestStreak: number;     // racha del reto del día
  lastDaily: string | null;               // AAAA-MM-DD (hora de Colombia)
  dailyHistory: Record<string, boolean>;  // día → acertó
  arcadeBest: number;
  roadmap: string[];                      // ids de hitos completados
  createdAt: string;
  callsign: string | null;                // nombre elegido (si no hay, "builder-del-valle")
};
```

**Todo lo que entra se sanea.** `sanitizePassport()` se aplica al leer `localStorage` y al importar un código:
- lista blanca de claves;
- números finitos y acotados;
- fechas `AAAA-MM-DD`;
- claves de `done` con el patrón `^[\w:/.\-]{1,96}$`;
- listas con un máximo de 500 elementos;
- `callsign` filtrado por `cleanCallsign` (letras, números, guiones, tildes y ñ; máximo 24).

Un estado manipulado nunca llega sin validar al DOM.

**Si cambias la forma del estado, migra en `getPassport`/`sanitizePassport`** en lugar de cambiar la clave: así nadie pierde su progreso.

## Niveles

| Nivel | XP mínimo | Nombre | Texto |
|---|---|---|---|
| 1 | 0 | Semilla de caña | Acabas de aterrizar en el Valle. |
| 2 | 100 | Explorador | Ya conoces el terreno. |
| 3 | 250 | Constructor | Empiezas a levantar cosas en la nube. |
| 4 | 500 | Arquitecto | Diseñas pensando en todo el sistema. |
| 5 | 900 | Mentor | Otros aprenden contigo. |
| 6 | 1500 | Héroe del Valle | Leyenda de la comunidad. |

Al subir de nivel aparece una tarjeta de celebración con confeti, en la capa superior, por encima de cualquier diálogo.

## Acciones y XP

`award(acción, clave?)` suma XP. Las acciones `once` premian una sola vez en total. Las demás premian una vez **por clave**: por sección, por charla, por hito o por día. El arcade es repetible.

| Acción | XP | Cómo se gana | Veces |
|---|---|---|---|
| `visit` | 10 | Entrar a una sección (`SECTION_PATHS`) | una por sección |
| `watch_talk` | 25 | Dar play a una charla | una por charla |
| `daily_correct` | 30 | Acertar el reto del día | una por día |
| `daily_attempt` | 10 | Jugar el reto del día (fallando) | una por día |
| `daily_streak` | 10 por día de racha, hasta 50 | Mantener la racha (desde 2 días) | una por día |
| `arcade_correct` | 5 por acierto, hasta 60 | Aciertos en una ronda del arcade | repetible |
| `arcade_finish` | 20 | Terminar una ronda del arcade | repetible |
| `roadmap_node` | 40 | Completar un hito del roadmap | uno por hito |
| `add_calendar` | 15 | Agregar un evento al calendario | uno por evento |
| `join_meetup` | 20 | Ir al grupo de Meetup | una vez |
| `follow_youtube` / `follow_linkedin` / `follow_instagram` | 15 / 15 / 10 | Ir a cada red | una vez |
| `propose_talk` | 40 | Abrir una propuesta de charla | una vez |
| `share_passport` | 20 | Compartir el pasaporte o un resultado | una vez |
| `theme_switch` / `search` | 5 / 5 | Cambiar de tema / usar la búsqueda | una vez |
| `open_terminal` | 50 | Abrir la terminal secreta | una vez |
| `konami` | 75 | Activar el modo salsa | una vez |
| `logo_tap` | 25 | Lanzar el astronauta del logo | una vez |
| `network_ping` | 15 | Enviar 10 paquetes en la red del hero | una vez |

Cada acción tiene un `label`, el texto del toast en pasado («Viste una charla»), y un `howTo`, su línea en «Cómo ganar XP» en imperativo («Mira una charla»). Los secretos no aparecen en esa lista: se muestran como «Secretos escondidos en el sitio · ???».

## Insignias

Se recalculan en cada `updatePassport`. Cada insignia tiene una pista (`hint`), que se muestra mientras está bloqueada, y un texto de logro (`earned`) para el toast al desbloquearla.

| Insignia | Condición |
|---|---|
| Aterrizaje | Primera visita |
| Explorador total | Visitar todas las secciones |
| Cinéfilo cloud / Maratón | Ver 3 / 8 charlas |
| Primer reto | Jugar el reto del día |
| Racha de 3 / Semana perfecta | Racha de 3 / 7 días |
| Arcade 800 | 800 puntos o más en el arcade |
| En ruta / Cinco hitos | 1 / 5 hitos del roadmap |
| Agenda lista | Agregar un evento al calendario |
| Conector | Meetup, YouTube y LinkedIn |
| Voz del Valle | Proponer una charla |
| Hacker del Valle | Abrir la terminal |
| Salsero | Modo salsa |
| Curioso | El secreto del logo |

## Reto del día

- El día se calcula en hora de Colombia: `bogotaDay()` resta 5 horas a UTC.
- La pregunta del día es la misma para todas las personas. `dailyIndex(día, total)` aplica un hash FNV-1a sobre `ugvalle:<día>` para elegir el índice en `quiz.json`.
- Una respuesta por día; la racha sigue si se juega el día siguiente.
- Muestra un contador hasta la siguiente pregunta (medianoche de Colombia) y un botón para compartir el resultado.

## Modo arcade

- Dura 60 segundos.
- Cada acierto da `100 × multiplicador` y +2 s. El multiplicador sube 1 cada 2 aciertos seguidos, hasta ×5.
- Un error resta 5 s y reinicia el multiplicador.
- Al terminar muestra un rango según el puntaje (0 / 400 / 800 / 1500 / 2500), guarda el récord en `arcadeBest` y suma XP.

## Respaldo y restauración

- **Respaldar:** «Copiar código de respaldo» genera un Base64 del estado en JSON. Sirve para pasar el progreso a otro navegador o dispositivo.
- **Restaurar:** abre un `<dialog>` donde pegar el código.
  - Valida el código: máximo 40 000 caracteres, decodificado y saneado.
  - Muestra una vista previa: «Vas a cargar: nivel X · N XP · M insignias».
  - Permite **deshacer**.
- El pasaporte no tiene botón para reiniciarse. Para empezar de cero, se borran los datos del sitio en el navegador. El roadmap sí tiene su propio «Reiniciar mi progreso del roadmap».

## Secretos (easter eggs)

Cada secreto tiene una alternativa accesible por teclado o desde la paleta.

| Secreto | Cómo se activa | Qué hace |
|---|---|---|
| Terminal | Tecla `` ` ``, o «Abrir terminal» en la paleta | Comandos: `help`, `whoami`, `eventos`, `charlas`, `ls`, `cd <sección>`, `aws`, `ping`, `date`, `callsign <nombre>`, `neofetch`, `reto`, `tema`, `salsa`, `sudo …`, `clear`, `exit` |
| Modo salsa | Konami (↑↑↓↓←→←→BA), «¿Te atreves? Modo salsa» en la paleta o `salsa` en la terminal | Confeti, la interfaz baila 8 s y suena una clave 3-2 sintetizada. Escape lo cierra. Con movimiento reducido no hay baile ni sonido |
| Astronauta | Tocar el logo 5 veces en 4 s | El logo sale flotando: se puede arrastrar, lanzar y tocar para que salude. Escape lo devuelve al nav |
| Red del Valle | Clic o toque en la red del hero, o «Enviar paquete» | Paquetes entre municipios; a los 10 da XP |

## Cómo extenderlo

**Nueva acción:**
1. Añade el id a `ActionId` y su entrada en `ACTIONS` (`xp`, `label` en pasado, `howTo` en imperativo y `once` si aplica) en `src/lib/passport.ts`.
2. Dispárala:
   - con `data-award="mi_accion"` (y `data-award-key` si es por elemento) en un enlace o botón, sin JS extra;
   - o con `award('mi_accion', clave)` desde un script.
3. Si es secreta, añádela al filtro de `ways` en `src/pages/pasaporte/index.astro` para que no aparezca en «Cómo ganar XP».

**Nueva insignia:** añade a `BADGES` un objeto con `id`, `name`, `hint`, `earned`, `tone` (`cane` | `signal` | `accent` | `lilac` | `coral`), `glyph` y `test(state)`. Los ids de insignia y de acción son parte del estado guardado: **no los renombres**.

**Nuevo nivel:** añade a `LEVELS` un objeto ordenado por `min`. La escalera y el HUD lo toman solos.

Después corre `pnpm test` y prueba en `/pasaporte/` con un estado vacío y con uno avanzado (puedes pegar un código de respaldo).
