# Auditoría (Fase 0, retrospectiva)

Estado del sitio anterior (rama `main`, commit `ef30b0a`), por qué se rehízo y qué decisiones de stack se tomaron para la v2. Las rutas `src/index.html` y `src/js/main.js` se refieren a ese commit (`git show ef30b0a:src/js/main.js`).

## Resumen

El sitio era una landing de una sola página (HTML/CSS/JS planos, sin build) servida desde S3 privado + CloudFront con OAC. La infraestructura y el pipeline eran sólidos: OIDC, gate de validación y orden seguro de sync. El problema estaba en el contenido y en la presentación. Para un visitante nuevo, el sitio daba la impresión de una comunidad inactiva.

## Stack anterior

| Pieza | Estado |
|---|---|
| Frontend | `src/index.html` + `src/css/styles.css` + `src/js/main.js`, sin framework ni bundler |
| Dependencias | Ninguna en runtime. `html-validate` vía `npx` |
| Externos | Google Fonts (Poppins), Font Awesome 6.5 desde cdnjs, GoatCounter, 3 iframes de YouTube |
| Eventos | `scripts/fetch-events.mjs` (feed iCal) → `src/data/events.json` → fetch en el cliente |
| Infra | Terraform: S3 versionado, CloudFront + OAC, ACM opcional, rol OIDC. State local |
| CI/CD | `ci.yml` (HTML, enlaces, terraform fmt/validate/plan) y `deploy.yml` (sync + invalidación, cron 6 h) |

## Hallazgos

| Sev. | Hallazgo | Dónde |
|---|---|---|
| Crítica | **Loader "Cargando próximos eventos..."**: es el HTML estático del bloque. Solo lo reemplaza JS (`initEvents`) después de hacer fetch de `data/events.json`. Los crawlers, las vistas previas de redes y cualquier cliente sin JS (o con un `main.js` viejo en caché, servido `immutable` 7 días) ven el loader para siempre. Los eventos nunca se indexaban. | `src/index.html:148`, `src/js/main.js:25` (`initEvents`) |
| Crítica | **Contadores "0+"**: el HTML trae `0` como texto y el número real (500 / 50 / 30, escrito a mano) va en `data-count`. `initCounterAnimation` solo anima cuando el elemento queda 50 % visible (`IntersectionObserver`, `threshold: 0.5`) y `animateCounter` lo lleva de 0 al objetivo en 2 s. Sin JS, en capturas o antes del scroll se ve "0+". Además, las cifras no tenían fuente. | `src/index.html:65,69,73`, `src/js/main.js:275` (`initCounterAnimation`), `:290` (`animateCounter`) |
| Alta | Faltaban Open Graph, Twitter cards, `canonical` y JSON-LD (`Organization`, `Event`, `VideoObject`). Al compartir el enlace no había imagen ni descripción, y no había sitemap ni robots. | `src/index.html` `<head>` |
| Alta | El footer decía "Comunidad **oficial** de AWS". Eso choca con las [AWS Trademark Guidelines](https://aws.amazon.com/trademark-guidelines): un User Group es una comunidad independiente. | `src/index.html:352` |
| Media | 3 iframes de YouTube completos (`youtube.com/embed`): cada uno carga cientos de KB de JS y cookies de terceros, aunque nadie le dé play. | `src/index.html:268-278` |
| Media | Font Awesome completo (`all.min.css`, unos 100 KB más las webfonts) para unos pocos íconos, y Google Fonts como origen externo. Bloquean el render y filtran la IP del visitante a terceros. | `src/index.html:10-13` |
| Media | No existía archivo de charlas, speakers, cursos ni roadmap. Todo el valor acumulado de la comunidad quedaba fuera del sitio. | — |
| Baja | Partículas en canvas (`initParticles`) sin respetar `prefers-reduced-motion`. | `src/js/main.js` |
| Baja | Cache busting con `sed` en el workflow: era frágil, porque solo alcanzaba rutas relativas `css/` y `js/` de `index.html`. | `.github/workflows/deploy.yml` (v1) |

## Eventos: Meetup

- **API GraphQL de Meetup:** requiere OAuth y, en la práctica, una suscripción Meetup Pro para consultar grupos. No es viable para un grupo de voluntarios.
- **Opción elegida:** el feed iCal público `https://www.meetup.com/aws-user-group-valle-del-cauca/events/ical/`. No necesita API key. `scripts/fetch-events.mjs` lo convierte a `src/data/events.json` con fechas en America/Bogota. Si el feed no es iCal válido o no se puede parsear ningún evento, aborta sin sobrescribir el JSON.
- **Fallback:** en el deploy se usa `node scripts/fetch-events.mjs || echo …`. Si Meetup falla, el build usa el último `events.json` versionado. El cron cada 6 h refresca la lista.
- **Cambio clave en la v2:** los eventos se renderizan **en el build** (HTML estático indexable, con JSON-LD `Event`), no en el cliente. Desaparecen el loader y su modo de falla.

## Decisión de stack (v2)

| Pieza | Decisión | Por qué |
|---|---|---|
| Framework | **Astro 7** + TypeScript | Sitio de contenido: HTML estático, cero JS por defecto, islands solo donde aportan (paleta ⌘K, Pasaporte, reto). Content collections con Zod: si el contenido es inválido, el build falla con un mensaje claro |
| Estilos | **Tailwind v4** + tokens CSS | Sin runtime; los tokens viven en CSS |
| Búsqueda | Pagefind | Estática, sin servicio externo |
| Foro | GitHub Discussions + giscus | Sin backend propio que operar (ver `docs/COMMUNITY_SETUP.md`) |
| Paquetes | pnpm 10, Node 22 | Lockfile estricto y caché en CI |
| Infra | **Se mantiene Terraform**; no se migra a CDK | Ver abajo |

### Por qué no se migra a CDK

El playbook proponía AWS CDK. Se descartó:

1. **Hay state en producción.** Terraform ya gestiona el bucket, la distribución, el certificado y el rol OIDC. Migrar a CDK implica importar o recrear esos recursos: el bucket tiene `force_destroy`, la distribución tarda en propagarse y cambia el ID que usan los secrets. El riesgo de caída o de pérdida de datos es real y no aporta nada al visitante.
2. **Lo que pedía la Fase 8 se logra en Terraform** con cambios aditivos: CloudFront Function para URLs limpias y redirección www → apex, response headers policy (HSTS, CSP), cache policy gestionada, lifecycle de versiones y 404 real.
3. **Mantenimiento:** el equipo y los CODEOWNERS ya revisan Terraform, y existen `trivy` y `terraform_fmt` en pre-commit. Con CDK habría dos lenguajes de IaC durante la transición.

El "dogfooding" del UG se cumple igual: el sitio corre en S3 + CloudFront con OIDC y el código es público.

## Riesgos

| Riesgo | Mitigación |
|---|---|
| Merge sin aplicar la CloudFront Function: `/charlas/` responde 403/404 | `docs/DEPLOY.md`: `terraform apply` **antes** del merge |
| La CSP rompe giscus, YouTube o la analítica | Se publica en `Report-Only`; se pasa a enforce solo con la consola limpia |
| Foro vacío | Sembrar 10 hilos antes del lanzamiento (`docs/COMMUNITY_SETUP.md`) |
| Meetup cambia o retira el feed iCal | Fallback al JSON versionado; el sitio sigue construyendo |
| Enlaces de cursos que caducan | Workflow semanal `links-cursos.yml` que abre un issue |
| Datos de speakers sin consentimiento | `consentPublish` obligatorio en el esquema; sin `true` solo se muestra el nombre |
| Uso indebido de la marca AWS | Disclaimer de comunidad independiente; no se usa el logo de AWS como logo propio |
| State de Terraform local (un solo portátil) | Recomendado: activar el backend S3 comentado en `terraform/main.tf` |
