# ============================================
# Cloud Quest - Registro Serverless
# API Gateway (HTTP API) + Lambda + DynamoDB
# ============================================

# --------------------------------------------
# DynamoDB - almacena los registros
# --------------------------------------------
resource "aws_dynamodb_table" "registrations" {
  name         = "${var.project_name}-cloud-quest-registrations"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "email"

  attribute {
    name = "email"
    type = "S"
  }

  point_in_time_recovery {
    enabled = true
  }

  tags = {
    Name  = "${var.project_name}-cloud-quest-registrations"
    Event = "cloud-quest"
  }
}

# --------------------------------------------
# Empaquetado del código de la Lambda
# --------------------------------------------
data "archive_file" "register_lambda" {
  type        = "zip"
  source_dir  = "${path.module}/../lambda/register"
  output_path = "${path.module}/.build/register_lambda.zip"
}

# --------------------------------------------
# Rol IAM de la Lambda
# --------------------------------------------
resource "aws_iam_role" "register_lambda" {
  name = "${var.project_name}-cloud-quest-lambda"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect    = "Allow"
        Principal = { Service = "lambda.amazonaws.com" }
        Action    = "sts:AssumeRole"
      }
    ]
  })

  tags = {
    Name = "${var.project_name}-cloud-quest-lambda"
  }
}

# Logs en CloudWatch (managed policy básica)
resource "aws_iam_role_policy_attachment" "lambda_logs" {
  role       = aws_iam_role.register_lambda.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

# Permiso mínimo para escribir en la tabla de registros
resource "aws_iam_role_policy" "lambda_dynamodb" {
  name = "${var.project_name}-cloud-quest-dynamodb"
  role = aws_iam_role.register_lambda.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect   = "Allow"
        Action   = ["dynamodb:PutItem"]
        Resource = aws_dynamodb_table.registrations.arn
      }
    ]
  })
}

# --------------------------------------------
# Función Lambda
# --------------------------------------------
resource "aws_lambda_function" "register" {
  function_name    = "${var.project_name}-cloud-quest-register"
  role             = aws_iam_role.register_lambda.arn
  handler          = "handler.handler"
  runtime          = "python3.12"
  timeout          = 10
  memory_size      = 128
  filename         = data.archive_file.register_lambda.output_path
  source_code_hash = data.archive_file.register_lambda.output_base64sha256

  environment {
    variables = {
      TABLE_NAME     = aws_dynamodb_table.registrations.name
      EVENT_NAME     = "cloud-quest"
      ALLOWED_ORIGIN = var.cloud_quest_allowed_origin
    }
  }

  tags = {
    Name  = "${var.project_name}-cloud-quest-register"
    Event = "cloud-quest"
  }
}

# --------------------------------------------
# API Gateway - HTTP API
# --------------------------------------------
resource "aws_apigatewayv2_api" "cloud_quest" {
  name          = "${var.project_name}-cloud-quest-api"
  protocol_type = "HTTP"

  cors_configuration {
    allow_origins = [var.cloud_quest_allowed_origin]
    allow_methods = ["POST", "OPTIONS"]
    allow_headers = ["content-type"]
    max_age       = 3600
  }

  tags = {
    Name = "${var.project_name}-cloud-quest-api"
  }
}

resource "aws_apigatewayv2_integration" "register" {
  api_id                 = aws_apigatewayv2_api.cloud_quest.id
  integration_type       = "AWS_PROXY"
  integration_uri        = aws_lambda_function.register.invoke_arn
  integration_method     = "POST"
  payload_format_version = "2.0"
}

resource "aws_apigatewayv2_route" "register" {
  api_id    = aws_apigatewayv2_api.cloud_quest.id
  route_key = "POST /register"
  target    = "integrations/${aws_apigatewayv2_integration.register.id}"
}

resource "aws_apigatewayv2_stage" "default" {
  api_id      = aws_apigatewayv2_api.cloud_quest.id
  name        = "$default"
  auto_deploy = true

  default_route_settings {
    throttling_burst_limit = 20
    throttling_rate_limit  = 10
  }

  tags = {
    Name = "${var.project_name}-cloud-quest-stage"
  }
}

resource "aws_lambda_permission" "apigw" {
  statement_id  = "AllowAPIGatewayInvoke"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.register.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_apigatewayv2_api.cloud_quest.execution_arn}/*/*"
}
