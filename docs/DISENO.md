# Sistema de diseño: «Mission Control Pacífico»

La dirección visual del sitio y las reglas para mantenerla. Si un cambio visual contradice este documento, se actualiza primero el documento y después el código. La fuente de verdad de los valores es `src/styles/global.css`; esta guía explica el porqué.

## Concepto

Un centro de control nocturno de una región que construye en la nube: **oscuro, preciso, técnico y cálido**. Es futurista por la estructura y el movimiento (grillas, datos vivos, transiciones fluidas), no por acumular efectos. El toque local llega por el color, sin clichés folclóricos: el verde de la caña, el naranja del atardecer caleño y el lila del hexágono del logo del UG.

Palabras clave: preciso · luminoso · técnico · humano · regional.

## Principios

1. **Contenido primero.** El efecto acompaña; nunca compite con leer o encontrar una charla.
2. **Un momento llamativo por página.** El hero del home tiene la red viva del Valle y el resto es calma.
3. **Oscuro primero, claro impecable.** Los dos temas son de primera clase y todos los pares de texto cumplen AA en ambos.
4. **Accesible por defecto.** Si un efecto rompe el contraste, el teclado o el movimiento reducido, se elimina.
5. **Solo datos reales.** Nada de contadores inventados, asistentes ficticios ni testimonios. Una cifra solo aparece si sale del contenido.

## Color

Los tokens viven en `:root` (oscuro) y `:root[data-theme='light']`, y se exponen a Tailwind con `@theme`.

| Token | Oscuro | Claro | Uso |
|---|---|---|---|
| `--bg` | `#070A12` | `#F4F6FB` | Fondo base |
| `--bg-elevated` | `#0D1220` | `#FFFFFF` | Tarjetas, nav, diálogos |
| `--bg-sunken` | `#131A2C` | `#E9EDF5` | Chips, campos, zonas hundidas |
| `--surface-glass` | `rgb(13 18 32 / .72)` | `rgb(255 255 255 / .78)` | Solo nav, pestañas y overlays |
| `--border` / `--border-strong` | slate 14 % / 28 % | slate 10 % / 20 % | Bordes de 1 px |
| `--text` | `#E8ECF4` | `#0B1020` | Texto principal |
| `--text-muted` | `#9AA4B8` | `#4A5568` | Texto secundario (AA sobre `--bg-elevated`) |
| `--accent` | `#FF9F1C` | `#A34A06` | Atardecer caleño: CTAs y foco |
| `--accent-ink` | `#070A12` | `#FFFFFF` | Texto sobre `--accent` |
| `--signal` | `#38E1FF` | `#00708F` | Señal: enlaces, datos, brillo |
| `--cane` | `#7CF5A8` | `#187A43` | Verde caña: éxito, XP, nivel 100 |
| `--lilac` | `#B79CFF` | `#6D3FD9` | Lila del hexágono del UG: insignias |
| `--coral` | `#FF6B81` | `#C2334B` | Errores, nivel 400 |

Reglas:
- El neón va solo en texto corto (titulares, etiquetas, íconos); el cuerpo siempre usa `--text` o `--text-muted`.
- **Niveles de las charlas:** 100 Introductorio `--cane` · 200 Intermedio `--signal` · 300 Avanzado `--accent` · 400 Experto `--coral` (clase `.level[data-level]`).
- En claro, los acentos son versiones oscurecidas para mantener el contraste. Sobre un fondo de acento, el texto va en `--accent-ink`, o en blanco en las insignias del tema claro.
- **Si añades un color, mide el contraste en los dos temas:** al menos 4,5:1 para texto y 3:1 para íconos y bordes que dan información.

## Tipografía

| Rol | Familia | Uso |
|---|---|---|
| Display | **Unbounded** (variable) | Titulares, números grandes, nombre del nivel |
| Texto | **Geist** (variable) | Cuerpo e interfaz |
| Mono | **JetBrains Mono** (variable) | Metadatos, fechas, XP, tags, terminal |

- Son self-hosted con `@fontsource-variable` (subset latin) y `font-display: swap`. Unbounded y Geist se precargan.
- La escala es fluida con `clamp()`, de `--text-xs` a `--text-5xl` (véanse los valores en `@theme`).
- Cuerpo con interlineado 1.6 y medida máxima de 68ch (`--measure`). Los titulares usan `text-wrap: balance`.
- En móvil, guiones solo en palabras muy largas (`hyphenate-limit-chars: 12 6 5`). Los títulos de tarjeta no se cortan con guion.

## Espacio, radios y profundidad

- La base es de 4 px: 4, 8, 12, 16, 24, 32, 48, 64, 96 y 128.
- Radios: `--radius-sm` 6 px (campos, chips cuadrados) · `--radius-md` 12 px (tarjetas) · `--radius-lg` 20 px (paneles) · 999 px (píldoras).
- **No hay sombras grises.** La profundidad se logra con un borde de 1 px más un brillo sutil del acento al hover (`--glow-signal`, `--glow-accent`).
- El nav fijo mide `--nav-h` (64 px). El `scroll-padding-top` lo compensa, y en el roadmap compensa también las pestañas fijas.

## Motivo: el hexágono

El hexágono del logo es la forma de la marca. Aparece en el HUD del pasaporte, las insignias, los nodos de la red del hero, los marcadores de lista, el botón de play y el confeti.

- Clase `.hex`: `clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%)`.
- **Ojo:** `clip-path` recorta `box-shadow` y bordes. Los hexágonos con borde se dibujan en SVG (como el HUD) o por capas, y el brillo va con `filter: drop-shadow` en el elemento.

## Fondos y efectos firma (con mesura)

| Efecto | Dónde | Regla |
|---|---|---|
| Grilla de coordenadas (`.grid-bg`) | Hero, marcadores de posición de las charlas | Líneas de 1 px con `--grid-line`, desvanecidas con máscara |
| Aurora | Solo en el hero | Blobs con desenfoque y animación lenta (26 s). Se pausa con la red y no se anima con movimiento reducido |
| Vidrio (`.glass`) | Nav, pestañas, diálogos | `backdrop-filter: blur(16px)`, nunca sobre párrafos |
| Grano (`.grain`) | Fondo general | Ruido SVG con `--noise-opacity` (3,5 % en oscuro y 2 % en claro) |
| Tipografía cinética | Solo el H1 del home | Revelado por palabra |
| Spotlight (`.spot`) | Tarjetas | Brillo que sigue al puntero |
| Red del Valle | Hero | Canvas con 12 municipios; ver [ARQUITECTURA.md § 6](ARQUITECTURA.md#6-código-de-navegador) |

## Movimiento

- Duraciones: `--dur-micro` 120 ms · `--dur-state` 200 ms (hover, estado) · `--dur-enter` 400 ms · `--dur-page` 600 ms.
- Easing: `--ease-out` `cubic-bezier(0.22, 1, 0.36, 1)` para todo; `--ease-spring` solo para pequeños rebotes (toasts, insignias).
- Animar solo `transform` y `opacity`. Si necesitas brillo, déjalo fijo y anima la escala.
- View Transitions entre páginas: la miniatura y el título de una charla viajan del listado al detalle.
- Revelado al hacer scroll (`.reveal`): opacidad y unos pocos px de desplazamiento, una sola vez.
- **`prefers-reduced-motion: reduce`:** las animaciones y transiciones duran 0,01 ms y sin retrasos. No hay aurora, revelado, baile de salsa ni sonido. El canvas dibuja un solo cuadro y las animaciones WAAPI se omiten.
- Toda animación continua tiene cómo detenerse: la red del hero tiene el botón «Pausar animación» y se pausa sola fuera de pantalla.

## Componentes

| Componente | Archivo | Notas |
|---|---|---|
| Botones `.btn`, `.btn-primary`, `.btn-ghost`, `.btn-sm` | `global.css` | Primario en `--accent`. Mínimo 44 px de alto en pantallas táctiles |
| Chip `.chip` | `global.css` | Filtros y tags. El activo (`aria-pressed` / `aria-current`) se invierte y gana al hover. Área táctil ampliada con `::after` |
| Nivel `.level` | `global.css` | Color por nivel (100–400) |
| Panel `.panel`, `.glass` | `global.css` | Superficies elevadas |
| TalkCard / TalkPlaceholder | `components/content/` | Tamaños `lg`, `md` y `row`. Sin video, un marcador de posición con la grilla y el color del nivel |
| LiteYouTube | `components/content/` | Miniatura con `<picture>`. El iframe nocookie solo se carga al dar play |
| EventCard | `components/content/` | Próximo o pasado, con «Agregar al calendario» (`.ics`) |
| DailyQuiz | `components/game/` | Reto del día; esqueleto con altura reservada |
| PassportTeaser | `components/game/` | Resumen del pasaporte en el home |
| Nav + HUD | `components/layout/Nav.astro` | Hexágono SVG con nivel y anillo de progreso; menú móvil como diálogo |
| CommandPalette / Terminal | `components/overlays/` | `<dialog>` modales |
| EmptyState | `components/ui/` | Estados vacíos que invitan a actuar |
| Toasts, subida de nivel, confeti | `styles/overlays.css` | En la capa superior (`popover`) |

Cada componente interactivo necesita los estados default, hover, `:focus-visible`, activo y deshabilitado, en los dos temas.

## Accesibilidad (obligatorio)

- **Foco:** siempre visible con `:focus-visible` y un contorno de 2 px. Nada queda oculto bajo barras fijas (WCAG 2.4.11).
- **Teclado:** todo se puede usar sin ratón. Cada interacción oculta tiene una alternativa: la red del hero se maneja con «Enviar paquete», el modo salsa se activa desde la paleta y la terminal tiene comando para cada cosa.
- **Pantallas táctiles:** objetivos de al menos 44 × 44 px (`@media (pointer: coarse)`).
- **Lectores de pantalla:**
  - las regiones vivas anuncian solo lo útil (veredictos, resultados), nunca un contador cada segundo;
  - los glifos decorativos llevan `aria-hidden`;
  - `aria-current` siempre con valor (`page`, `step`, `true`).
- **Contraste:** AA en los dos temas, verificado con axe-core (WCAG 2.2 AA, 0 violaciones en 12 páginas).
- **Movimiento:** se respeta `prefers-reduced-motion` y hay un botón de pausa para lo continuo.
- **Validación:** `pnpm test` (html-validate) y la skill de reglas de UI `.claude/skills/web-design-guidelines` para auditar cambios visuales.

## Voz y microcopy

- Español de Colombia, tuteo, frases cortas y verbos simples.
- Un botón dice exactamente lo que pasa al usarlo: «Únete en Meetup», «Agregar al calendario», «Propón una corrección». La misma acción se llama igual en todo el sitio.
- Los toasts cuentan lo que hiciste, en pasado («Viste una charla», «Insignia desbloqueada: Maratón. Viste 8 charlas grabadas»). La lista «Cómo ganar XP» va en imperativo («Mira una charla»).
- Los errores explican qué pasó y cómo seguir, sin disculparse. Los estados vacíos invitan a actuar.
- Honestidad: el sitio aclara que es una comunidad independiente, no un sitio oficial de AWS. Nada se atribuye a «la comunidad» si no lo hizo la comunidad.

## Antipatrones

Inter o Roboto · degradados morado-rosa · vidrio sobre párrafos · carruseles automáticos · contadores «0+» · cifras sin fuente · íconos genéricos o fotos de stock de «gente con laptop» · etiquetas en MAYÚSCULAS sobre cada titular · animar `filter` o `box-shadow` en bucle · sombras grises.

## Antes de mergear un cambio visual

- [ ] Se ve bien en los dos temas, a 390 px y a 1280 px, y en una pantalla baja (iPhone SE).
- [ ] Contraste AA, foco visible, objetivos táctiles de 44 px.
- [ ] Funciona con teclado y con `prefers-reduced-motion`.
- [ ] Sin desbordamiento horizontal y sin CLS (las imágenes llevan `width` y `height`).
- [ ] `pnpm test` en verde; JS de la página por debajo de 50 KB gzip.
- [ ] Si cambió un token o un patrón, este documento está actualizado.
