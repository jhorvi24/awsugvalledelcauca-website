# ============================================
# Variables - AWS UG Valle del Cauca Website
# ============================================

variable "aws_region" {
  description = "AWS region for the infrastructure"
  type        = string
  default     = "us-east-1"
}

variable "environment" {
  description = "Environment name (e.g., prod, staging, dev)"
  type        = string
  default     = "prod"

  validation {
    condition     = contains(["prod", "staging", "dev"], var.environment)
    error_message = "Environment must be one of: prod, staging, dev."
  }
}

variable "project_name" {
  description = "Project name used for resource naming"
  type        = string
  default     = "aws-ug-valle"
}

variable "bucket_name" {
  description = "S3 bucket name for the website. Must be globally unique."
  type        = string
  default     = "aws-ug-valle-del-cauca-website"

  validation {
    condition     = can(regex("^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$", var.bucket_name))
    error_message = "Bucket name must be between 3 and 63 characters, start and end with a letter or number, and contain only lowercase letters, numbers, hyphens, and dots."
  }
}

variable "domain_name" {
  description = "Custom domain name for the website (leave empty to use CloudFront default domain)"
  type        = string
  default     = ""
}

variable "cloudfront_price_class" {
  description = "CloudFront distribution price class"
  type        = string
  default     = "PriceClass_100"

  validation {
    condition     = contains(["PriceClass_100", "PriceClass_200", "PriceClass_All"], var.cloudfront_price_class)
    error_message = "Price class must be one of: PriceClass_100, PriceClass_200, PriceClass_All."
  }
}


variable "github_repository" {
  description = "GitHub repository in format 'owner/repo' for OIDC deploy role (leave empty to skip)"
  type        = string
  default     = ""
}

variable "github_owner_id" {
  description = "ID numerico (inmutable) del owner del repo. Fija el `sub` de OIDC contra repo-jacking. Vacio = comodin."
  type        = string
  default     = "86803333"
}

variable "github_repository_id" {
  description = "ID numerico (inmutable) del repo. Ver: gh api repos/OWNER/REPO --jq .id. Vacio = comodin."
  type        = string
  default     = "1348048481"
}

variable "cloud_quest_allowed_origin" {
  description = "Origin permitido para CORS del formulario de Cloud Quest (dominio del sitio)"
  type        = string
  default     = "https://da042ub4wnf7j.cloudfront.net"
}
