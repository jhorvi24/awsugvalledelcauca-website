# Guía paso a paso

De cero a producción, y cómo mantener el sitio después. Cada paso enlaza la guía detallada cuando la hay.

| Quiero… | Ve a |
|---|---|
| Levantar el sitio en mi computador | [1. Entorno local](#1-entorno-local) |
| Publicar una charla, un curso o un speaker | [2. Publicar contenido](#2-publicar-contenido) |
| Cambiar código o diseño | [3. Hacer un cambio](#3-hacer-un-cambio-de-código-o-diseño) |
| Llevar un cambio a producción | [4. De la rama a producción](#4-de-la-rama-a-producción) |
| Desplegar la v2 por primera vez | [5. Primer despliegue de la v2](#5-primer-despliegue-de-la-v2) |
| Volver atrás | [6. Rollback](#6-rollback) |
| Saber qué hacer cada semana o cada mes | [7. Mantenimiento](#7-mantenimiento) |

## 1. Entorno local

Requisitos: **Node 22** y **pnpm 10** (`corepack enable` toma la versión de `packageManager`). Para la infraestructura, **Terraform 1.9** o superior, la AWS CLI y `pre-commit`.

```bash
git clone https://github.com/jhorvi24/awsugvalledelcauca-website.git
cd awsugvalledelcauca-website
pnpm install
pnpm dev                 # http://localhost:4321 (con recarga en caliente)
```

| Comando | Para qué |
|---|---|
| `pnpm dev` | Desarrollo. La búsqueda (Pagefind) no funciona aquí: necesita el build |
| `pnpm build` + `pnpm preview` | Ver el sitio como en producción, búsqueda incluida |
| `pnpm test` | El gate completo: contenido, tipos, build, HTML y CSP. **Si pasa aquí, pasa en CI** |
| `pnpm validate:content` | Solo la integridad del contenido (rápido) |
| `node scripts/fetch-events.mjs` | Refrescar `src/data/events.json` desde Meetup |
| `node scripts/generate-social.mjs` | Regenerar `og-default.png`, `apple-touch-icon.png` y el favicon |
| `pre-commit run --all-files` | gitleaks, trivy, terraform fmt y check-yaml antes de commitear |

Variables opcionales en `.env` (no se versiona): `GITHUB_DISCUSSIONS_TOKEN` y `PUBLIC_GISCUS_*`. Sin ellas el sitio funciona y muestra estados vacíos. Ver [COMMUNITY_SETUP.md](COMMUNITY_SETUP.md).

## 2. Publicar contenido

Todo el contenido son archivos de texto en `src/content` y `src/data`. Guía completa en [CONTENIDO.md](CONTENIDO.md).

1. Crea una rama: `git switch -c contenido/charla-mayo`.
2. Edita lo que corresponda:
   - **Charla:** un archivo `src/content/talks/AAAA-MM-slug.md`. Si tiene `youtubeId`, se muestra el video.
   - **Speaker:** `src/data/speakers.yaml`. **`consentPublish: true` solo con consentimiento explícito de la persona.** Sin él, solo se muestran nombre, cargo y empresa, y en el repo no se guardan bio ni enlaces.
   - **Curso:** `src/data/courses.yaml` (URL https).
   - **Hito del roadmap:** `src/data/roadmap.yaml`.
   - **Pregunta del reto:** `src/data/quiz.json`.
   - Los **eventos** no se editan a mano: salen de Meetup.
3. Corre `pnpm validate:content` y `pnpm test`.
4. Abre un PR (paso 4).

## 3. Hacer un cambio de código o diseño

1. Lee [ARQUITECTURA.md](ARQUITECTURA.md) para ubicar el archivo y [DISENO.md](DISENO.md) para las reglas visuales.
2. Crea una rama (`feat/…`, `fix/…`) y haz el cambio.
3. Revisa en el navegador:
   - los dos temas;
   - 390 px y 1280 px;
   - el teclado;
   - `prefers-reduced-motion`.
   Usa la lista «Antes de mergear un cambio visual» de [DISENO.md](DISENO.md#antes-de-mergear-un-cambio-visual).
4. Si tocaste la gamificación, sigue [PASAPORTE.md § Cómo extenderlo](PASAPORTE.md#cómo-extenderlo).
5. Si editaste el script inline anti-flash de `BaseLayout.astro`, actualiza su hash en la CSP:
   `pnpm build && node scripts/check-csp-hashes.mjs --print` y copia el valor a `script-src` en `terraform/main.tf`.
6. `pnpm test` en verde. Haz commits con Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`…).

## 4. De la rama a producción

```
rama ──push──▶ CI (ci.yml) ──▶ Pull Request ──revisión──▶ merge a main ──▶ Deploy (deploy.yml) ──▶ producción
```

1. `git push -u origin <rama>` y abre un PR hacia `main`.
2. El **CI** valida el sitio (contenido, check, build, HTML, CSP, enlaces internos y Lighthouse informativo) y Terraform (fmt, validate y plan solo en PRs). No despliega nada.
3. **Revisión:** CODEOWNERS exige revisión para `/.github/` y `/terraform/`.
4. **Si el PR toca `terraform/`:** aplica la infraestructura **antes** de fusionar (ver el paso 5 o [DEPLOY.md](DEPLOY.md)).
5. **Merge a `main` = producción.** El deploy:
   - corre `fetch-events` y el build;
   - valida;
   - sube a S3 con la caché por tipo de archivo;
   - borra los archivos huérfanos;
   - invalida CloudFront.
6. Verifica en <https://ugvalledelcauca.com>, con una ventana privada si quieres ver el sitio sin caché.

## 5. Primer despliegue de la v2

Es un procedimiento único, en este orden. Detalle y plan esperado en [DEPLOY.md § Primer despliegue](DEPLOY.md#primer-despliegue-de-la-v2-orden-obligatorio).

1. **GitHub › Settings › Environments › `production`:** en deployment branches, solo `main`. Ver [DEPLOY.md](DEPLOY.md#proteger-el-environment-production).
2. **Etiqueta `destacado`** en el repo, para las discusiones que se muestran en `/comunidad/`.
3. **`terraform apply`**, desde la rama del PR, en la máquina que tiene el state:
   ```bash
   git switch feat/v2-community-hub
   cd terraform
   terraform init -upgrade
   terraform plan      # esperado: 3 to add, 4 to change, 1 to destroy
   terraform apply
   ```
   El único destroy válido es `aws_s3_bucket_website_configuration.website`. Ante cualquier otro, detente.
4. Espera a que la distribución quede `Deployed`:
   `aws cloudfront wait distribution-deployed --id "$(terraform output -raw cloudfront_distribution_id)"`.
5. **Fusiona el PR.** El deploy corre solo.
6. **Prueba de humo:**
   ```bash
   SITE=https://ugvalledelcauca.com
   curl -sI $SITE/charlas/   | head -1                       # 200
   curl -sI $SITE/no-existe/ | head -1                       # 404
   curl -sI https://www.ugvalledelcauca.com/ | grep -i location   # 301 al apex
   curl -sI $SITE/ | grep -iE 'strict-transport|content-security|cross-origin-opener'
   ```
7. **CSP:** navega el sitio con DevTools abierto. Si la consola queda limpia una semana, pásala de Report-Only a enforce ([DEPLOY.md § CSP](DEPLOY.md#csp-de-report-only-a-enforce)).
8. **Opcional:** configura giscus y el token de Discussions ([COMMUNITY_SETUP.md](COMMUNITY_SETUP.md)).

## 6. Rollback

- **Contenido:** revierte el commit (`git revert <sha>`) y fusiona: el deploy publica la versión anterior. Si es urgente, el bucket está versionado y se pueden restaurar archivos. Ver [DEPLOY.md § Rollback](DEPLOY.md#rollback).
- **Infraestructura:** revierte el cambio en `terraform/` y aplica. El bucket tiene `prevent_destroy`, así que ningún plan puede borrarlo por accidente.

## 7. Mantenimiento

| Cuándo | Qué pasa solo | Qué te toca |
|---|---|---|
| Cada 6 h | El deploy refresca los eventos de Meetup. Si no cambió nada, no sube ni invalida | Nada |
| Lunes | `links-cursos.yml` revisa los enlaces de cursos y abre o cierra un issue `enlaces-rotos` | Corregir o quitar los cursos del issue |
| Mensual | Dependabot abre PRs de actions, npm y Terraform | Revisar y fusionar si el CI pasa |
| Después de cada meetup | — | Publicar la charla (paso 2) cuando esté el video; marcar en Discussions con `destacado` los hilos que quieras mostrar |
| Cada 3 meses | — | Revisar la adopción de Discussions ([COMMUNITY_SETUP.md § Moderación](COMMUNITY_SETUP.md#moderación)); volver a correr las auditorías ([AGENTES.md](AGENTES.md)) |

## Problemas frecuentes

| Síntoma | Causa y solución |
|---|---|
| `/charlas/` da 403 o 404 en producción | Falta la CloudFront Function: `terraform apply` |
| El CI falla en `validate:csp` | Cambió un script inline. Muévelo a un archivo o actualiza su hash en `terraform/main.tf` (paso 3.5) |
| El CI falla en `validate:content` | Un speaker referenciado no existe, hay un slug duplicado o una URL no es https. El mensaje dice el archivo |
| La búsqueda no encuentra nada en `pnpm dev` | Pagefind solo existe tras `pnpm build`: usa `pnpm preview` |
| `git switch` pide mover `.terraform.lock.hcl` | El lockfile ahora está versionado: mueve el local (`mv terraform/.terraform.lock.hcl /tmp/`) y vuelve a intentar |
| No aparecen discusiones en `/comunidad/` | Falta el token, o no hay hilos de organizadores ni con la etiqueta `destacado` |
| El deploy no puede asumir el rol de AWS | El environment no es `production`, la rama no es `main`, o cambiaron los IDs del repo u owner (`github_owner_id` y `github_repository_id`) |
