# ============================================
# Outputs - AWS UG Valle del Cauca Website
# ============================================

output "website_url" {
  description = "CloudFront distribution URL for the website"
  value       = "https://${aws_cloudfront_distribution.website.domain_name}"
}

output "cloudfront_distribution_id" {
  description = "CloudFront distribution ID (useful for cache invalidation)"
  value       = aws_cloudfront_distribution.website.id
}

output "cloudfront_domain_name" {
  description = "CloudFront distribution domain name"
  value       = aws_cloudfront_distribution.website.domain_name
}

output "s3_bucket_name" {
  description = "Name of the S3 bucket hosting the website"
  value       = aws_s3_bucket.website.id
}

output "s3_bucket_arn" {
  description = "ARN of the S3 bucket"
  value       = aws_s3_bucket.website.arn
}

output "acm_certificate_arn" {
  description = "ARN of the ACM certificate (if custom domain is configured)"
  value       = var.domain_name != "" ? aws_acm_certificate.website[0].arn : "N/A - No custom domain configured"
}

output "custom_domain_url" {
  description = "Custom domain URL (if configured)"
  value       = var.domain_name != "" ? "https://${var.domain_name}" : "N/A - Using CloudFront default domain"
}


output "github_actions_role_arn" {
  description = "ARN of the IAM role for GitHub Actions (configure as AWS_ROLE_ARN secret in GitHub)"
  value       = var.github_repository != "" ? aws_iam_role.github_actions[0].arn : "N/A - No GitHub repository configured"
}

#output "cloud_quest_api_endpoint" {
#  description = "URL base del API de registro de Cloud Quest (usar + /register en el frontend)"
#  value       = aws_apigatewayv2_api.cloud_quest.api_endpoint
#}

#output "cloud_quest_register_url" {
#  description = "URL completa del endpoint POST de registro de Cloud Quest"
#  value       = "${aws_apigatewayv2_api.cloud_quest.api_endpoint}/register"
#}

#output "cloud_quest_dynamodb_table" {
#  description = "Nombre de la tabla DynamoDB con los registros de Cloud Quest"
#  value       = aws_dynamodb_table.registrations.name
#}
