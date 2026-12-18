# ============================================
# GitHub Actions OIDC - Deploy Role
# Permite a GitHub Actions desplegar sin access keys
# ============================================

# OIDC Provider para GitHub
resource "aws_iam_openid_connect_provider" "github" {
  count = var.github_repository != "" ? 1 : 0

  url            = "https://token.actions.githubusercontent.com"
  client_id_list = ["sts.amazonaws.com"]
  thumbprint_list = [
    "6938fd4d98bab03faadb97b34396831e3780aea1",
    "1c58a3a8518e8759bf075b76b750d4f2df264fcd"
  ]

  tags = {
    Name = "${var.project_name}-github-oidc"
  }
}

# IAM Role que GitHub Actions asumira
resource "aws_iam_role" "github_actions" {
  count = var.github_repository != "" ? 1 : 0

  name = "${var.project_name}-github-actions-deploy"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Principal = {
          Federated = aws_iam_openid_connect_provider.github[0].arn
        }
        Action = "sts:AssumeRoleWithWebIdentity"
        Condition = {
          StringEquals = {
            "token.actions.githubusercontent.com:aud" = "sts.amazonaws.com"
            # Refuerzo sobre el claim `repository`, que es estable y
            # legible (owner/repo), independiente de los IDs.
            "token.actions.githubusercontent.com:repository" = var.github_repository
          }
          # AWS EXIGE que el provider OIDC de GitHub tenga una condicion
          # acotada sobre `sub` (o `job_workflow_ref`); no acepta una
          # trust policy que solo valide `repository`.
          #
          # GitHub emite "immutable subject claims", donde el `sub` intercala
          # IDs numericos inmutables:
          #   repo:owner@<owner_id>/repo@<repo_id>:environment:production
          # Fijamos esos IDs (variables github_owner_id y github_repository_id):
          # si el repo o la cuenta se renombran y alguien reclama el nombre
          # (repo-jacking), su token trae otros IDs y no puede asumir el rol.
          StringLike = {
            "token.actions.githubusercontent.com:sub" = "repo:${split("/", var.github_repository)[0]}@${coalesce(var.github_owner_id, "*")}/${split("/", var.github_repository)[1]}@${coalesce(var.github_repository_id, "*")}:environment:production"
          }
        }
      }
    ]
  })

  tags = {
    Name = "${var.project_name}-github-actions-deploy"
  }
}

# Politica: permisos para S3 sync y CloudFront invalidation
resource "aws_iam_role_policy" "github_actions_deploy" {
  count = var.github_repository != "" ? 1 : 0

  name = "${var.project_name}-deploy-policy"
  role = aws_iam_role.github_actions[0].id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid    = "S3SyncPermissions"
        Effect = "Allow"
        Action = [
          "s3:PutObject",
          "s3:GetObject",
          "s3:DeleteObject",
          "s3:ListBucket"
        ]
        Resource = [
          aws_s3_bucket.website.arn,
          "${aws_s3_bucket.website.arn}/*"
        ]
      },
      {
        Sid    = "CloudFrontInvalidation"
        Effect = "Allow"
        Action = [
          "cloudfront:CreateInvalidation",
          "cloudfront:GetInvalidation"
        ]
        Resource = aws_cloudfront_distribution.website.arn
      }
    ]
  })
}
