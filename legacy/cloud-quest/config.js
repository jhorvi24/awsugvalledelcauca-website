/* ============================================
   Configuración del sitio (frontend)
   --------------------------------------------
   CLOUD_QUEST_API_URL: URL del endpoint de registro de Cloud Quest.
   Obtén el valor con:
       cd terraform && terraform output -raw cloud_quest_register_url
   y pégalo aquí antes de desplegar el sitio.
   Ejemplo:
       https://abc123.execute-api.us-east-1.amazonaws.com/register
   ============================================ */
window.SITE_CONFIG = {
    CLOUD_QUEST_API_URL: ""
};
