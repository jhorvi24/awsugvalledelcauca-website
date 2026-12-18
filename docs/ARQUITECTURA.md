# Arquitectura

Cómo está construido el sitio de AWS User Group Valle del Cauca, de la nube al último script del navegador. Para desplegar, ve a [DEPLOY.md](DEPLOY.md). Para publicar contenido, ve a [CONTENIDO.md](CONTENIDO.md).

## 1. Vista general

Es un **sitio estático**: todo el HTML se genera en el build. No hay servidor de aplicación, base de datos ni cuentas de usuario. Lo dinámico (XP, insignias, progreso del roadmap) vive en el navegador de cada persona.

```
                         ┌──────────────────────────── GitHub ────────────────────────────┐
                         │ repo (código + contenido)   Discussions   Actions (CI / deploy) │
                         └──────────────┬──────────────────────┬──────────────┬───────────┘
                                        │ push a main / cron 6 h│ API GraphQL  │ OIDC
                                        ▼                       │ (build)      ▼
   Meetup (iCal) ──fetch-events──▶  build: astro + pagefind ◀───┘        IAM role (deploy)
                                        │ dist/                                │
                                        └────────── s3 sync + invalidación ◀───┘
                                                         ▼
 Visitante ──HTTPS──▶ CloudFront ──OAC──▶ S3 privado (versionado, solo HTTPS)
                      ├─ CloudFront Function: /ruta/ → /ruta/index.html · www → apex (301)
                      ├─ Response headers: HSTS, CSP, COOP, nosniff, Referrer, Permissions
                      ├─ ACM (certificado del dominio, us-east-1)
                      └─ 404 personalizado (404.html de Astro)

 En el navegador: localStorage (pasaporte, tema)  ·  giscus.app (comentarios)  ·  YouTube nocookie
                  ·  i.ytimg.com (miniaturas)  ·  goatcounter.com (analítica sin cookies)
```

**Separación de responsabilidades:** Terraform gestiona solo la infraestructura y GitHub Actions solo el contenido, así que nunca se pisan. Ver [DEPLOY.md](DEPLOY.md).

## 2. Stack

| Capa | Tecnología | Por qué |
|---|---|---|
| Generador | Astro 7 (salida estática, `build.format: directory`) | HTML indexable, JS solo donde hace falta |
| Estilos | Tailwind v4 + CSS propio con tokens (`src/styles/global.css`) | Sistema de diseño en variables; ver [DISENO.md](DISENO.md) |
| Lenguaje | TypeScript estricto | Esquemas de contenido y lógica del pasaporte tipados |
| Contenido | Content collections con Zod (mensajes en español) | Un error en un `.md` rompe el build con un mensaje claro |
| Búsqueda | Pagefind (índice en build, WASM en el cliente) + `search-index.json` | Búsqueda completa sin servidor |
| Fuentes | `@fontsource-variable`: Unbounded, Geist, JetBrains Mono | Self-hosted: sin Google Fonts ni rastreo |
| Íconos | `@lucide/astro` (SVG en build) + `BrandIcon` propio | Sin webfonts de íconos |
| Analítica | GoatCounter, copia local revisada (`public/assets/js/goatcounter.v4.js`) | Sin cookies; el script no se ejecuta desde un tercero |
| Comentarios | giscus (GitHub Discussions) | Gratis, moderado con las herramientas de GitHub |
| Infra | Terraform: S3, CloudFront, ACM, CloudFront Function, IAM OIDC | Ya estaba en producción con state; se mantuvo (ver [AUDIT.md](AUDIT.md)) |
| CI/CD | GitHub Actions con actions fijadas por SHA y Dependabot | Cadena de suministro controlada |

## 3. Estructura del repositorio

```
src/
  content/talks/*.md        una charla por archivo (el slug es el nombre)
  content.config.ts         esquemas Zod: talks, speakers, courses (URLs solo https)
  data/                     speakers.yaml · courses.yaml · roadmap.yaml · quiz.json · events.json
  layouts/BaseLayout.astro  <head>, script anti-flash del tema, Nav, Footer, paleta y terminal
  components/
    layout/                 Nav (HUD del pasaporte, menú móvil), Footer, SEO (OG + JSON-LD)
    content/                TalkCard, TalkPlaceholder, LiteYouTube, EventCard
    game/                   DailyQuiz (reto del día), PassportTeaser
    overlays/               CommandPalette (⌘K), Terminal (`)
    community/              Giscus
    ui/                     BrandIcon, EmptyState
  pages/                    rutas (ver §4) y endpoints: rss.xml, robots.txt, llms.txt,
                            search-index.json, quiz.json, eventos/[slug].ics
  lib/                      lógica pura, usable en build y en cliente
    site.ts                 SITE, LINKS, NAV, VALLE_NODES (ciudades de la red del hero)
    content.ts              consultas de contenido, miniaturas de YouTube, tagLabel
    events.ts               próximos/pasados, ICS, fechas en America/Bogota
    passport.ts             niveles, acciones, insignias, saneamiento del estado
    github-discussions.ts   discusiones recientes (build) con moderación
  scripts/                  código de navegador
    app.ts                  global: HUD, tema, menú, XP por clic, atajos, Konami, logo
    passport-store.ts       estado del pasaporte en localStorage, toasts, confeti
    hero-network.ts         canvas de la red del Valle
    palette.ts · terminal.ts · salsa.ts · spaceman.ts   (import dinámico, bajo demanda)
  styles/global.css · overlays.css
public/                     favicon, og-default.png, assets/ (logo, goatcounter)
scripts/                    fetch-events · validate-content · check-csp-hashes · generate-social
terraform/                  infraestructura (main.tf, github-oidc.tf, functions/url-rewrite.js)
.github/                    workflows (ci, deploy, links-cursos), dependabot, CODEOWNERS
promo/                      video de presentación (motion graphics), ver promo/README.md
docs/                       esta documentación
```

## 4. Páginas

| Ruta | Qué muestra | Datos | JS en el cliente |
|---|---|---|---|
| `/` | Hero con la red del Valle, próximo evento, cifras reales, reto del día, últimas charlas, teaser del roadmap y del pasaporte | events, talks, roadmap | red animada, reto del día |
| `/charlas/` | Archivo con filtros (nivel, año, tema, speaker) sincronizados con la URL | talks, speakers | filtros |
| `/charlas/[slug]/` | Video lite, resumen, recursos, speakers, relacionadas, comentarios | talk + speakers | reproductor, giscus |
| `/speakers/` y `/speakers/[slug]/` | Solo speakers con `consentPublish: true` | speakers | — |
| `/eventos/` | Próximos (en build) y pasados por año, con `.ics` por evento | events.json | — |
| `/cursos/` | Cursos curados con filtros y «guardar» | courses | filtros |
| `/roadmap/` | 22 hitos en rutas de certificación, con progreso | roadmap, talks, courses | progreso, pestañas |
| `/reto/` | Reto del día y modo arcade de 60 s | quiz.json | juego |
| `/pasaporte/` | Credencial, insignias, niveles, respaldo y restauración | — (localStorage) | todo |
| `/comunidad/` | Cómo participar, discusiones recientes (moderadas), proponer charla | Discussions (build) | — |
| `/codigo-de-conducta/`, `404` | Estáticas | — | — |

Todas cargan `app.ts` (unos 8 a 14 KB gzip en total por página; el presupuesto es de 50 KB).

## 5. Flujo de datos y build

```
scripts/fetch-events.mjs  ──▶ src/data/events.json   (iCal de Meetup, saneado; si falla conserva el anterior)
src/content + src/data    ──▶ astro build ──▶ dist/*.html (+ JSON-LD, RSS, sitemap, llms.txt, quiz.json)
GitHub Discussions (token)──▶ /comunidad/ (en build; sin token o si falla → estado vacío)
dist/                     ──▶ pagefind --site dist ──▶ dist/pagefind/ (índice por fragmentos)
```

Validaciones (`pnpm test`, el mismo gate de CI y deploy):

1. `validate:content`: speakers referenciados, slugs, quiz, roadmap, URLs https.
2. `astro check`: tipos y esquemas.
3. `astro build` + Pagefind.
4. `validate:html`: html-validate sobre `dist/` (reglas en `.htmlvalidate.json`).
5. `validate:csp`: todo `<script>` inline de `dist/` debe tener su hash en la CSP de `terraform/main.tf`.

Detalles que importan:
- **Builds deterministas:** el mismo código produce los mismos archivos. El deploy calcula un hash de `dist/` y, si un cron de 6 h no cambió nada, no sube ni invalida.
- **`assetsInlineLimit: 0`** (`astro.config.mjs`): Vite no incrusta scripts ni fuentes en el HTML o el CSS. Eso permite una CSP sin `'unsafe-inline'` en `script-src`.
- **Pagefind** indexa `<main data-pagefind-body>`. Las zonas interactivas (pasaporte, reto, insignias) llevan `data-pagefind-ignore`.

## 6. Código de navegador

`BaseLayout` carga un único módulo, `src/scripts/app.ts`, que conecta todo por **delegación de eventos**:

| Pieza | Cómo funciona |
|---|---|
| Tema | Un script inline en `<head>` aplica `data-theme` antes de pintar (sin parpadeo) y ajusta `theme-color`. `app.ts` lo alterna, lo guarda en `ugv:theme` y emite `theme:change`. |
| XP por clic | Cualquier elemento con `data-award="<acción>"` (y `data-award-key` opcional) suma XP al hacer clic. |
| XP por visita | Al entrar a una sección de `SECTION_PATHS` se otorga `visit` en un momento ocioso (`requestIdleCallback`). |
| HUD | El hexágono del nav muestra nivel y progreso; se actualiza con `onPassportChange`. |
| Menú móvil | Diálogo modal: el resto de la página queda `inert` y se cierra con Escape. |
| Atajos | ⌘K / Ctrl+K / `/` abren la paleta; `` ` `` abre la terminal; Konami activa el modo salsa; 5 toques al logo lanzan el astronauta. |
| Carga diferida | `palette.ts`, `terminal.ts`, `salsa.ts` y `spaceman.ts` se importan solo al usarlos. |

**Hero (`hero-network.ts`):** un canvas dibuja 12 municipios del Valle conectados con Cali como hub. La animación:
- arranca cuando el navegador queda libre;
- se pausa fuera de pantalla, con la pestaña oculta o con el botón «Pausar animación»;
- va a 30 fps en pantallas táctiles;
- con `prefers-reduced-motion` dibuja un solo cuadro.

Tocar la red, o usar el botón «Enviar paquete», manda paquetes entre ciudades.

**Capa superior (top layer):** los toasts, la subida de nivel, el confeti y el banner de salsa usan `popover="manual"`. Así se ven por encima de los `<dialog>` modales (paleta, terminal, restaurar pasaporte).

**View Transitions:** son nativas entre documentos (`@view-transition { navigation: auto }`). Las tarjetas de charla comparten `view-transition-name` con el detalle.

## 7. Pasaporte Cloud

Es la gamificación. La lógica pura está en `src/lib/passport.ts` y la capa del navegador en `src/scripts/passport-store.ts`. Niveles, acciones, insignias y cómo extenderlo: [PASAPORTE.md](PASAPORTE.md).

```
acción (clic, visita, reto…) ──award()──▶ updatePassport() ──▶ localStorage "ugv:passport:v1"
                                              │                      ▲
                                              ├─ recalcula insignias  │ sanitizePassport() al leer
                                              ├─ detecta subida de nivel   y al importar un respaldo
                                              └─ emite cambio ──▶ HUD, toasts, confeti, páginas
```

## 8. Infraestructura

`terraform/` (state local; hay un backend S3 comentado en `main.tf`):

| Recurso | Configuración |
|---|---|
| `aws_s3_bucket.website` | Privado, versionado, `force_destroy = false` + `prevent_destroy`, lifecycle de versiones antiguas (30 días) |
| `aws_s3_bucket_policy` | Solo CloudFront (OAC, por `AWS:SourceArn`) puede leer; `DenyInsecureTransport` rechaza HTTP plano |
| `aws_cloudfront_distribution` | OAC al endpoint REST regional, HTTP/3, `redirect-to-https`, 404 personalizado, comportamientos con caché por tipo |
| `aws_cloudfront_function.url_rewrite` | `terraform/functions/url-rewrite.js`: `/ruta/` y `/ruta` → `/ruta/index.html`; `www` → apex (301) |
| `aws_cloudfront_response_headers_policy.security` | HSTS (1 año, subdominios), nosniff, Referrer-Policy, `X-Frame-Options: DENY`, Permissions-Policy, COOP `same-origin`, CSP (Report-Only) |
| `aws_acm_certificate` | Certificado del dominio en us-east-1 (opcional) |
| `aws_iam_role.github_actions_deploy` | OIDC: el `sub` exige el environment `production` y los **IDs numéricos** del repo y del owner (contra repo-jacking). Permisos: sync al bucket e invalidación de la distribución |

**Caché** (la define el deploy al subir cada archivo):

| Archivos | Cache-Control |
|---|---|
| `/_astro/*` y `pagefind/{fragment,index}/*`, `*.pf_meta` (con hash) | 1 año, `immutable` |
| `/assets/*`, favicons y `og-default.png` | 7 días |
| HTML, XML, JSON, txt y archivos estables de Pagefind | `max-age=0, must-revalidate` |

## 9. Seguridad

| Amenaza | Defensa |
|---|---|
| XSS por contenido o datos externos | Astro escapa por defecto. `set:html` solo con JSON que escapa `<`. Los datos de Meetup se sanean (`plain()`, `safeMeetupUrl()`). Las URLs del contenido solo pueden ser https (Zod + `validate-content`). `innerHTML` solo con texto escapado. |
| Estado manipulado en `localStorage` o en un respaldo importado | `sanitizePassport()`: lista blanca de claves, tipos estrictos, límites de tamaño y formato. Importar está limitado a 40 000 caracteres, muestra vista previa y permite deshacer. |
| Scripts de terceros | GoatCounter servido localmente. CSP con `script-src 'self' 'sha256-…' 'wasm-unsafe-eval' https://giscus.app` (sin `'unsafe-inline'`). Riesgo aceptado: `client.js` de giscus. |
| Clickjacking y ventanas cruzadas | `frame-ancestors 'none'`, `X-Frame-Options: DENY`, COOP `same-origin`. |
| Spam en la portada | `/comunidad/` solo muestra discusiones de organizadores o con la etiqueta `destacado`. |
| Cadena de suministro | Actions fijadas por SHA, Dependabot (actions, npm y Terraform), lockfiles versionados (`pnpm-lock.yaml`, `.terraform.lock.hcl`), pnpm bloquea scripts de instalación, `pre-commit` con gitleaks y trivy. |
| Credenciales de CI | OIDC sin llaves estáticas, permisos por job, `persist-credentials: false`, secretos por `env`, `terraform plan` solo en PRs. |
| Borrado accidental | `prevent_destroy` en el bucket, versionado (rollback) y rol de deploy sin permiso para borrar versiones. |
| Datos personales | Speakers sin consentimiento: solo nombre y cargo; ni bio ni enlaces en el repo. Analítica sin cookies. |

Pendientes y riesgos aceptados: [DEPLOY.md § Riesgos](DEPLOY.md#riesgos-aceptados-y-pendientes).

## 10. Rendimiento

| Métrica (Lighthouse, mediana de 3) | Escritorio | Móvil (4G lento, CPU 4x) |
|---|---|---|
| Puntaje | 100 en todas las páginas | 96 a 99 |
| CLS / TBT | 0 / 0 | 0 / 0 |
| JS por página (gzip) | 8 a 14 KB | 8 a 14 KB |

Técnicas aplicadas:
- Miniaturas de YouTube en WebP con `srcset`. La de 1280 px solo se sirve en pantallas de al menos 1024 px.
- El reproductor se carga solo al dar play.
- Fuentes self-hosted, solo con el subset latin.
- Precarga de las dos fuentes críticas.
- `font-display: swap`.
- Animaciones que solo usan `transform` y `opacity`.
- Canvas con ciclo de vida: se pausa fuera de pantalla.
- Esqueletos con altura reservada, para que no haya saltos de diseño.
- Prefetch al pasar el puntero, que respeta `saveData`.

Pendientes medidos (Fase D en [AUDITORIAS.md](AUDITORIAS.md)): recortar el eje de pesos de las fuentes (−31 KB) y una View Transition con un solo elemento.

## 11. Decisiones

| Decisión | Alternativa descartada | Motivo |
|---|---|---|
| Sitio estático + `localStorage` | Backend con cuentas | Costo 0, sin datos personales que custodiar, sin mantenimiento |
| Terraform | Migrar a CDK | La infra ya estaba en producción con state; migrar no aportaba nada al visitante |
| Eventos desde iCal en build | API GraphQL de Meetup | La API exige Meetup Pro; renderizar en build permite indexar los eventos |
| giscus | Comentarios propios | Gratis, sin backend, moderación de GitHub |
| GoatCounter local | Google Analytics | Sin cookies ni banner; script revisado y servido desde el sitio |
| CSP con hash | `'unsafe-inline'` | Un único script inline estable; el CI falla si aparece otro |
