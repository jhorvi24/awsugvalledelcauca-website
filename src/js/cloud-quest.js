/* ============================================
   Cloud Quest - Formulario de registro
   Envía los datos al endpoint serverless (API Gateway + Lambda).
   ============================================ */

document.addEventListener('DOMContentLoaded', () => {
    initCloudQuestForm();
});

function initCloudQuestForm() {
    const form = document.getElementById('cloud-quest-form');
    if (!form) return;

    const submitBtn = document.getElementById('cq-submit');
    const messageEl = document.getElementById('cq-message');
    const originalBtnHtml = submitBtn.innerHTML;

    const apiUrl = (window.SITE_CONFIG && window.SITE_CONFIG.CLOUD_QUEST_API_URL) || '';

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearMessage(messageEl);
        clearInvalid(form);

        // Validación en cliente (la Lambda vuelve a validar del lado servidor)
        const values = {
            nombre: form.nombre.value.trim(),
            email: form.email.value.trim(),
            ciudad: form.ciudad.value.trim(),
            profesion: form.profesion.value.trim(),
            website: form.website.value.trim() // honeypot
        };

        const invalids = validate(values);
        if (invalids.length > 0) {
            markInvalid(form, invalids);
            setMessage(messageEl, 'error', 'Revisa los campos marcados.');
            return;
        }

        if (!apiUrl) {
            setMessage(messageEl, 'error', 'El registro no está disponible por ahora. Intenta más tarde.');
            console.error('CLOUD_QUEST_API_URL no está configurada en js/config.js');
            return;
        }

        // Estado de envío
        setLoading(submitBtn, true);

        try {
            const res = await fetch(apiUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(values)
            });

            let data = {};
            try { data = await res.json(); } catch (_) { /* respuesta sin JSON */ }

            if (res.ok && data.ok) {
                setMessage(messageEl, 'success', data.message || '¡Registro exitoso!');
                form.reset();
            } else {
                setMessage(messageEl, 'error', data.error || 'No pudimos completar el registro. Intenta de nuevo.');
                if (Array.isArray(data.fields)) {
                    markInvalid(form, data.fields);
                }
            }
        } catch (err) {
            console.error('Error de red al registrar:', err);
            setMessage(messageEl, 'error', 'Error de conexión. Verifica tu internet e intenta de nuevo.');
        } finally {
            setLoading(submitBtn, false, originalBtnHtml);
        }
    });
}

/* --------- helpers --------- */

function validate(v) {
    const emailRe = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
    const invalids = [];
    if (v.nombre.length < 2) invalids.push('nombre');
    if (!emailRe.test(v.email)) invalids.push('email');
    if (v.ciudad.length < 2) invalids.push('ciudad');
    if (v.profesion.length < 2) invalids.push('profesion');
    return invalids;
}

function markInvalid(form, fields) {
    fields.forEach((name) => {
        const input = form.elements[name];
        if (input) input.classList.add('cq-invalid');
    });
}

function clearInvalid(form) {
    form.querySelectorAll('.cq-invalid').forEach((el) => el.classList.remove('cq-invalid'));
}

function setMessage(el, type, text) {
    el.textContent = text;
    el.classList.remove('cq-success', 'cq-error');
    el.classList.add(type === 'success' ? 'cq-success' : 'cq-error');
}

function clearMessage(el) {
    el.textContent = '';
    el.classList.remove('cq-success', 'cq-error');
}

function setLoading(btn, loading, originalHtml) {
    if (loading) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Enviando...';
    } else {
        btn.disabled = false;
        btn.innerHTML = originalHtml || btn.innerHTML;
    }
}
