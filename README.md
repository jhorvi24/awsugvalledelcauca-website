# AWS User Group Valle del Cauca - Website

Website serverless para la comunidad AWS User Group Valle del Cauca, desplegado completamente en AWS usando infraestructura como codigo con Terraform.

## Arquitectura

```
┌─────────────┐     ┌──────────────────┐     ┌─────────────┐
│   Usuario   │────▶│   CloudFront     │────▶│  S3 Bucket  │
│  (Browser)  │     │  (CDN + HTTPS)   │     │  (Website)  │
└─────────────┘     └──────────────────┘     └─────────────┘
                            │
                    ┌───────┴────────┐
                    │  ACM Certificate│  (opcional, dominio custom)
                    └────────────────┘
```

**Servicios AWS utilizados:**
- **Amazon S3** - Almacenamiento del sitio web estatico
- **Amazon CloudFront** - CDN global con HTTPS
- **AWS ACM** - Certificado SSL/TLS (opcional, para dominio personalizado)
- **Origin Access Control (OAC)** - Acceso seguro de CloudFront a S3

## Estructura del Proyecto

```
.
├── src/                          # Codigo fuente del website
│   ├── index.html                # Pagina principal
│   ├── css/
│   │   └── styles.css            # Estilos (tema Valle del Cauca)
│   ├── js/
│   │   └── main.js               # JavaScript (animaciones, interactividad)
│   └── assets/
│       └── images/
│           ├── logo.png          # Logo del UG
│           └── banner-logo.png   # Logo para banner
├── terraform/                    # Infraestructura como codigo (solo infra)
│   ├── main.tf                   # S3 + CloudFront + ACM
│   ├── github-oidc.tf            # Rol OIDC para GitHub Actions
│   ├── variables.tf              # Variables de configuracion
│   ├── outputs.tf                # Outputs del despliegue
│   └── terraform.tfvars.example  # Ejemplo de variables
├── .github/workflows/
│   ├── ci.yml                    # Validaciones en Pull Requests
│   └── deploy.yml                # Despliegue a produccion (push a main)
├── .htmlvalidate.json            # Reglas de validacion HTML
├── package.json                  # Scripts de pruebas locales
└── README.md                     # Este archivo
```

## Requisitos Previos

- [Terraform](https://developer.hashicorp.com/terraform/install) >= 1.5.0
- [AWS CLI](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html) configurado con credenciales
- Cuenta AWS con permisos para crear S3, CloudFront y ACM

## Despliegue Rapido

### 1. Configurar variables

```bash
cd terraform
cp terraform.tfvars.example terraform.tfvars
```

Edita `terraform.tfvars` con tus valores. Como minimo, asegurate de que el `bucket_name` sea unico globalmente.

### 2. Inicializar Terraform

```bash
terraform init
```

### 3. Revisar el plan

```bash
terraform plan
```

### 4. Desplegar

```bash
terraform apply
```

Al finalizar, Terraform mostrara la URL de tu sitio web:

```
Outputs:

website_url = "https://d1234567890.cloudfront.net"
```

## Configuracion con Dominio Personalizado

Si tienes un dominio propio, descomenta y configura la variable `domain_name` en tu `terraform.tfvars`:

```hcl
domain_name = "awsugvalle.co"
```

Despues del despliegue:
1. Terraform creara un certificado ACM con validacion DNS
2. Agrega los registros CNAME que aparecen en la consola de ACM a tu DNS
3. Una vez validado el certificado, apunta tu dominio al CloudFront distribution

## Actualizar el Sitio Web

El contenido del sitio se despliega **por GitHub Actions, no por Terraform**. Para actualizarlo:

1. Modifica los archivos en `src/`.
2. Abre un Pull Request y espera a que el CI pase (ver [Flujo de Trabajo](#flujo-de-trabajo-probar-antes-de-producción)).
3. Fusiona a `main`. El workflow de deploy sube los cambios a S3 e invalida CloudFront automáticamente.

> Terraform **ya no** sube los archivos de `src/`. Solo gestiona la infraestructura. Esto evita conflictos entre el `terraform apply` y el `aws s3 sync` de GitHub Actions.

## Invalidar Cache Manualmente

```bash
aws cloudfront create-invalidation \
  --distribution-id $(terraform output -raw cloudfront_distribution_id) \
  --paths "/*"
```

## Desarrollo Local

Para ver el sitio localmente antes de desplegar:

```bash
npm run serve
# Alternativas:
#   cd src && python -m http.server 8000
#   npx serve src
```

Abre http://localhost:8000 en tu navegador.

## Flujo de Trabajo: Probar Antes de Producción

Este proyecto separa responsabilidades para un despliegue seguro:

- **Terraform** gestiona **solo la infraestructura** (S3, CloudFront, ACM, rol OIDC).
- **GitHub Actions** gestiona **solo el contenido** del sitio (`src/` -> S3 + invalidación de CloudFront).

El principio es simple: **nada llega a producción sin pasar antes por validaciones**. El despliegue a producción ocurre únicamente al fusionar cambios a `main`.

```
  rama feature ──► Pull Request ──► CI valida ──► merge a main ──► Deploy a producción
   (local)          (ci.yml)      (automático)                       (deploy.yml)
```

### Paso a paso recomendado

**1. Crea una rama de trabajo**

```bash
git checkout -b feature/mi-cambio
```

**2. Haz tus cambios en `src/`** (HTML, CSS, JS, imágenes).

**3. Prueba localmente (pre-producción, en tu máquina)**

```bash
# Ver el sitio en el navegador
npm run serve            # http://localhost:8000

# Validar el HTML (mismo chequeo que corre el CI)
npm run validate:html

# Validar enlaces internos rotos (opcional, requiere el sitio servido)
npm run validate:links
```

Si vas a tocar infraestructura, valida también el Terraform:

```bash
cd terraform
terraform fmt -recursive     # formatea
terraform validate           # revisa sintaxis
terraform plan               # previsualiza cambios (no aplica nada)
```

**4. Sube tu rama y abre un Pull Request hacia `main`**

```bash
git add .
git commit -m "feat: descripcion del cambio"
git push -u origin feature/mi-cambio
```

Al abrir el PR se ejecuta **automáticamente** el workflow `ci.yml`, que:
- Valida el HTML del sitio.
- Verifica enlaces internos.
- Corre `terraform fmt`, `validate` y (si está configurado) `plan`, y comenta el resultado en el PR.

**5. Revisa que el CI pase en verde** antes de fusionar. Aquí es donde "pruebas antes de que vaya a producción": el PR es tu entorno de verificación.

**6. Fusiona el PR a `main`.** Esto dispara el workflow `deploy.yml`, que valida de nuevo y despliega a producción (S3 + invalidación de CloudFront).

### Workflows de CI/CD

| Workflow | Archivo | Se dispara en | Qué hace |
|----------|---------|---------------|----------|
| **CI - Validaciones** | `.github/workflows/ci.yml` | Pull Requests a `main` y pushes a otras ramas | Valida HTML, enlaces, formato y sintaxis de Terraform. Comenta el `plan` en el PR. **No despliega.** |
| **Deploy Producción** | `.github/workflows/deploy.yml` | Push/merge a `main` (cambios en `src/`) o manual | Valida y despliega a S3 + invalida CloudFront. |

### Configurar el despliegue automático (una sola vez)

**1. Crea el rol OIDC con Terraform.** En tu `terraform.tfvars` define tu repositorio:

```hcl
github_repository = "tu-org/tu-repo"   # formato owner/repo
```

Aplica y obtén el ARN del rol:

```bash
cd terraform
terraform apply
terraform output github_actions_role_arn
terraform output cloudfront_distribution_id
```

**2. Configura los secrets en GitHub** (`Settings ▸ Secrets and variables ▸ Actions`):

| Secret | Valor | Requerido |
|--------|-------|-----------|
| `AWS_ROLE_ARN` | Output `github_actions_role_arn` | Sí (deploy) |
| `CLOUDFRONT_DISTRIBUTION_ID` | Output `cloudfront_distribution_id` | Sí (deploy) |
| `AWS_PLAN_ROLE_ARN` | ARN de un rol de solo lectura para `terraform plan` en PRs | Opcional |

**3. (Recomendado) Protege el entorno `production`** en `Settings ▸ Environments ▸ production`, agregando revisores obligatorios. Así cada deploy a producción requiere aprobación manual, aunque el merge a `main` sea automático.

**4. Primer despliegue del contenido.** Como Terraform ya no sube los archivos, ejecuta el workflow `Deploy Website (Producción)` manualmente desde la pestaña **Actions ▸ Run workflow**, o simplemente haz push a `main`.

## Destruir Infraestructura

Para eliminar todos los recursos creados:

```bash
cd terraform
terraform destroy
```

## Costos Estimados

Esta arquitectura serverless es muy economica:

| Servicio | Costo Estimado |
|----------|---------------|
| S3 | ~$0.023/GB/mes (almacenamiento) |
| CloudFront | Gratis hasta 1TB/mes (Free Tier) |
| ACM | Gratuito para certificados publicos |

Para un sitio con bajo trafico como un User Group, el costo mensual estimado es **< $1 USD**.

## Personalizar

### Eventos
Edita la seccion `events-container` en `src/index.html` para actualizar los proximos eventos.

### Redes Sociales
Actualiza los enlaces de Meetup, YouTube, LinkedIn y Twitter en `src/index.html`.

### Colores y Tema
Los colores se definen como variables CSS en `src/css/styles.css`:

```css
:root {
    --aws-orange: #FF9900;
    --valle-green: #1B8C3D;
    --aws-dark: #232F3E;
}
```

## Contribuir

1. Fork este repositorio
2. Crea una rama (`git checkout -b feature/nueva-funcionalidad`)
3. Commit tus cambios (`git commit -m 'Agrega nueva funcionalidad'`)
4. Push a la rama (`git push origin feature/nueva-funcionalidad`)
5. Abre un Pull Request

## Licencia

Este proyecto es open source bajo la licencia MIT.

---

Hecho con :cloud: por la comunidad **AWS User Group Valle del Cauca**
