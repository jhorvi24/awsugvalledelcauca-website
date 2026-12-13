# Auditorías de la v2

Historial de las auditorías de diseño, seguridad y rendimiento que se hicieron sobre la v2, qué se corrigió y qué queda pendiente. La auditoría del sitio anterior (v1), con las decisiones de stack, está en [AUDIT.md](AUDIT.md). Cómo repetirlas: [AGENTES.md § Repetir las auditorías](AGENTES.md#repetir-las-auditorías).

## Ronda 1 (diciembre de 2026)

Fueron tres subagentes en paralelo. Encontraron **15 hallazgos de seguridad, 28 de diseño y 14 de rendimiento**.

### Fase 0: crítico (commit `39a8256`)

- **XSS en el pasaporte:** `sanitizePassport()` al leer `localStorage` y al importar; `cleanCallsign()`; escape en la terminal.
- **Restaurar el pasaporte:** de `prompt()` a un `<dialog>` con validación, vista previa y deshacer.
- **JSON en `<script>`** (JSON-LD y roadmap) con `<` escapado.
- **Datos de Meetup:** texto plano (`plain()`) y URLs solo de meetup.com (`safeMeetupUrl()`).
- **Cifras reales:** «charlas grabadas» calculado del contenido; se quitaron afirmaciones sin respaldo.
- **Móvil:** búsqueda visible en el nav y en el menú; el menú deja el resto de la página `inert` y se cierra con Escape.
- **Deploy:** documentado cómo limitar el environment `production` a `main`.

### Fase 1: rendimiento, cadena de suministro y pulido (commit `c646263`)

- Miniaturas de YouTube en WebP con `srcset`.
- El canvas del hero arranca en idle, se pausa fuera de pantalla y va a 30 fps en pantallas táctiles.
- Esqueleto del reto con altura reservada (CLS 0).
- Deploy con hash de `dist/`: el cron sin cambios no sube ni invalida. Caché `immutable` para los archivos con hash de Pagefind.
- Actions fijadas por SHA y Dependabot. html-validate y linkinator como dependencias de desarrollo.
- Permisos del CI por job, y `terraform plan` solo en PRs.
- GoatCounter self-hosted y `gc.zgo.at` fuera de la CSP.
- Bucket con `force_destroy = false` y `prevent_destroy`, y header COOP.
- Accesibilidad:
  - movimiento reducido sin retrasos;
  - toasts en la capa superior;
  - el arcade anuncia solo los veredictos.
- Interfaz y textos:
  - tags legibles con tildes y `theme-color` por tema;
  - CTA único «Únete en Meetup»;
  - «Cómo ganar XP» en imperativo.

## Ronda 2 (diciembre de 2026)

Encontró **18 hallazgos de diseño, 7 de rendimiento y 12 de seguridad**. Ninguno crítico.

| Medición | Resultado |
|---|---|
| axe-core, WCAG 2.2 AA (12 páginas × 2 temas × escritorio/móvil, también con estados poblados) | 0 violaciones |
| Lighthouse escritorio (mediana de 3) | 100 en todas las páginas |
| Lighthouse móvil (Moto G, 4G lento, CPU 4x) | 96 a 99 |
| CLS / TBT | 0 / 0 |
| JS por página (gzip) | 8,3 a 13,9 KB |
| Fuzzing del pasaporte (HTML, `__proto__`, tipos inválidos) | Nada se ejecutó; estado saneado |
| CloudFront Function (open redirect, path traversal) | Sólida |

### Fase A: lo que más se nota (commit `86c731c`)

- Hero en móvil: el titular y «Únete en Meetup» caben en la primera pantalla.
- Paleta: extractos de Pagefind en texto plano (sin «&gt;»). Pagefind ignora el pasaporte y el reto, y el modo salsa aparece como comando.
- Reto del día:
  - el contador ya no se anuncia cada segundo;
  - el foco pasa al veredicto;
  - la meta se pinta con `textContent`.
- Toasts coherentes: acción `daily_streak` y texto de logro (`earned`) en cada insignia.
- Subida de nivel, confeti y banner de salsa en la capa superior.
- La miniatura de 1280 px solo en pantallas anchas: unos −475 ms de LCP en móvil.
- Se quitó «escritas por la comunidad» del reto, porque no era cierto.
- Contenido: URLs solo https; `validate-content` en test, CI y deploy.
- `/comunidad/`: solo discusiones de organizadores o con la etiqueta `destacado`.
- `speakers.yaml` sin bios ni enlaces de personas sin consentimiento.
- `Object.hasOwn` en los lookups de la terminal y de `app.ts`.

### Fase B: accesibilidad y pulido (commit `4107a4e`)

- Objetivos táctiles de 44 px; los chips amplían el área con `::after`.
- Hero con «Enviar paquete» y «Pausar animación»; la aurora se pausa con la red.
- Roadmap:
  - `scroll-padding` para que el foco no quede bajo las pestañas;
  - la pestaña activa se ve en móvil;
  - degradado en los bordes de la lista;
  - el faro anima solo `transform`.
- `aria-current` con valor y `aria-pressed` en el botón de tema.
- Menú móvil como diálogo, con la búsqueda primero.
- Terminal: Tab sin trampa, etiqueta accesible y nombres con tildes.
- Toast de bienvenida al pasaporte; la credencial fija solo si cabe en pantalla; glifos de insignias legibles en tema claro.
- XP de visita en `requestIdleCallback`; favicons con caché de 7 días.

### Fase C: seguridad, requiere `terraform apply` (commit `360becb`)

- CSP sin `'unsafe-inline'` en `script-src`: un solo script inline con hash, gracias a `assetsInlineLimit: 0`. Probada en modo bloqueante con 0 violaciones. Sigue en Report-Only hasta verificarla en producción.
- `scripts/check-csp-hashes.mjs` (`pnpm validate:csp`) en test, CI y deploy.
- OIDC con los IDs numéricos del repo y del owner en el `sub`.
- Bucket con `DenyInsecureTransport`; fuera `aws_s3_bucket_website_configuration`.
- `.terraform.lock.hcl` versionado e `init -lockfile=readonly` en el CI.
- `persist-credentials: false`; el job de lychee sin permiso de issues; secretos por `env`; Dependabot para npm y Terraform; fuera los `.pyc`.

### Fase D: pendiente (más esfuerzo, beneficio menor)

| Id | Qué | Beneficio | Esfuerzo |
|---|---|---|---|
| P2-03 | View Transition: asignar `view-transition-name` solo a la tarjeta clicada (en `pageswap` y `pagereveal`) en lugar de a 52 elementos | Unos −127 ms al navegar de `/charlas/` al detalle en móvil | M |
| P2-04 | Fuentes recortadas al eje de pesos 400–700, con `@font-face` propios | −31 KB (−26 %) en la primera visita | M |
| S2-05 | giscus sin `client.js`: montar el iframe `giscus.app/widget` con un script propio | Quita el único JS de terceros en el origen | M |
| S2-06 | State de Terraform en un backend S3 cifrado con lock; rol de plan estrictamente de solo lectura y limitado a `pull_request` | Plan real en los PRs y state fuera de un portátil | M |
| S2-11 | Logs de CloudFront o data events de CloudTrail en el bucket; redirigir `*.cloudfront.net` al dominio | Trazabilidad ante una desfiguración | S |
| D2-15 | HUD compacto con XP visible en pantallas de menos de 560 px | Gamificación más evidente en móvil | S |
| CSP | Pasar de Report-Only a enforce tras una semana con la consola limpia en producción | Protección real ante XSS | S |
| S2-07 | `pnpm.overrides` para `css-what >= 8.1.0` (aviso moderado solo en build) | Limpia `pnpm audit` | S |

## Riesgos aceptados

- **`client.js` de giscus** se ejecuta en el origen. No admite SRI porque no tiene versión. Mitigación futura: S2-05.
- **`'unsafe-inline'` en `style-src`**, por los atributos `style` que genera Astro. No ejecuta código.
- **`'wasm-unsafe-eval'`**: Pagefind lo necesita para su índice en WebAssembly.
- **Las 90 preguntas del reto no tienen revisión comunitaria registrada.** El sitio invita a proponer correcciones en Discussions.
