"""
Cloud Quest - Lambda de registro.

Recibe un POST con { nombre, email, ciudad, profesion } desde el
formulario del sitio, valida los datos y los guarda en DynamoDB.

Diseño:
- Sin dependencias externas (solo boto3, incluido en el runtime).
- El email (normalizado a minúsculas) es la clave de partición, por lo
  que un mismo correo no genera registros duplicados.
- Campo honeypot ("website"): si viene con contenido, es un bot -> se
  responde 200 pero NO se guarda (para no dar pistas al bot).
"""

import json
import os
import re
import unicodedata
from datetime import datetime, timezone

import boto3
from botocore.exceptions import ClientError

TABLE_NAME = os.environ["TABLE_NAME"]
EVENT_NAME = os.environ.get("EVENT_NAME", "cloud-quest")
ALLOWED_ORIGIN = os.environ.get("ALLOWED_ORIGIN", "*")

dynamodb = boto3.resource("dynamodb")
table = dynamodb.Table(TABLE_NAME)

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")

# Límites de longitud por campo para evitar payloads abusivos.
MAX_LEN = {"nombre": 120, "email": 254, "ciudad": 80, "profesion": 120}


def _response(status_code, body):
    return {
        "statusCode": status_code,
        "headers": {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
            "Access-Control-Allow-Headers": "Content-Type",
            "Access-Control-Allow-Methods": "POST,OPTIONS",
        },
        "body": json.dumps(body, ensure_ascii=False),
    }


def _clean(value):
    """Normaliza espacios y recorta un string de entrada."""
    if not isinstance(value, str):
        return ""
    # Colapsa espacios y quita control chars.
    value = "".join(ch for ch in value if unicodedata.category(ch)[0] != "C")
    return " ".join(value.split()).strip()


def handler(event, _context):
    # Parseo del body (API Gateway HTTP API entrega el body como string).
    try:
        raw = event.get("body") or "{}"
        if event.get("isBase64Encoded"):
            import base64

            raw = base64.b64decode(raw).decode("utf-8")
        data = json.loads(raw)
    except (ValueError, TypeError):
        return _response(400, {"ok": False, "error": "JSON inválido."})

    if not isinstance(data, dict):
        return _response(400, {"ok": False, "error": "Formato inválido."})

    # Honeypot: los bots suelen rellenar todos los campos, incluido este
    # campo oculto. Si viene con algo, fingimos éxito y descartamos.
    if _clean(data.get("website", "")):
        return _response(200, {"ok": True, "message": "Registro recibido."})

    nombre = _clean(data.get("nombre", ""))
    email = _clean(data.get("email", "")).lower()
    ciudad = _clean(data.get("ciudad", ""))
    profesion = _clean(data.get("profesion", ""))

    # Validación.
    errores = []
    if len(nombre) < 2 or len(nombre) > MAX_LEN["nombre"]:
        errores.append("nombre")
    if not EMAIL_RE.match(email) or len(email) > MAX_LEN["email"]:
        errores.append("email")
    if len(ciudad) < 2 or len(ciudad) > MAX_LEN["ciudad"]:
        errores.append("ciudad")
    if len(profesion) < 2 or len(profesion) > MAX_LEN["profesion"]:
        errores.append("profesion")

    if errores:
        return _response(
            400,
            {
                "ok": False,
                "error": "Revisa los campos: " + ", ".join(errores),
                "fields": errores,
            },
        )

    item = {
        "email": email,
        "evento": EVENT_NAME,
        "nombre": nombre,
        "ciudad": ciudad,
        "profesion": profesion,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }

    try:
        # attribute_not_exists(email) -> evita sobrescribir un registro
        # existente; si ya estaba, lo tratamos como éxito idempotente.
        table.put_item(
            Item=item,
            ConditionExpression="attribute_not_exists(email)",
        )
    except ClientError as exc:
        code = exc.response["Error"]["Code"]
        if code == "ConditionalCheckFailedException":
            return _response(
                200,
                {"ok": True, "message": "Ya estabas registrado. ¡Te esperamos!"},
            )
        print(f"Error DynamoDB: {code} - {exc}")
        return _response(500, {"ok": False, "error": "Error interno. Intenta luego."})

    return _response(201, {"ok": True, "message": "¡Registro exitoso! Nos vemos en Cloud Quest."})
