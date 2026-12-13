# Publicar contenido

Todo el contenido son archivos de texto en el repo. Los esquemas están en `src/content.config.ts`. Si falta un campo o tiene un formato inválido, `pnpm check` y `pnpm build` fallan con un mensaje en español que dice qué corregir.

Flujo: rama → editar → `pnpm dev` para verlo → PR → el CI pasa → merge → se publica solo. Sin entorno local, puedes editar el archivo desde la web de GitHub ("Add file" o el lápiz) y abrir el PR desde ahí.

## Publicar una charla en 5 minutos

1. Crea `src/content/talks/AAAA-MM-slug.md`, por ejemplo `src/content/talks/2027-02-agentes-con-bedrock.md`. La URL sale del nombre del archivo: `/charlas/2027-02-agentes-con-bedrock/`. Usa minúsculas, sin tildes y con guiones.
2. Pega y completa:

```markdown
---
title: "Agentes con Amazon Bedrock: de la demo a producción"
date: 2027-02-18                 # AAAA-MM-DD
event: "Meetup de febrero 2027"  # opcional
speakers: ["nombre-apellido"]    # ids de src/data/speakers.yaml
level: 200                       # 100 | 200 | 300 | 400
tags: ["bedrock", "genai", "agentes"]   # al menos uno, en minúsculas
youtubeId: "AbCdEfGhIjK"         # opcional: los 11 caracteres después de v=
slidesUrl: "https://…"           # opcional
repoUrl: "https://github.com/…"  # opcional
summary: "Una o dos frases (máx. 260 caracteres) que respondan: ¿qué me llevo de esta charla?"
duration: 55                     # opcional, minutos
featured: false                  # true = destacada en la home
draft: false                     # true = no se publica
---

## De qué trata

Dos o tres párrafos.

## Lo que vas a aprender

- Punto 1
- Punto 2
```

3. Si el speaker es nuevo, agrégalo en `src/data/speakers.yaml` (ver abajo). Un id que no existe hace fallar el build.
4. `pnpm dev` y abre `http://localhost:4321/charlas/`. Revisa también el detalle.
5. PR. Al publicarse, giscus crea el hilo de comentarios con el primer comentario.

Niveles: 100 introductorio · 200 intermedio · 300 avanzado · 400 experto. Si en Meetup se anunció como "250", usa 200 y acláralo en el cuerpo.

## Añadir un speaker

`src/data/speakers.yaml`. Es una lista y cada entrada necesita un `id` único: es el que se usa en `speakers: [...]` de la charla.

```yaml
- id: nombre-apellido
  name: "Nombre Apellido"
  role: "Cloud Engineer"        # opcional
  company: "Empresa"            # opcional
  bio: "Una o dos frases."      # opcional
  avatar: "/assets/images/speakers/nombre-apellido.webp"   # opcional
  links:                        # opcional
    linkedin: "https://www.linkedin.com/in/…"
    github: "https://github.com/…"
    x: "https://x.com/…"
    web: "https://…"
  consentPublish: false         # OBLIGATORIO
```

- **`consentPublish` es obligatorio.** Solo con `true` se publica el perfil `/speakers/<id>/` con foto, bio y enlaces. Con `false`, el nombre aparece únicamente como crédito en sus charlas.
- Pon `true` **solo con consentimiento explícito por escrito** del speaker (un mensaje o un correo basta; guárdalo).
- **Sin consentimiento, no guardes `bio`, `avatar` ni `links` en el YAML:** el repo es público (giscus lo exige). Bastan `id`, `name` y, si son públicos, `role` y `company`. Agrega el resto junto con `consentPublish: true`.
- Todas las URLs deben ser `https://`: el esquema y `pnpm validate:content` rechazan `http:` y `javascript:`.
- Fotos: cuadradas, WebP de unos 400×400 px, sin metadatos EXIF/GPS (`exiftool -all= foto.webp`), en `public/assets/images/speakers/`. Pre-commit rechaza archivos de más de 500 KB.

## Añadir un curso

`src/data/courses.yaml`. Cada entrada lleva un `id` único:

```yaml
- id: skill-builder-cloud-practitioner-essentials
  title: "AWS Cloud Practitioner Essentials"
  provider: "AWS Skill Builder"
  url: "https://…"
  cost: free                 # free | paid | freemium
  level: 100                 # 100 | 200 | 300 | 400
  language: es               # es | en | multi
  format: "Video a tu ritmo"
  certification: "CLF-C02"   # opcional
  durationHours: 6           # opcional
  official: true             # true si lo publica AWS
  tags: ["fundamentos"]
  description: "Por qué lo recomendamos, en una o dos frases."
  lastChecked: 2026-12-12    # fecha en que revisaste el enlace
```

Sin enlaces de afiliados. El workflow `Enlaces de cursos` revisa las URLs cada lunes y abre un issue `enlaces-rotos` si alguna falla. Al corregirla, actualiza `lastChecked`.

## Editar el roadmap

`src/data/roadmap.yaml` tiene una lista `tracks`. Cada track tiene `nodes`:

```yaml
tracks:
  - id: fundamentos
    title: "Fundamentos"
    tagline: "Tu primera certificación"
    color: caña              # caña | señal | atardecer | coral | lila
    nodes:
      - id: clf
        title: "Cloud Practitioner"
        certification: "CLF-C02"     # opcional
        summary: "Qué es la nube, servicios base, precios y seguridad."
        objectives:
          - "Explicar el modelo de responsabilidad compartida"
        estimatedHours: 20           # opcional
        courses: ["skill-builder-cloud-practitioner-essentials"]   # ids de courses.yaml
        talkTags: ["fundamentos"]    # muestra charlas con esos tags
        prerequisites: []            # ids de otros nodos
```

## Preguntas del reto diario y del arcade

`src/data/quiz.json`. Copia la estructura de una pregunta existente y cambia el contenido:

- Un `id` nuevo y único. No reutilices ids: el Pasaporte guarda en el navegador qué preguntas ya respondió cada persona.
- Una sola respuesta correcta, sin ambigüedad, verificada en la documentación de AWS.
- Explicación breve de por qué es la correcta, con enlace a la doc si es posible.
- Evita preguntas que caducan pronto (precios exactos, límites que cambian seguido).

## Eventos

No se editan a mano: `scripts/fetch-events.mjs` los trae del feed iCal de Meetup en cada deploy (cada 6 h). Para que un evento aparezca, publícalo en Meetup. Para forzar la actualización: `Actions ▸ Deploy Website ▸ Run workflow`.
