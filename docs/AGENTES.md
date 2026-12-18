# Trabajar con agentes (Claude Code)

La v2 se construyó y se auditó con Claude Code, usando subagentes en paralelo. Esta guía explica cómo está preparado el repo para trabajar con agentes, qué reglas deben seguir y cómo repetir las auditorías.

## Qué lee un agente al entrar

| Archivo | Para qué |
|---|---|
| `CLAUDE.md` | Contexto del proyecto: qué es, comandos, arquitectura resumida y convenciones. Claude Code lo carga automáticamente |
| `docs/ARQUITECTURA.md`, `docs/DISENO.md`, `docs/PASAPORTE.md` | Detalle técnico, sistema visual y gamificación |
| `.claude/skills/web-design-guidelines/` | Skill con las reglas de interfaz de Vercel (versión fijada por commit y SHA-256) para auditar cambios visuales. Se invoca con `/web-design-guidelines` |
| `claude/` (sin versionar) | Plan original del proyecto (`PLAYBOOK`, `DESIGN.md` de partida). La versión vigente del diseño es `docs/DISENO.md` |

Otras herramientas que se usaron:
- El plugin `frontend-design`, para la dirección visual.
- Playwright (`playwright-core` con Chromium headless), para pruebas en el navegador y capturas.
- axe-core, para la accesibilidad.
- Lighthouse, para el rendimiento.

## Reglas para agentes (y personas)

1. **Rama y PR.** Nunca se trabaja en `main`: un merge a `main` despliega a producción. **No hacer push ni abrir PRs sin aprobación de quien mantiene el repo**, y nunca fusionar un PR.
2. **Infraestructura:** el agente edita Terraform y corre `fmt`, `validate` e `init -backend=false`, pero **no ejecuta `terraform plan` ni `apply` contra AWS**. Eso lo hace a mano quien tiene el state.
3. **Gate:** `pnpm test` en verde antes de cada commit. Si tocaste contenido, corre también `pnpm validate:content`.
4. **Datos reales:** no inventar cifras, asistentes, testimonios ni autorías. Si algo no lo hizo la comunidad, no se le atribuye.
5. **Privacidad:**
   - no cambiar `consentPublish` sin consentimiento explícito de la persona;
   - no enviar datos personales ni del repo a servicios externos;
   - no commitear `.env`, `terraform.tfvars`, el state ni `.claude/settings.local.json`.
6. **Seguridad:**
   - todo dato externo o de `localStorage` se sanea antes de llegar al DOM;
   - si aparece un `<script>` inline nuevo, su hash va en la CSP (`pnpm validate:csp`);
   - antes de incluir código de terceros, se lee completo.
7. **Diseño y accesibilidad:** seguir [DISENO.md](DISENO.md) (foco visible, 44 px táctiles, movimiento reducido, AA en los dos temas). El presupuesto de JS es de 50 KB gzip por página.
8. **Commits:** Conventional Commits, en español, con un cuerpo que explique el porqué.
9. **Honestidad en el reporte:** si una prueba falla o algo quedó sin verificar, se dice. Los subagentes marcan «no verificado» o «no medido» lo que no comprobaron.

## Flujo de trabajo con subagentes

Para tareas grandes, el agente principal divide el trabajo en subagentes **independientes y en paralelo**, cada uno con un alcance y una salida definidos. El patrón que usamos:

```
Agente principal
  ├─ explora el repo y arma el plan (fases con prioridad)
  ├─ lanza N subagentes en paralelo (solo lectura para auditar, o con alcance acotado para construir)
  ├─ consolida los informes: elimina duplicados, verifica las afirmaciones críticas y prioriza
  ├─ presenta el plan a la persona y espera su aprobación
  └─ ejecuta por fases: cambio → pnpm test → prueba en el navegador → un commit por fase
```

Lo que aprendimos:
- **Darle a cada subagente el contexto que no tiene:** rutas, qué ya se corrigió (para que lo verifique en lugar de reportarlo como nuevo), las herramientas disponibles y las reglas de solo lectura.
- **Pedir un formato de entrega fijo:**
  - resumen;
  - verificación de lo anterior;
  - hallazgos con id, severidad, `archivo:línea`, evidencia, arreglo y esfuerzo.
- **Las corridas largas (Lighthouse, renders) pueden colgarse** si el equipo se suspende. Si un subagente se corta, se reanuda con un mensaje pidiéndole que entregue con lo que tenga, en lugar de empezar de nuevo.
- **El agente principal verifica antes de aplicar.** Una prueba que dice «foco tapado» puede ser un falso positivo de la propia prueba.

## Repetir las auditorías

Conviene cada trimestre, o antes de un cambio grande. Se lanzan tres subagentes en paralelo, todos **de solo lectura**: no editan el repo ni hacen commits, y escriben solo en una carpeta temporal.

Preparación común:

```bash
pnpm build && pnpm preview --port 4322    # sitio de producción local en http://127.0.0.1:4322
```

### Plantilla: auditoría de diseño, UX y accesibilidad

> Eres auditor de diseño, UX y accesibilidad del sitio AWS UG Valle del Cauca (repo: `<ruta>`). Responde en español. Lee `CLAUDE.md`, `docs/DISENO.md` y `.claude/skills/web-design-guidelines/references/command.md`.
>
> Revisa todas las páginas en escritorio (1280×800) y móvil (iPhone 13 y SE), en los dos temas y con `prefers-reduced-motion`, usando Playwright contra http://127.0.0.1:4322. Corre axe-core (WCAG 2.2 AA).
>
> Criterios:
> - jerarquía y consistencia;
> - estados vacíos y de error;
> - foco y orden de tabulación;
> - ARIA;
> - contraste;
> - objetivos de 44 px;
> - desbordamiento horizontal;
> - microcopy coherente entre acción y toast;
> - que la gamificación se entienda;
> - solo cifras reales.
>
> Ya corregido (verifícalo, no lo reportes como nuevo): `<lista>`.
>
> SOLO LECTURA. Entrega:
> 1. Resumen.
> 2. Verificación de lo corregido.
> 3. Hallazgos `D-01…` con severidad, `archivo:línea`, evidencia (captura), arreglo y esfuerzo S/M/L, ordenados por impacto.

### Plantilla: auditoría de seguridad

> Eres auditor de seguridad (AppSec, cloud y CI/CD) del sitio AWS UG Valle del Cauca. Lee `CLAUDE.md`, `docs/ARQUITECTURA.md § 9` y `docs/DEPLOY.md`.
>
> Revisa:
> - XSS: `innerHTML`, `set:html`, paleta, terminal, toasts, parámetros de URL, datos de Meetup y Discussions, importación del pasaporte;
> - Terraform: OAC, política del bucket, headers, CloudFront Function, trust de OIDC;
> - workflows: inyección `${{ }}`, permisos, secretos;
> - dependencias: `pnpm audit`;
> - secretos en el historial;
> - CSP frente a lo que el sitio carga.
>
> Intenta romper las defensas existentes (fuzzing del pasaporte). No ejecutes nada contra AWS ni envíes datos a servicios externos.
>
> SOLO LECTURA. Entrega:
> 1. Riesgo global.
> 2. Verificación de lo corregido.
> 3. Hallazgos `S-01…` con severidad real, escenario de explotación, PoC, arreglo y esfuerzo.

### Plantilla: auditoría de rendimiento

> Eres auditor de rendimiento web del sitio AWS UG Valle del Cauca. Presupuesto: 50 KB de JS gzip por página.
>
> Mide con Lighthouse (móvil y escritorio, 3 corridas por página, reporta la mediana) en todas las páginas, contra http://127.0.0.1:4322. Revisa:
> - peso de JS y CSS por página;
> - fuentes;
> - imágenes;
> - long tasks;
> - CPU de las animaciones (`hero-network`, roadmap);
> - memoria entre navegaciones;
> - Pagefind;
> - headers de caché en `deploy.yml`.
>
> Compara con las mediciones previas de `docs/AUDITORIAS.md`. Todo local; nada especulativo sin medir.
>
> Puedes regenerar `dist/` con `pnpm build`, pero no editar el código. Entrega:
> 1. Resumen.
> 2. Tabla de métricas.
> 3. Verificación de lo corregido.
> 4. Hallazgos `P-01…` con medición, ahorro estimado, arreglo y esfuerzo, ordenados por impacto en móviles de gama media con 4G.

Después, el agente principal consolida los tres informes en un plan por fases (A: lo que más se nota con poco esfuerzo · B: accesibilidad y pulido · C: endurecimiento que requiere `terraform apply` · D: más esfuerzo, beneficio menor) y lo presenta para aprobación. El historial de rondas está en [AUDITORIAS.md](AUDITORIAS.md).

## Video de presentación

`promo/` contiene una composición de motion graphics (HTML + GSAP con una línea de tiempo pausada) y una música chiptune generada por código. Se renderiza fotograma a fotograma con Playwright y se une con ffmpeg. Pasos en [promo/README.md](../promo/README.md). El MP4 resultante (`promo/out/`) no se versiona.
