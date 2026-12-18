# ============================================
# AWS UG Valle del Cauca - Serverless Website
# Infrastructure: S3 + CloudFront (Function + headers) + ACM
# ============================================

terraform {
  required_version = ">= 1.5.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.62"
    }
    archive = {
      source  = "hashicorp/archive"
      version = "~> 2.4"
    }
  }

  # Uncomment to use remote state
  # backend "s3" {
  #   bucket = "your-terraform-state-bucket"
  #   key    = "aws-ug-valle/website/terraform.tfstate"
  #   region = "us-east-1"
  # }
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project     = "aws-ug-valle-website"
      Environment = var.environment
      ManagedBy   = "terraform"
    }
  }
}

# Provider for us-east-1 (required for CloudFront ACM certificates)
provider "aws" {
  alias  = "us_east_1"
  region = "us-east-1"

  default_tags {
    tags = {
      Project     = "aws-ug-valle-website"
      Environment = var.environment
      ManagedBy   = "terraform"
    }
  }
}

# ============================================
# S3 Bucket - Static Website Hosting
# ============================================

resource "aws_s3_bucket" "website" {
  bucket = var.bucket_name
  # Las versiones del bucket son el rollback de emergencia: un destroy o un
  # cambio de nombre no debe poder borrarlas de un plumazo.
  force_destroy = false

  lifecycle {
    prevent_destroy = true
  }

  tags = {
    Name = "AWS UG Valle del Cauca Website"
  }
}

# Sin aws_s3_bucket_website_configuration: CloudFront entra por el endpoint REST
# regional con OAC (bucket privado). El hosting web de S3 no se usa y abria una
# segunda forma de servir el contenido.

resource "aws_s3_bucket_versioning" "website" {
  bucket = aws_s3_bucket.website.id

  versioning_configuration {
    status = "Enabled"
  }
}

# El deploy (push + cron cada 6 h) re-sube el HTML en cada ejecucion y cada
# subida crea una version nueva. Sin esta regla el bucket crece sin limite.
# Se conservan 30 dias de versiones anteriores (y al menos las 5 mas
# recientes) para poder hacer rollback (ver docs/DEPLOY.md).
resource "aws_s3_bucket_lifecycle_configuration" "website" {
  bucket = aws_s3_bucket.website.id

  rule {
    id     = "expirar-versiones-antiguas"
    status = "Enabled"

    filter {}

    noncurrent_version_expiration {
      noncurrent_days           = 30
      newer_noncurrent_versions = 5
    }

    abort_incomplete_multipart_upload {
      days_after_initiation = 7
    }
  }

  rule {
    id     = "limpiar-delete-markers"
    status = "Enabled"

    filter {}

    expiration {
      expired_object_delete_marker = true
    }
  }

  depends_on = [aws_s3_bucket_versioning.website]
}

resource "aws_s3_bucket_public_access_block" "website" {
  bucket = aws_s3_bucket.website.id

  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

# ============================================
# CloudFront Origin Access Control
# ============================================

resource "aws_cloudfront_origin_access_control" "website" {
  name                              = "${var.project_name}-oac"
  description                       = "OAC for AWS UG Valle del Cauca Website"
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

# ============================================
# S3 Bucket Policy - Allow CloudFront Access
# ============================================

resource "aws_s3_bucket_policy" "website" {
  bucket = aws_s3_bucket.website.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid    = "AllowCloudFrontServicePrincipal"
        Effect = "Allow"
        Principal = {
          Service = "cloudfront.amazonaws.com"
        }
        Action   = "s3:GetObject"
        Resource = "${aws_s3_bucket.website.arn}/*"
        Condition = {
          StringEquals = {
            "AWS:SourceArn" = aws_cloudfront_distribution.website.arn
          }
        }
      },
      {
        # Cualquier acceso al bucket por HTTP plano se rechaza (CloudFront y el CLI usan HTTPS)
        Sid       = "DenyInsecureTransport"
        Effect    = "Deny"
        Principal = "*"
        Action    = "s3:*"
        Resource = [
          aws_s3_bucket.website.arn,
          "${aws_s3_bucket.website.arn}/*",
        ]
        Condition = {
          Bool = {
            "aws:SecureTransport" = "false"
          }
        }
      }
    ]
  })
}

# ============================================
# ACM Certificate (Optional - for custom domain)
# ============================================

resource "aws_acm_certificate" "website" {
  count    = var.domain_name != "" ? 1 : 0
  provider = aws.us_east_1

  domain_name       = var.domain_name
  validation_method = "DNS"

  subject_alternative_names = [
    "www.${var.domain_name}"
  ]

  lifecycle {
    create_before_destroy = true
  }

  tags = {
    Name = "${var.project_name}-certificate"
  }
}

# ============================================
# CloudFront - Politicas gestionadas y locales
# ============================================

# Politica de cache gestionada por AWS "CachingOptimized":
#   - Respeta el Cache-Control que sube el workflow de deploy
#     (min 1 s, default 1 dia, max 1 ano).
#   - Sin query strings ni cookies en la cache key.
#   - Habilita compresion Gzip y Brotli (con forwarded_values solo habia Gzip).
data "aws_cloudfront_cache_policy" "caching_optimized" {
  name = "Managed-CachingOptimized"
}

locals {
  s3_origin_id = "S3-${var.bucket_name}"

  # Content-Security-Policy (modo Report-Only). Cada origen esta justificado:
  csp_directives = [
    "default-src 'self'",
    # script-src (sin 'unsafe-inline'):
    #   sha256-...           -> unico script inline: el anti-flash del tema (BaseLayout).
    #                           Si se edita, `node scripts/check-csp-hashes.mjs --print`
    #                           da el hash nuevo; el CI falla si no coincide.
    #   'wasm-unsafe-eval'   -> Pagefind (busqueda) compila su indice en WebAssembly.
    #   GoatCounter se sirve desde /assets/js (copia local revisada): no hace falta gc.zgo.at.
    #   https://giscus.app   -> client.js de giscus (comentarios de charlas).
    "script-src 'self' 'sha256-9XSDpbwYd6FAQukmuDDqumHhXNUhYWX+sj/Ee/hlFzs=' 'wasm-unsafe-eval' https://giscus.app",
    # style-src: 'unsafe-inline' por los atributos style de Astro/Tailwind (riesgo bajo:
    # no ejecuta codigo). https://giscus.app -> client.js agrega su default.css con <link>.
    "style-src 'self' 'unsafe-inline' https://giscus.app",
    # img-src:
    #   data:                               -> SVG/placeholder inline.
    #   https://i.ytimg.com                 -> miniaturas del embed lite de YouTube.
    #   https://avatars.githubusercontent.com -> avatares en la lista de discusiones.
    #   https://ugvalledelcauca.goatcounter.com -> pixel de respaldo de GoatCounter.
    "img-src 'self' data: https://i.ytimg.com https://avatars.githubusercontent.com https://ugvalledelcauca.goatcounter.com",
    # Fuentes self-hosted: solo el propio origen.
    "font-src 'self'",
    # connect-src: GoatCounter envia la visita con sendBeacon/fetch a su endpoint /count.
    "connect-src 'self' https://ugvalledelcauca.goatcounter.com",
    # frame-src: iframe de giscus y reproductor de YouTube sin cookies.
    "frame-src https://giscus.app https://www.youtube-nocookie.com",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "manifest-src 'self'",
    "worker-src 'self' blob:",
  ]

  # Permissions-Policy: desactiva APIs sensibles que el sitio no usa y
  # limita las que necesita el reproductor de YouTube a ese origen.
  permissions_policy = join(", ", [
    "camera=()",
    "microphone=()",
    "geolocation=()",
    "payment=()",
    "usb=()",
    "browsing-topics=()",
    "autoplay=(self \"https://www.youtube-nocookie.com\")",
    "encrypted-media=(self \"https://www.youtube-nocookie.com\")",
    "fullscreen=(self \"https://www.youtube-nocookie.com\")",
    "picture-in-picture=(self \"https://www.youtube-nocookie.com\")",
  ])
}

# ============================================
# CloudFront Function - URLs limpias + www -> apex
# ============================================

resource "aws_cloudfront_function" "url_rewrite" {
  name    = "${var.project_name}-url-rewrite"
  runtime = "cloudfront-js-2.0"
  comment = "Reescribe /x/ y /x a /x/index.html; redirige www al apex"
  publish = true
  code = templatefile("${path.module}/functions/url-rewrite.js", {
    apex_domain = var.domain_name
  })
}

# ============================================
# CloudFront Response Headers Policy - Seguridad
# ============================================

resource "aws_cloudfront_response_headers_policy" "security" {
  name    = "${var.project_name}-security-headers"
  comment = "HSTS, nosniff, referrer, frame, permissions, COOP y CSP (Report-Only)"

  security_headers_config {
    strict_transport_security {
      access_control_max_age_sec = 31536000
      include_subdomains         = true
      preload                    = false
      override                   = true
    }

    content_type_options {
      override = true
    }

    referrer_policy {
      referrer_policy = "strict-origin-when-cross-origin"
      override        = true
    }

    frame_options {
      frame_option = "DENY"
      override     = true
    }
  }

  custom_headers_config {
    items {
      header   = "Permissions-Policy"
      value    = local.permissions_policy
      override = true
    }

    # Aísla la pestaña de ventanas de otros orígenes (sin window.opener cruzado).
    items {
      header   = "Cross-Origin-Opener-Policy"
      value    = "same-origin"
      override = true
    }

    # Report-Only: el navegador reporta violaciones en la consola pero NO
    # bloquea nada. Para pasarla a enforce, ver docs/DEPLOY.md.
    items {
      header   = "Content-Security-Policy-Report-Only"
      value    = join("; ", local.csp_directives)
      override = true
    }
  }
}

# ============================================
# CloudFront Distribution
# ============================================

resource "aws_cloudfront_distribution" "website" {
  enabled             = true
  is_ipv6_enabled     = true
  http_version        = "http2and3"
  default_root_object = "index.html"
  comment             = "AWS UG Valle del Cauca Website"
  price_class         = var.cloudfront_price_class
  aliases             = var.domain_name != "" ? [var.domain_name, "www.${var.domain_name}"] : []

  origin {
    domain_name              = aws_s3_bucket.website.bucket_regional_domain_name
    origin_id                = local.s3_origin_id
    origin_access_control_id = aws_cloudfront_origin_access_control.website.id
  }

  # Paginas HTML y resto del sitio. El TTL real lo marca el Cache-Control
  # que sube el workflow (HTML: max-age=0 para el navegador, s-maxage corto
  # para CloudFront; cada deploy invalida /*).
  default_cache_behavior {
    allowed_methods            = ["GET", "HEAD", "OPTIONS"]
    cached_methods             = ["GET", "HEAD"]
    target_origin_id           = local.s3_origin_id
    cache_policy_id            = data.aws_cloudfront_cache_policy.caching_optimized.id
    response_headers_policy_id = aws_cloudfront_response_headers_policy.security.id
    viewer_protocol_policy     = "redirect-to-https"
    compress                   = true

    function_association {
      event_type   = "viewer-request"
      function_arn = aws_cloudfront_function.url_rewrite.arn
    }
  }

  # Assets con hash de Astro (JS/CSS/imagenes optimizadas): immutable, 1 ano.
  # Sin function_association: nunca necesitan reescritura de URL.
  ordered_cache_behavior {
    path_pattern               = "/_astro/*"
    allowed_methods            = ["GET", "HEAD"]
    cached_methods             = ["GET", "HEAD"]
    target_origin_id           = local.s3_origin_id
    cache_policy_id            = data.aws_cloudfront_cache_policy.caching_optimized.id
    response_headers_policy_id = aws_cloudfront_response_headers_policy.security.id
    viewer_protocol_policy     = "redirect-to-https"
    compress                   = true
  }

  # Imagenes y fuentes estaticas de public/assets (TTL segun Cache-Control).
  ordered_cache_behavior {
    path_pattern               = "/assets/*"
    allowed_methods            = ["GET", "HEAD"]
    cached_methods             = ["GET", "HEAD"]
    target_origin_id           = local.s3_origin_id
    cache_policy_id            = data.aws_cloudfront_cache_policy.caching_optimized.id
    response_headers_policy_id = aws_cloudfront_response_headers_policy.security.id
    viewer_protocol_policy     = "redirect-to-https"
    compress                   = true
  }

  # Sitio multipagina: una ruta inexistente muestra la pagina 404 de Astro
  # con codigo 404 real. S3 con OAC responde 403 (no 404) cuando el objeto
  # no existe, porque CloudFront no tiene s3:ListBucket; por eso se mapean
  # ambos codigos.
  custom_error_response {
    error_code            = 403
    response_code         = 404
    response_page_path    = "/404.html"
    error_caching_min_ttl = 60
  }

  custom_error_response {
    error_code            = 404
    response_code         = 404
    response_page_path    = "/404.html"
    error_caching_min_ttl = 60
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  viewer_certificate {
    cloudfront_default_certificate = var.domain_name == "" ? true : false
    acm_certificate_arn            = var.domain_name != "" ? aws_acm_certificate.website[0].arn : null
    ssl_support_method             = var.domain_name != "" ? "sni-only" : null
    minimum_protocol_version       = var.domain_name != "" ? "TLSv1.2_2021" : "TLSv1"
  }

  tags = {
    Name = "${var.project_name}-distribution"
  }
}

# ============================================
# Contenido del sitio (dist/ de Astro) -> gestionado por GitHub Actions
# ============================================
#
# La subida de los archivos de `dist/` a S3 y la invalidacion de
# CloudFront NO se hacen desde Terraform a proposito.
#
# Responsabilidades separadas:
#   - Terraform      => infraestructura (S3, CloudFront, ACM, OIDC)
#   - GitHub Actions => contenido (aws s3 sync + invalidacion)
#
# Esto evita que ambos mecanismos se pisen: el `--delete` del sync
# de GitHub Actions borraria objetos que Terraform cree gestionar,
# provocando diffs perpetuos en cada `terraform apply`.
#
# Para el primer despliegue del contenido puedes ejecutar el
# workflow "Deploy Website" manualmente (workflow_dispatch) o hacer
# un push a `main`. Ver README para el detalle.
