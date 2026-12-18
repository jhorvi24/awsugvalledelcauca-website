# AWS User Group Valle del Cauca — sitio web

Hub de la comunidad AWS User Group Valle del Cauca (Cali, Colombia): <https://ugvalledelcauca.com>.

Es un sitio estático hecho con Astro, servido desde S3 privado + CloudFront y desplegado con GitHub Actions vía OIDC. No usa backend ni base de datos propios.

> Comunidad independiente, sin ánimo de lucro y organizada por voluntarios. No es un sitio oficial de Amazon Web Services.

## Funcionalidades

- **Archivo de charlas** (`/charlas/`): video lite de YouTube, slides, repo, speaker, nivel 100–400, tags, búsqueda con Pagefind y comentarios con giscus.
- **Eventos** (`/eventos/`): próximos meetups desde el feed iCal de Meetup. Se renderizan en el build, así que no hay loader eterno.
- **Roadmap interactivo** (`/roadmap/`): rutas de certificación conectadas con cursos y charlas propias.
- **Cursos** (`/cursos/`): curados, con filtros de costo, nivel e idioma, y revisión semanal de enlaces.
- **Reto diario y modo arcade** (`/reto/`): 90 preguntas de AWS. Una pregunta al día, igual para todas las personas y con racha, y un arcade de 60 s con multiplicador.
- **Pasaporte Cloud** (`/pasaporte/`): XP, 6 niveles y 16 insignias por ver charlas, jugar, avanzar en el roadmap y conectar con la comunidad. Se guarda solo en `localStorage` (sin cuentas ni servidor), con respaldo por código. Ver [docs/PASAPORTE.md](docs/PASAPORTE.md).
- **Red viva del Valle** en el home: 12 municipios conectados con Cali. Se le pueden enviar paquetes y pausar.
- **Paleta ⌘K**: navegación, búsqueda completa (Pagefind) y comandos.
- **Terminal secreta** (`` ` ``), **modo salsa** (código Konami o desde la paleta) y **astronauta** (5 toques al logo). Cada secreto tiene una alternativa accesible.
- **Comunidad** (`/comunidad/`): GitHub Discussions moderadas + giscus, propuesta de charlas y código de conducta.
- **Tema claro y oscuro** (AA en ambos), View Transitions entre páginas y respeto por `prefers-reduced-motion`.
- SEO: Open Graph, canonical, JSON-LD, `sitemap-index.xml`, `rss.xml`, `llms.txt`.
- **Video de presentación** en motion graphics (`promo/`).

## Desarrollo

Requisitos: Node 22 y pnpm 10 (`corepack enable` toma la versión de `packageManager`).

```bash
pnpm install
pnpm dev        # http://localhost:4321
pnpm check      # astro check: tipos y esquemas de contenido
pnpm build      # astro build + pagefind → dist/
pnpm preview    # sirve dist/ como en producción
pnpm test       # gate completo: contenido + check + build + html-validate + CSP
node scripts/fetch-events.mjs   # refresca src/data/events.json desde Meetup
```

Variables opcionales en `.env` (ignorado por git): `GITHUB_DISCUSSIONS_TOKEN` y `PUBLIC_GISCUS_*`. Ver [docs/COMMUNITY_SETUP.md](docs/COMMUNITY_SETUP.md). Sin ellas el sitio funciona igual.

## Estructura

```
src/
  content/talks/      # una charla = un .md
  content.config.ts   # esquemas Zod (talks, speakers, courses)
  data/               # speakers.yaml, courses.yaml, roadmap.yaml, quiz.json, events.json
  pages/ layouts/ components/ lib/ scripts/ styles/
public/               # archivos estáticos (assets/, favicon…)
scripts/fetch-events.mjs
terraform/            # solo infraestructura (S3, CloudFront, ACM, OIDC)
.github/workflows/    # ci.yml, deploy.yml, links-cursos.yml
docs/                 # AUDIT, DEPLOY, COMMUNITY_SETUP, CONTENIDO
```

## Arquitectura

```
                  GitHub (repo + Discussions)
                        │ push a main / cron 6 h
                        ▼
        GitHub Actions: build + html-validate ──OIDC──▶ IAM role
                        │ s3 sync + invalidación
                        ▼
Usuario ──▶ CloudFront ──OAC──▶ S3 privado (versionado)
            ├─ CloudFront Function: /x/ → /x/index.html, www → apex
            ├─ Response headers: HSTS, CSP (Report-Only, sin unsafe-inline en scripts), COOP, nosniff…
            └─ ACM (dominio propio, us-east-1)
```

- **Terraform** gestiona solo la infraestructura. **GitHub Actions** gestiona solo el contenido. Así nunca se pisan.
- La infra se mantiene en Terraform, no en CDK: ya está en producción con state. Ver [docs/AUDIT.md](docs/AUDIT.md).

## Flujo de trabajo

```
rama ──▶ Pull Request ──▶ CI (ci.yml) ──▶ merge a main ──▶ Deploy (deploy.yml)
```

| Workflow | Cuándo | Qué hace |
|---|---|---|
| `ci.yml` | PR a `main` y push a otras ramas | Integridad del contenido, `pnpm check`, build, html-validate, hashes de la CSP, enlaces internos (warning), Lighthouse (informativo), `terraform fmt/validate` (y `plan` solo en PRs, si hay rol). **No despliega** |
| `deploy.yml` | Push a `main` (sitio), cada 6 h y manual | Eventos de Meetup → build → validación → sync a S3 con Cache-Control por tipo → invalidación de CloudFront. Si el contenido no cambió (cron), no sube ni invalida |
| `links-cursos.yml` | Lunes, y manual | Revisa enlaces de `courses.yaml` con lychee y abre o cierra un issue |

Convenciones: Conventional Commits (`feat:`, `fix:`, `docs:`…). Un merge a `main` va a producción (environment `production`). CODEOWNERS exige revisión para `/.github/` y `/terraform/`. Las actions están fijadas por SHA y Dependabot las mantiene (junto con npm y Terraform).

## Secrets y variables

| Nombre | Tipo | Requerido |
|---|---|---|
| `AWS_ROLE_ARN` | secret | Sí: `terraform output -raw github_actions_role_arn` |
| `CLOUDFRONT_DISTRIBUTION_ID` | secret | Sí: `terraform output -raw cloudfront_distribution_id` |
| `GITHUB_DISCUSSIONS_TOKEN` | secret | No: solo lectura de Discussions |
| `AWS_PLAN_ROLE_ARN` | secret | No: `terraform plan` en PRs |
| `PUBLIC_GISCUS_REPO`, `PUBLIC_GISCUS_REPO_ID`, `PUBLIC_GISCUS_CATEGORY`, `PUBLIC_GISCUS_CATEGORY_ID` | variables | No |

## Infraestructura

```bash
cd terraform
cp terraform.tfvars.example terraform.tfvars   # bucket_name, domain_name, github_repository
terraform init
terraform fmt -recursive && terraform validate
terraform plan
terraform apply
```

El state es local (hay un backend S3 comentado en `main.tf`). No commitees `terraform.tfvars` ni el state. Antes de cada commit corre `pre-commit run --all-files`: check-yaml, gitleaks, terraform fmt y trivy (HIGH/CRITICAL; excepciones justificadas en `.trivyignore.yaml`).

Primer despliegue de la v2, rollback y CSP: [docs/DEPLOY.md](docs/DEPLOY.md).

## Costos

Menos de USD 1/mes con el tráfico de un UG local: S3 cuesta unos centavos y CloudFront, CloudFront Functions, ACM e invalidaciones caben en el free tier. GitHub Actions, Discussions, giscus, Pagefind y GoatCounter cuestan USD 0. Detalle en [docs/DEPLOY.md](docs/DEPLOY.md#costos-tráfico-de-un-ug-local).

## Documentación

| Documento | Para qué |
|---|---|
| [docs/GUIA-PASO-A-PASO.md](docs/GUIA-PASO-A-PASO.md) | **Empieza aquí.** Del entorno local a producción, rollback, mantenimiento y problemas frecuentes |
| [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md) | Cómo está construido: infraestructura, páginas, flujo de datos, código del navegador, seguridad, rendimiento y decisiones |
| [docs/DISENO.md](docs/DISENO.md) | Sistema de diseño «Mission Control Pacífico»: color, tipografía, hexágono, movimiento, componentes, accesibilidad y voz |
| [docs/PASAPORTE.md](docs/PASAPORTE.md) | Gamificación: niveles, acciones y XP, insignias, reto, arcade, secretos y cómo extenderlo |
| [docs/CONTENIDO.md](docs/CONTENIDO.md) | Publicar una charla en 5 minutos, speakers, cursos, roadmap y reto |
| [docs/COMMUNITY_SETUP.md](docs/COMMUNITY_SETUP.md) | Activar Discussions, giscus, el token, los hilos iniciales y la moderación |
| [docs/DEPLOY.md](docs/DEPLOY.md) | Pipeline, primer despliegue, CSP, rollback, costos y riesgos |
| [docs/AGENTES.md](docs/AGENTES.md) | Trabajar con Claude Code y subagentes: reglas y plantillas para repetir las auditorías |
| [docs/AUDITORIAS.md](docs/AUDITORIAS.md) | Historial de auditorías de la v2: qué se corrigió y qué queda pendiente |
| [docs/AUDIT.md](docs/AUDIT.md) | Auditoría del sitio anterior (v1) y decisiones de stack |
| [promo/README.md](promo/README.md) | Regenerar el video de presentación |
| [CLAUDE.md](CLAUDE.md) | Contexto para agentes de IA que trabajan en el repo |

## Licencia

MIT. Hecho por la comunidad AWS User Group Valle del Cauca.
