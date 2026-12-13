# Comunidad: GitHub Discussions + giscus

No hay foro propio. Las discusiones viven en GitHub Discussions del repo `jhorvi24/awsugvalledelcauca-website`. giscus las incrusta como comentarios en cada charla, y el build trae las más recientes para la home y `/comunidad/`. Todo es opcional: sin estos pasos el sitio funciona y oculta esas secciones.

Pasos manuales, una sola vez. Los hace quien administre el repo.

## 1. Activar Discussions

`Settings ▸ General ▸ Features ▸ Discussions` ✔. El repo debe ser **público** (giscus lo exige).

## 2. Crear las categorías

`Discussions ▸ Categories` (el lápiz junto a "Categories"). Borra o renombra las categorías por defecto en inglés y deja estas:

| Categoría | Formato | Uso |
|---|---|---|
| Anuncios | Announcement | Solo organizadores publican; todos comentan |
| Preguntas y respuestas | Question / Answer | Dudas técnicas; se marca la respuesta aceptada |
| Charlas | **Announcement** | Un hilo por charla, creado por giscus. Announcement evita que la gente abra hilos sueltos ahí |
| Mostrar y contar | Open-ended discussion | Proyectos y logros de la comunidad |
| Empleos | Open-ended discussion | Vacantes cloud (Cali / remoto) |
| Ideas para eventos | Open-ended discussion | Propuestas de charlas y talleres |

El botón "Propón una charla" del sitio abre `…/discussions/new?category=ideas-para-eventos`. Al crear la categoría, verifica que su URL termine en `/discussions/categories/ideas-para-eventos`. Si GitHub generó otro slug, ajusta `LINKS.proposeTalk` en `src/lib/site.ts`.

Fija (pin) el hilo de bienvenida y enlaza el código de conducta (`https://ugvalledelcauca.com/codigo-de-conducta/`).

## 3. Instalar giscus

1. Instala la app: <https://github.com/apps/giscus> ▸ Install ▸ **Only select repositories** ▸ `awsugvalledelcauca-website`.
2. Abre <https://giscus.app/es> y completa:
   - Repositorio: `jhorvi24/awsugvalledelcauca-website` (debe salir "¡Éxito!").
   - Mapeo: **pathname** (la ruta `/charlas/<slug>/` identifica el hilo).
   - Categoría: **Charlas**. Marca "Solo buscar discusiones en esta categoría".
3. En el bloque `<script>` que genera la página, copia `data-repo-id` y `data-category-id`.

## 4. Variables del repo (públicas)

`Settings ▸ Secrets and variables ▸ Actions ▸ Variables ▸ New repository variable`:

| Variable | Valor |
|---|---|
| `PUBLIC_GISCUS_REPO` | `jhorvi24/awsugvalledelcauca-website` |
| `PUBLIC_GISCUS_REPO_ID` | `data-repo-id` (empieza por `R_`) |
| `PUBLIC_GISCUS_CATEGORY` | `Charlas` |
| `PUBLIC_GISCUS_CATEGORY_ID` | `data-category-id` (empieza por `DIC_`) |

No son secretos: terminan en el HTML público. Para probar en local, ponlas en `.env` (ignorado por git).

## 5. Token de solo lectura (discusiones recientes)

1. GitHub ▸ `Settings ▸ Developer settings ▸ Personal access tokens ▸ Fine-grained tokens ▸ Generate new token`.
   - Nombre: `ugvalle-site-discussions-read`.
   - Resource owner: el dueño del repo.
   - Expiration: 1 año. Crea un recordatorio para renovarlo.
   - Repository access: **Only select repositories** ▸ `awsugvalledelcauca-website`.
   - Permissions ▸ Repository ▸ **Discussions: Read-only**. Metadata: Read-only se agrega solo. Nada más.
2. Repo ▸ `Settings ▸ Secrets and variables ▸ Actions ▸ Secrets ▸ New repository secret`:
   `GITHUB_DISCUSSIONS_TOKEN` = el token.
   Debe ser secret **de repositorio**, no del environment `production`: el job de build no usa environment.
3. Lanza `Actions ▸ Deploy Website ▸ Run workflow` y revisa `/comunidad/`.

Si el token vence o falla, el build no se rompe: la sección muestra la invitación a abrir el primer hilo.

## 6. Sembrar 10 hilos antes del lanzamiento

Un foro vacío se ve peor que no tener foro. Publica estos hilos antes de anunciar la v2. Repártelos entre 2 o 3 organizadores para que no los firme todos la misma persona.

| # | Categoría | Título |
|---|---|---|
| 1 | Anuncios | Bienvenida: cómo funciona la comunidad del AWS UG Valle del Cauca (fijado) |
| 2 | Anuncios | Agenda 2027: próximos meetups y cómo participar |
| 3 | Preguntas y respuestas | ¿Por dónde empiezo para la AWS Certified Cloud Practitioner? |
| 4 | Preguntas y respuestas | Free Tier sin sustos: ¿cómo configuran AWS Budgets y alertas de costo? |
| 5 | Preguntas y respuestas | Serverless o contenedores para un MVP: ¿qué eligen y por qué? |
| 6 | Mostrar y contar | Muestra tu proyecto: ¿qué construiste en AWS este año? |
| 7 | Mostrar y contar | Mi camino a la certificación: cuéntanos cómo te preparaste |
| 8 | Empleos | Vacantes cloud en Cali y remoto: hilo de diciembre 2026 |
| 9 | Ideas para eventos | ¿Qué taller práctico quieres en el próximo meetup? (Bedrock, Serverless, IaC, Contenedores) |
| 10 | Ideas para eventos | Propón tu charla: plantilla y qué buscamos en una propuesta |

Los hilos de **Charlas** no se siembran a mano: giscus crea cada uno con el primer comentario en la página de la charla. Para arrancar, deja tú el primer comentario en 2 o 3 charlas con una pregunta para el speaker.

## Moderación

- Todos los organizadores con rol `Triage` o superior en el repo.
- **Qué llega al sitio:** `/comunidad/` solo muestra discusiones abiertas por organizadores (owner, miembros o colaboradores del repo) o con la etiqueta `destacado`. Crea esa etiqueta en el repo y pónsela a los hilos de la comunidad que quieras mostrar; el siguiente build (cada 6 h) los publica. Así un spam en Discussions no aparece en el dominio.
- Código de conducta: `/codigo-de-conducta/`. Ante incidentes: ocultar el comentario, avisar en privado y bloquear si reincide (`Settings ▸ Moderation options`).
- Revisa la adopción a los 3 meses. Si la conversación real sigue en WhatsApp o LinkedIn, convierte `/comunidad/` en la puerta de entrada a ese canal.
