# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Qué es

Sitio de la comunidad **AWS User Group Valle del Cauca** (Cali, Colombia). Es estático y se genera con **Astro + Tailwind v4 + TypeScript (strict)**. Se sirve desde S3 privado detrás de CloudFront (OAC). Todo el contenido y la UI están en español (es-CO).

El objetivo de producto es construir comunidad mediante un **Pasaporte Cloud** gamificado: XP, niveles, insignias, reto diario, arcade y progreso en el roadmap. Todo vive en `localStorage`, sin cuentas ni backend.

`claude/` (sin versionar) guarda el plan original (`PLAYBOOK-ugvalledelcauca.md` y el `DESIGN.md` de partida). La versión vigente del diseño está en `docs/DISENO.md`. La infraestructura **sigue en Terraform**; la migración a CDK que proponía el plan no se hizo.

Documentación: `docs/GUIA-PASO-A-PASO.md` (empieza aquí), `docs/ARQUITECTURA.md`, `docs/DISENO.md`, `docs/PASAPORTE.md`, `docs/AGENTES.md` (reglas para agentes y plantillas de auditoría) y `docs/AUDITORIAS.md` (historial y pendientes).

## Comandos

Requisitos: Node 22 y pnpm 10.

```bash
pnpm install
pnpm dev                 # http://localhost:4321
pnpm build               # astro build + pagefind --site dist (la búsqueda solo funciona tras el build)
pnpm preview             # sirve dist/
pnpm check               # astro check (tipos y diagnósticos de .astro)
pnpm test                # contenido + check + build + html-validate + CSP (es el gate de CI y deploy)
pnpm validate:csp        # todo <script> inline de dist/ debe tener su hash en la CSP de terraform/main.tf
node scripts/validate-content.mjs   # integridad cruzada: speakers referenciados, slugs, quiz, roadmap
node scripts/fetch-events.mjs       # regenera src/data/events.json desde el iCal de Meetup
node scripts/generate-social.mjs    # regenera og-default.png, apple-touch-icon.png y favicon (usa sharp)

# Infraestructura
cd terraform && terraform fmt -recursive && terraform init -backend=false && terraform validate
pre-commit run --all-files
```

Las reglas de html-validate están en `.htmlvalidate.json`. Los errores rompen el deploy y los warnings no.

## Arquitectura

**Contenido como datos** (`src/content.config.ts`, Zod con mensajes en español):
- `src/content/talks/*.md`: una charla por archivo. `speakers` referencia ids de `src/data/speakers.yaml`. Si tiene `youtubeId` se muestra el video; si no, `TalkPlaceholder`. El slug es el nombre del archivo.
- `src/data/speakers.yaml`: con `consentPublish: false` solo se muestran nombre, cargo y empresa, y no se genera página de perfil. No lo cambies sin consentimiento explícito de la persona.
- `src/data/courses.yaml`, `roadmap.yaml` y `quiz.json`. Los dos últimos no son colecciones: se leen con `fs` desde `src/lib/content.ts` y `src/pages/quiz.json.ts`.
- `src/data/events.json`: lo genera `fetch-events.mjs`, que conserva los fail-safes de v1. `src/lib/events.ts` separa próximos y pasados, genera el ICS y formatea fechas en America/Bogota.
- Pasos para añadir contenido: `docs/CONTENIDO.md`.

**Pasaporte (gamificación):**
- `src/lib/passport.ts` es la fuente de verdad pura. Define `LEVELS`, `ACTIONS` (XP por acción, con `once` para las que dan XP una sola vez), `BADGES` y `PassportState`.
- `src/scripts/passport-store.ts` es la capa del navegador. Incluye `award(action, key)`, `updatePassport` (recalcula insignias y detecta subidas de nivel), toasts, confeti y `onPassportChange`.
- Clave de almacenamiento: `ugv:passport:v1`. Si cambias la forma del estado, migra en `getPassport` en vez de romper el progreso de la gente.
- Cualquier enlace o botón con `data-award="<accion>"` suma XP al hacer clic, mediante delegación en `app.ts`.

**Scripts globales** (`src/scripts/app.ts`, cargado por `BaseLayout`):
- HUD del nav, tema claro/oscuro (`ugv:theme`, aplicado sin flash por un script inline en `<head>`), menú móvil, spotlight `.spot` y reveals.
- Atajos: ⌘K o `/` abren la paleta (`palette.ts`, que usa `/search-index.json` más Pagefind); la tecla `` ` `` abre la terminal (`terminal.ts`); Konami activa el modo salsa (`salsa.ts`).
- La paleta y la terminal se cargan con import dinámico.
- El hero usa un canvas propio (`hero-network.ts`). Respeta `prefers-reduced-motion` y se pausa cuando sale de pantalla.

**Diseño:**
- Sistema completo en `docs/DISENO.md`. Tokens en `src/styles/global.css` (`:root` oscuro, `[data-theme='light']`), mapeados a Tailwind con `@theme`. Todos los pares de texto cumplen AA; si añades un color, verifica el contraste en ambos temas.
- Motivo visual: el hexágono del logo (`.hex`). Un `clip-path` recorta `box-shadow` y bordes, así que los hexágonos con borde se dibujan en SVG o por capas.
- Tipografías self-hosted con `@fontsource-variable`: Unbounded (display), Geist (texto) y JetBrains Mono.
- Navegación con View Transitions nativas entre documentos. Los filtros de `/charlas/` y `/cursos/` sincronizan la URL e ignoran parámetros ajenos.

**Comunidad:** `/comunidad/` lista GitHub Discussions en build si existe `GITHUB_DISCUSSIONS_TOKEN` (`src/lib/github-discussions.ts`). Giscus se activa con las variables `PUBLIC_GISCUS_*`. Sin ellas, las dos funciones muestran un estado vacío con enlace. Configuración en `docs/COMMUNITY_SETUP.md`.

**Infra y deploy** (detalle en `docs/DEPLOY.md`):
- `terraform/` gestiona solo la infraestructura: S3, CloudFront con OAC, una CloudFront Function (`terraform/functions/url-rewrite.js`) que reescribe `/ruta/` a `/ruta/index.html` y redirige www al apex, 404 personalizado, headers de seguridad con CSP en Report-Only, y el rol OIDC.
- **Cualquier cambio de rutas depende de esa función:** sin `terraform apply`, las URLs de directorio devuelven 403 o 404.
- `.github/workflows/deploy.yml` gestiona solo el contenido. Tiene un job `build` (fetch-events, `pnpm build`, html-validate, artefacto) y un job `deploy` (sync ordenado con cache `immutable` para `/_astro/*`, `--delete` al final, invalidación).
- `ci.yml` valida los PRs: check, build, html-validate, enlaces, Lighthouse informativo y Terraform. `links-cursos.yml` revisa cada semana los enlaces de cursos y abre un issue si alguno falla.

**Cloud Quest (legacy, apagado):** el JS está en `legacy/cloud-quest/`, la Lambda en `lambda/register/` y el Terraform en `terraform/cloud-quest.tf.disabled`. Para reactivarlo habría que convertirlo en una página Astro.

## Convenciones

- Trabaja en una rama y abre un PR a `main`. Un merge a `main` despliega a producción. No hagas push ni abras PRs sin aprobación, nunca fusiones, y no ejecutes `terraform plan`/`apply` contra AWS (ver `docs/AGENTES.md`).
- Commits con Conventional Commits.
- Usa solo números reales: no inventes contadores, asistentes ni testimonios. El sitio aclara que es una comunidad independiente y no un sitio oficial de AWS.
- Accesibilidad: foco visible, `prefers-reduced-motion` y cada interacción oculta con alternativa accesible por teclado.
- Presupuesto de JS por página: menos de 50 KB gzip. Hoy ronda los 10 a 15 KB.
- No commitees `terraform.tfvars`, el state, `.env` ni imágenes de más de 500 KB (lo bloquea pre-commit).
- `.claude/skills/web-design-guidelines` contiene las reglas de UI de Vercel para auditar cambios visuales.
