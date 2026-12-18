# Deploy

## Cómo funciona

```
push a main / cron 6 h / manual
        │
        ▼
  job build ──────────────────────────────────────────────┐
  pnpm install --frozen-lockfile                          │
  node scripts/fetch-events.mjs  (si falla: JSON versionado)
  pnpm validate:content  (speakers, slugs, quiz, URLs https)
  pnpm build  (astro build + pagefind)  → dist/           │
  html-validate dist/**/*.html  ┐ gates: si alguno falla,  │
  pnpm validate:csp             ┘ no hay deploy            │
  artefacto "dist"                                        │
        │                                                 │
        ▼                                                 │
  job deploy (environment: production, OIDC)  ◀───────────┘
  0. hash de dist/ vs s3://…/.deploy-hash: si es un cron y no cambió nada, termina aquí
  1. _astro/*                          → max-age=31536000, immutable   (--size-only)
  2. assets/fonts/*                    → max-age=31536000, immutable
  3. assets/*                          → max-age=604800 (7 días)
  4. pagefind/{fragment,index}/*, *.pf_meta (con hash) → immutable
     resto de pagefind/ (nombres estables)            → max-age=0, s-maxage=300, must-revalidate
  5a. favicons, og-default.png (*.png, *.ico, *.svg)  → 7 días
  5b. HTML/XML/txt/json y resto       → max-age=0, s-maxage=300, must-revalidate
  6. sync --delete   (solo borra huérfanos, al final; conserva .deploy-hash)
  7. guarda el hash nuevo · invalidación /* y espera a que termine
```

- **Terraform** gestiona solo la infraestructura. **GitHub Actions** gestiona solo el contenido.
- Lo que se valida es exactamente lo que se sube: `deploy` descarga el artefacto de `build`.
- Orden seguro: primero se suben los assets y después el HTML que los referencia. El `--delete` va al final. Una página vieja en caché nunca apunta a un asset borrado.
- Ya no hay cache busting con `sed`: Astro pone hash en los nombres de `/_astro/*`.
- **El cron no hace deploys vacíos:** el build es determinista. Si el hash de `dist/` coincide con el último publicado (`.deploy-hash` en el bucket), el cron no sube ni invalida. Los push y los disparos manuales siempre despliegan.

### Infraestructura (Terraform, `terraform/`)

| Recurso | Para qué |
|---|---|
| `aws_cloudfront_function.url_rewrite` (`functions/url-rewrite.js`) | `/charlas/` y `/charlas` → `/charlas/index.html`. Si hay `domain_name`, `www.` → apex con 301 |
| `aws_cloudfront_response_headers_policy.security` | HSTS (1 año, includeSubDomains), nosniff, Referrer-Policy, X-Frame-Options DENY, Permissions-Policy, COOP `same-origin` y CSP **Report-Only** (sin `'unsafe-inline'` en `script-src`; el único script inline va por hash) |
| `Managed-CachingOptimized` | Respeta el Cache-Control que sube el workflow; Gzip + Brotli |
| Behaviors `/_astro/*` y `/assets/*` | Sin función (no la necesitan) |
| `custom_error_response` 403/404 | Sirven `/404.html` con código 404. S3 con OAC responde 403 si el objeto no existe |
| `aws_s3_bucket_lifecycle_configuration` | Expira versiones no actuales a los 30 días (conserva siempre las 5 más recientes) |
| Rol OIDC (`github-oidc.tf`) | `s3:Put/Get/Delete/ListBucket` + `cloudfront:CreateInvalidation/GetInvalidation`. El `sub` exige el environment `production` y los IDs numéricos del repo y del owner (`github_repository_id`, `github_owner_id`) |
| `aws_s3_bucket.website` + política | Privado, versionado, `prevent_destroy`; solo CloudFront (OAC) puede leer y `DenyInsecureTransport` rechaza HTTP |
| `.terraform.lock.hcl` | Versionado: fija versión y hashes de los providers. El CI hace `init -lockfile=readonly` |

## Secrets y variables de GitHub

`Settings ▸ Secrets and variables ▸ Actions`

| Nombre | Tipo | Requerido | Valor |
|---|---|---|---|
| `AWS_ROLE_ARN` | secret | Sí | `terraform output -raw github_actions_role_arn` |
| `CLOUDFRONT_DISTRIBUTION_ID` | secret | Sí | `terraform output -raw cloudfront_distribution_id` |
| `GITHUB_DISCUSSIONS_TOKEN` | secret **de repositorio** (no de environment: el job `build` no usa environment) | No | Token fine-grained de solo lectura de Discussions (`docs/COMMUNITY_SETUP.md`) |
| `AWS_PLAN_ROLE_ARN` | secret | No | Rol de solo lectura para `terraform plan` en PRs |
| `PUBLIC_GISCUS_REPO` | variable | No | `jhorvi24/awsugvalledelcauca-website` |
| `PUBLIC_GISCUS_REPO_ID` | variable | No | Desde giscus.app |
| `PUBLIC_GISCUS_CATEGORY` | variable | No | `Charlas` |
| `PUBLIC_GISCUS_CATEGORY_ID` | variable | No | Desde giscus.app |

Sin las opcionales el sitio funciona igual: oculta los comentarios y las discusiones recientes.

## Primer despliegue de la v2 (orden obligatorio)

> **IMPORTANTE:** aplica Terraform **antes** de fusionar (o justo al fusionar). El sitio nuevo tiene rutas como `/charlas/`. Sin la CloudFront Function, S3 no encuentra `charlas/` y CloudFront responde 403/404. Solo funcionaría la home.

Los cambios de Terraform son compatibles con el sitio viejo: es una sola `index.html`, y `/data/events.json` tiene extensión, así que la función no lo toca. Por eso se puede aplicar antes del merge.

1. **Revisa el PR.** CODEOWNERS exige revisión de jhorvi24 para `/.github/` y `/terraform/`.
2. **Aplica la infra desde la rama del PR**, en la máquina que tiene el state local:
   ```bash
   git checkout feat/v2-community-hub
   cd terraform
   # El lockfile ahora está versionado. Si tenías uno local sin versionar, git pedirá
   # moverlo antes del checkout: renómbralo (mv .terraform.lock.hcl /tmp/) y vuelve a intentar.
   terraform init -upgrade
   terraform plan    # revisa el resumen esperado, abajo
   terraform apply
   ```
   Plan esperado: **3 to add, 4 to change, 1 to destroy**.
   - add: `aws_cloudfront_function.url_rewrite`, `aws_cloudfront_response_headers_policy.security`, `aws_s3_bucket_lifecycle_configuration.website`
   - change (in-place):
     - `aws_cloudfront_distribution.website` (behaviors, cache policy, errores 404, HTTP/3, función)
     - `aws_s3_bucket.website` (`force_destroy` pasa a `false`; solo cambia un atributo de Terraform, no toca el contenido)
     - `aws_s3_bucket_policy.website` (nueva regla `DenyInsecureTransport`: nada por HTTP plano)
     - `aws_iam_role.github_actions_deploy` (el `sub` de OIDC fija los IDs numéricos del repo y del owner, contra repo-jacking)
   - destroy: **solo** `aws_s3_bucket_website_configuration.website`. Es el hosting web de S3, que no se usa: CloudFront entra por el endpoint REST con OAC. Borrarlo no toca los archivos.

   El bucket tiene `lifecycle { prevent_destroy = true }`: cualquier plan que intente destruirlo o recrearlo falla a propósito. Si algún día hay que eliminarlo de verdad, quita ese bloque en un PR aparte y revisado.

   Si el plan muestra `destroy` o `must be replaced` en cualquier otro recurso (en especial el bucket o la distribución), **detente** y revisa.

   Si el repo cambia de dueño o se recrea, actualiza `github_owner_id` y `github_repository_id` en `terraform.tfvars` (`gh api repos/OWNER/REPO --jq '.owner.id, .id'`) antes de aplicar, o el deploy no podrá asumir el rol.
3. **Espera a que la distribución quede `Deployed`** (5–10 min):
   `aws cloudfront wait distribution-deployed --id "$(terraform output -raw cloudfront_distribution_id)"`
4. **Configura las variables y secrets opcionales** de la tabla anterior.
5. **Fusiona el PR.** El push a `main` dispara el deploy (también puedes lanzarlo a mano: `Actions ▸ Deploy Website ▸ Run workflow`). El `--delete` final borra los archivos de la v1 (`css/`, `js/`, `data/`).
6. **Prueba de humo:**
   ```bash
   SITE=https://ugvalledelcauca.com
   curl -sI $SITE/charlas/           | head -1   # 200
   curl -sI $SITE/charlas            | head -1   # 200
   curl -sI $SITE/no-existe/         | head -1   # 404 (página 404 de Astro)
   curl -sI https://www.ugvalledelcauca.com/ | grep -i '^location'   # 301 al apex
   curl -sI $SITE/ | grep -iE 'strict-transport|content-security|permissions-policy|cross-origin-opener'
   ```

## CSP: de Report-Only a enforce

Hoy la cabecera es `Content-Security-Policy-Report-Only`: el navegador **reporta** en la consola lo que bloquearía, pero no bloquea nada. Cada origen permitido está justificado en `terraform/main.tf` (`local.csp_directives`).

`script-src` ya **no** lleva `'unsafe-inline'`. Astro compila con `assetsInlineLimit: 0`, así que el único script inline es el anti-flash del tema y va autorizado por su hash. `pnpm validate:csp` (también en CI y deploy) falla si aparece un script inline sin hash autorizado; si editas el anti-flash de `BaseLayout.astro`, `node scripts/check-csp-hashes.mjs --print` te da el hash nuevo para `main.tf`. Probada en modo bloqueante con Playwright en todas las páginas, la búsqueda, la terminal y el video: 0 violaciones. Giscus queda por verificar con las variables reales (su `client.js` carga `https://giscus.app/default.css`, ya permitido en `style-src`).

1. Navega por home, `/charlas/<una charla>` (con giscus y video), `/comunidad/`, la búsqueda (⌘K) y `/reto/`. Hazlo con DevTools abierto y en dark y light.
2. Si aparecen mensajes `[Report Only] Refused to …`, añade el origen que falta a `local.csp_directives` (con un comentario de por qué) y vuelve a aplicar.
3. Con la consola limpia al menos una semana, pasa a enforce en `aws_cloudfront_response_headers_policy.security`:
   - Borra el `items` con `Content-Security-Policy-Report-Only` de `custom_headers_config`.
   - Añade dentro de `security_headers_config`:
     ```hcl
     content_security_policy {
       content_security_policy = join("; ", local.csp_directives)
       override                = true
     }
     ```
   - `terraform apply` y repite el paso 1.
4. `style-src` mantiene `'unsafe-inline'` por los atributos `style` que genera Astro. No ejecuta código, así que el riesgo residual es bajo. No uses `security.csp` de Astro: emite hashes también para estilos y eso desactiva `'unsafe-inline'`, rompiendo esos atributos.

HSTS lleva `includeSubDomains`. Antes de usar un subdominio de `ugvalledelcauca.com` sin HTTPS, ten en cuenta que los navegadores lo forzarán a HTTPS durante un año.

## Validación de HTML

`html-validate` corre sobre `dist/**/*.html` con `.htmlvalidate.json`. Las reglas de estilo que chocan con HTML válido generado por Astro y Tailwind están apagadas: `class-pattern` (clases como `md:flex` o `w-[12px]`), `id-pattern`, `attribute-boolean-style`, `attribute-empty-style` (`<astro-island ssr="">`) y `doctype-style`. Las de accesibilidad discutibles quedan como warning: `heading-level`, `unique-landmark`, `no-implicit-button-type`. Fallan los errores reales: atributos requeridos, `alt` (`wcag/h37`), IDs duplicados, HTML mal formado y labels.

## Proteger el environment `production`

El rol OIDC confía en cualquier job que use el environment `production`, y `workflow_dispatch` ejecuta el `deploy.yml` de la rama que elijas. La protección real está en la configuración del environment, que no vive en el repo. En `Settings ▸ Environments ▸ production`:

- **Deployment branches and tags:** "Selected branches and tags" con solo `main`. Esto es lo indispensable.
- **Required reviewers (opcional):** añade una aprobación manual a cada deploy, pero también al cron que refresca los eventos cada 6 horas, que quedaría esperando. Úsalo solo si prefieres aprobar cada publicación.

Sin la restricción a `main`, cualquier persona con permiso de escritura podría publicar una rama en producción sin pasar por un PR.

## Rollback

**Opción 1 (preferida): revertir en git.** `git revert -m 1 <sha del merge>` → PR → merge. El deploy reconstruye y publica la versión anterior. Si necesitas publicar algo distinto de `main`, hazlo con un PR: el environment `production` solo acepta despliegues desde `main` (ver abajo).

**Opción 2 (emergencia): versiones de S3.** El bucket está versionado y conserva 30 días de versiones anteriores. Para restaurar el sitio a un instante `T`, usa credenciales de administrador (el rol de CI no tiene `s3:GetObjectVersion`):

```bash
BUCKET=aws-ug-valle-del-cauca-website
DIST=$(cd terraform && terraform output -raw cloudfront_distribution_id)
T="2026-12-12T15:00:00+00:00"   # instante al que quieres volver (UTC)

aws s3api list-object-versions --bucket "$BUCKET" --output json \
| jq -r --arg t "$T" '[.Versions[] | select(.LastModified <= $t)]
    | group_by(.Key)[] | max_by(.LastModified) | [.Key, .VersionId] | @tsv' \
| while IFS=$'\t' read -r key vid; do
    aws s3api copy-object --bucket "$BUCKET" --key "$key" \
      --copy-source "$BUCKET/$key?versionId=$vid" --metadata-directive COPY > /dev/null
  done

aws cloudfront create-invalidation --distribution-id "$DIST" --paths "/*"
```

`--metadata-directive COPY` conserva el `Cache-Control` original. Los archivos creados después de `T` siguen en el bucket hasta el próximo deploy, pero no hacen daño. Para un solo archivo basta el `copy-object` con su `versionId`.

**Rollback de infra:** `git revert` del cambio en `terraform/` + `terraform apply`. Si quitas la CloudFront Function, el sitio multipágina vuelve a dar 403 en las subrutas. Revierte el contenido primero.

## Costos (tráfico de un UG local)

| Concepto | Estimado mensual |
|---|---|
| S3: almacenamiento (< 1 GB con versiones de 30 días) y PUTs (re-subida de HTML cada 6 h) | < USD 0.30 |
| CloudFront: transferencia y requests (free tier: 1 TB y 10 M requests) | USD 0 |
| CloudFront Functions (free tier: 2 M invocaciones; luego USD 0.10 por millón) | USD 0 |
| Response headers policy, cache policy gestionada | USD 0 |
| Invalidaciones (`/*` = 1 ruta; unas 125 al mes, gratis hasta 1 000) | USD 0 |
| ACM | USD 0 |
| GitHub Actions, Discussions, giscus, Pagefind, GoatCounter | USD 0 |
| **Total** | **< USD 1** (más Route 53, USD 0.50, si la zona está en AWS) |

Recomendado: AWS Budgets con alerta en USD 10 a los organizadores.

## Riesgos aceptados y pendientes

- **Giscus** carga `https://giscus.app/client.js` en el origen del sitio (no tiene versión, así que no admite SRI). Si giscus.app se comprometiera, tendría XSS en las páginas de charlas. Alternativa futura: montar el iframe `https://giscus.app/widget?...` con un script propio.
- **`terraform plan` en PRs** ejecuta el código del PR con el rol `AWS_PLAN_ROLE_ARN`. Ese rol debe ser de **solo lectura** (sin acceso al state ni a escritura) y su trust policy debe limitarse a `pull_request`. Con el state local en un portátil, además, el plan del CI no ve el state: migrarlo a un backend S3 cifrado con lock lo resolvería.
- **Logs**: no hay logs de acceso de CloudFront ni data events de CloudTrail sobre el bucket. Si alguna vez hay una desfiguración, solo quedaría el `AssumeRoleWithWebIdentity` en CloudTrail.
