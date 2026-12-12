// ============================================================
// CloudFront Function (cloudfront-js-2.0, viewer-request)
// ------------------------------------------------------------
// Plantilla de Terraform (templatefile): `apex_domain` se reemplaza
// al aplicar. No uses la secuencia dólar-llave ni porcentaje-llave
// en este archivo: Terraform las interpretaría.
//
// 1) Redirección 301 de www.<dominio> al apex (solo si hay dominio).
// 2) URLs limpias para el sitio estático de Astro (format: directory):
//      /charlas/       -> /charlas/index.html
//      /charlas        -> /charlas/index.html
//      /charlas/x      -> /charlas/x/index.html
//    Las rutas con extensión (/_astro/a.js, /rss.xml, /404.html) no
//    se tocan. S3 con OAC no resuelve índices de subdirectorios por
//    sí mismo: sin esta función, /charlas/ devuelve 403/404.
// ============================================================

var APEX_DOMAIN = '${apex_domain}';

function buildQueryString(querystring) {
  var parts = [];
  for (var key in querystring) {
    var param = querystring[key];
    if (param.multiValue) {
      for (var i = 0; i < param.multiValue.length; i++) {
        parts.push(key + '=' + param.multiValue[i].value);
      }
    } else if (param.value === '') {
      parts.push(key);
    } else {
      parts.push(key + '=' + param.value);
    }
  }
  return parts.length > 0 ? '?' + parts.join('&') : '';
}

function handler(event) {
  var request = event.request;
  var uri = request.uri;

  if (APEX_DOMAIN !== '' && request.headers.host) {
    var host = request.headers.host.value.toLowerCase();
    if (host === 'www.' + APEX_DOMAIN) {
      return {
        statusCode: 301,
        statusDescription: 'Moved Permanently',
        headers: {
          location: {
            value: 'https://' + APEX_DOMAIN + uri + buildQueryString(request.querystring)
          },
          'cache-control': { value: 'public, max-age=3600' }
        }
      };
    }
  }

  if (uri.endsWith('/')) {
    request.uri = uri + 'index.html';
  } else {
    var lastSegment = uri.substring(uri.lastIndexOf('/') + 1);
    if (lastSegment.indexOf('.') === -1) {
      request.uri = uri + '/index.html';
    }
  }

  return request;
}
