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
│           └── aws-ug-valle-logo.svg  # Logo del UG
├── terraform/                    # Infraestructura como codigo
│   ├── main.tf                   # Recursos principales
│   ├── variables.tf              # Variables de configuracion
│   ├── outputs.tf                # Outputs del despliegue
│   └── terraform.tfvars.example  # Ejemplo de variables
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

Para actualizar el contenido del website:

1. Modifica los archivos en `src/`
2. Ejecuta:

```bash
cd terraform
terraform apply
```

Terraform detectara los cambios en los archivos, los subira a S3 y creara una invalidacion de cache en CloudFront.

## Invalidar Cache Manualmente

```bash
aws cloudfront create-invalidation \
  --distribution-id $(terraform output -raw cloudfront_distribution_id) \
  --paths "/*"
```

## Desarrollo Local

Para ver el sitio localmente antes de desplegar:

```bash
cd src
python -m http.server 8000
# o
npx serve .
```

Abre http://localhost:8000 en tu navegador.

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
