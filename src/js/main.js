/* ============================================
   AWS UG Valle del Cauca - Main JavaScript
   ============================================ */

document.addEventListener('DOMContentLoaded', () => {
    initNavbar();
    initMobileMenu();
    initEvents();
    initScrollAnimations();
    initCounterAnimation();
    initParticles();
    initSmoothScroll();
});

/* ============================================
   Eventos dinamicos (desde Meetup via events.json)
   --------------------------------------------
   El archivo data/events.json es generado por
   scripts/fetch-events.mjs a partir del feed iCal
   publico del grupo. Si el fetch falla, se conserva
   el contenido estatico que ya venga en el HTML.
   ============================================ */
const MEETUP_GROUP_URL = 'https://www.meetup.com/aws-user-group-valle-del-cauca/';

async function initEvents() {
    const container = document.getElementById('events-container');
    if (!container) return;

    // Estado de carga: reemplaza el contenido estatico de inmediato para
    // no arriesgarnos a mostrar eventos vencidos si algo tarda o falla.
    container.setAttribute('aria-busy', 'true');

    try {
        // Timeout defensivo: fetch() no aborta por si solo, asi que una
        // conexion atascada (o una revalidacion que nunca responde) dejaria
        // la seccion "cargando" para siempre. Con AbortController forzamos
        // que caiga al catch y muestre el CTA a Meetup pasados unos segundos.
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 8000);

        // Cache-busting por peticion: una query unica evita reutilizar una
        // respuesta cacheada (o una revalidacion condicional colgada) tanto
        // en el navegador como en CloudFront.
        let res;
        try {
            res = await fetch(`data/events.json?t=${Date.now()}`, {
                cache: 'no-store',
                signal: controller.signal,
            });
        } finally {
            clearTimeout(timeoutId);
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data = await res.json();
        const events = Array.isArray(data.events) ? data.events : [];

        if (events.length === 0) {
            // Feed valido pero sin eventos programados: mensaje honesto + CTA.
            container.innerHTML = renderEventsNotice(
                'fa-calendar-check',
                'Nos vemos en nuestro próximo evento en 2027',
                'Estamos preparando los próximos encuentros. Síguenos en Meetup para enterarte apenas se publiquen.',
                'Ver en Meetup'
            );
            return;
        }

        container.innerHTML = events.map(renderEventCard).join('');
    } catch (err) {
        // Degradacion elegante: nunca mostramos eventos vencidos; en su lugar
        // un CTA a Meetup, que es la fuente de verdad.
        console.warn('No se pudieron cargar los eventos:', err.message);
        container.innerHTML = renderEventsNotice(
            'fa-triangle-exclamation',
            'No pudimos cargar los eventos',
            'Consulta la agenda actualizada directamente en nuestro Meetup.',
            'Ver eventos en Meetup'
        );
    } finally {
        container.removeAttribute('aria-busy');
    }
}

function renderEventsNotice(icon, title, message, ctaText) {
    return `
        <div class="events-notice">
            <i class="fas ${icon}"></i>
            <h3>${escapeHtml(title)}</h3>
            <p>${escapeHtml(message)}</p>
            <a href="${MEETUP_GROUP_URL}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">
                <i class="fab fa-meetup"></i> ${escapeHtml(ctaText)}
            </a>
        </div>`;
}

function renderEventCard(ev, index) {
    const featured = index === 0 ? ' featured' : '';
    const btnClass = index === 0 ? 'btn-primary' : 'btn-outline';
    const btnText = index === 0 ? 'Inscríbete en Meetup' : 'Ver en Meetup';
    const lugarIcon = ev.modalidad === 'Virtual' ? 'fa-video' : 'fa-map-marker-alt';

    return `
        <div class="event-card${featured}">
            <div class="event-date-badge">
                <span class="event-month">${escapeHtml(ev.mesCorto)}</span>
                <span class="event-day">${escapeHtml(ev.dia)}</span>
            </div>
            <div class="event-content">
                <div class="event-tags">
                    <span class="event-tag">${escapeHtml(ev.modalidad)}</span>
                    <span class="event-tag">${escapeHtml(ev.tipo)}</span>
                </div>
                <h3 class="event-title">${escapeHtml(ev.title)}</h3>
                <p class="event-description">${escapeHtml(ev.description)}</p>
                <div class="event-meta">
                    <span><i class="fas ${lugarIcon}"></i> ${escapeHtml(ev.lugar || 'Por confirmar')}</span>
                    <span><i class="fas fa-calendar"></i> ${escapeHtml(ev.fechaLarga)}</span>
                    <span><i class="fas fa-clock"></i> ${escapeHtml(ev.hora)}</span>
                </div>
                <a href="${encodeURI(ev.url)}" target="_blank" rel="noopener noreferrer" class="btn ${btnClass} btn-sm">
                    <i class="fab fa-meetup"></i> ${btnText}
                </a>
            </div>
        </div>`;
}

function escapeHtml(str) {
    if (str == null) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/* ============================================
   Navbar Scroll Effect
   ============================================ */
function initNavbar() {
    const navbar = document.getElementById('navbar');
    let lastScroll = 0;

    window.addEventListener('scroll', () => {
        const currentScroll = window.pageYOffset;

        if (currentScroll > 50) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }

        lastScroll = currentScroll;
    });

    // Set active nav link based on scroll position
    const sections = document.querySelectorAll('section[id]');
    const navLinks = document.querySelectorAll('.nav-link');

    window.addEventListener('scroll', () => {
        let current = '';
        sections.forEach(section => {
            const sectionTop = section.offsetTop - 100;
            if (window.pageYOffset >= sectionTop) {
                current = section.getAttribute('id');
            }
        });

        navLinks.forEach(link => {
            link.classList.remove('active');
            if (link.getAttribute('href') === `#${current}`) {
                link.classList.add('active');
            }
        });
    });
}

/* ============================================
   Mobile Menu
   ============================================ */
function initMobileMenu() {
    const toggle = document.getElementById('nav-toggle');
    const menu = document.getElementById('nav-menu');

    if (!toggle || !menu) return;

    toggle.addEventListener('click', () => {
        menu.classList.toggle('active');
        toggle.classList.toggle('active');

        // Animate hamburger
        const hamburger = toggle.querySelector('.hamburger');
        if (menu.classList.contains('active')) {
            hamburger.style.background = 'transparent';
            hamburger.style.transform = 'rotate(0deg)';
        } else {
            hamburger.style.background = '';
            hamburger.style.transform = '';
        }
    });

    // Close menu when clicking a link
    menu.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', () => {
            menu.classList.remove('active');
            toggle.classList.remove('active');
            const hamburger = toggle.querySelector('.hamburger');
            hamburger.style.background = '';
            hamburger.style.transform = '';
        });
    });

    // Close menu on outside click
    document.addEventListener('click', (e) => {
        if (!menu.contains(e.target) && !toggle.contains(e.target)) {
            menu.classList.remove('active');
            toggle.classList.remove('active');
        }
    });
}

/* ============================================
   Scroll Animations (Intersection Observer)
   ============================================ */
function initScrollAnimations() {
    const elements = document.querySelectorAll('[data-aos]');

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const delay = entry.target.getAttribute('data-delay') || 0;
                setTimeout(() => {
                    entry.target.classList.add('visible');
                }, parseInt(delay));
                observer.unobserve(entry.target);
            }
        });
    }, {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
    });

    elements.forEach(el => observer.observe(el));

    // Also animate cards and sections
    const animateOnScroll = document.querySelectorAll(
        '.about-card, .event-card, .video-card, .community-card, .section-header'
    );

    const sectionObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.opacity = '1';
                entry.target.style.transform = 'translateY(0)';
                sectionObserver.unobserve(entry.target);
            }
        });
    }, {
        threshold: 0.1,
        rootMargin: '0px 0px -30px 0px'
    });

    animateOnScroll.forEach((el, index) => {
        el.style.opacity = '0';
        el.style.transform = 'translateY(20px)';
        el.style.transition = `all 0.6s ease ${index % 4 * 0.1}s`;
        sectionObserver.observe(el);
    });
}

/* ============================================
   Counter Animation
   ============================================ */
function initCounterAnimation() {
    const counters = document.querySelectorAll('.stat-number');

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                animateCounter(entry.target);
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.5 });

    counters.forEach(counter => observer.observe(counter));
}

function animateCounter(element) {
    const target = parseInt(element.getAttribute('data-count'));
    const duration = 2000;
    const start = performance.now();

    function update(currentTime) {
        const elapsed = currentTime - start;
        const progress = Math.min(elapsed / duration, 1);

        // Easing function (ease-out cubic)
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = Math.floor(eased * target);

        element.textContent = current;

        if (progress < 1) {
            requestAnimationFrame(update);
        } else {
            element.textContent = target;
        }
    }

    requestAnimationFrame(update);
}

/* ============================================
   Particle Background Animation
   ============================================ */
function initParticles() {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const container = document.getElementById('particles-bg');

    if (!container) return;

    container.appendChild(canvas);

    let particles = [];
    let animationId;
    let width, height;

    function resize() {
        width = canvas.width = window.innerWidth;
        height = canvas.height = window.innerHeight;
    }

    function createParticles() {
        particles = [];
        const count = Math.min(50, Math.floor(width * height / 20000));

        for (let i = 0; i < count; i++) {
            particles.push({
                x: Math.random() * width,
                y: Math.random() * height,
                size: Math.random() * 2 + 0.5,
                speedX: (Math.random() - 0.5) * 0.4,
                speedY: (Math.random() - 0.5) * 0.4,
                opacity: Math.random() * 0.5 + 0.1,
                color: Math.random() > 0.5 ? '#FF9900' : '#7B4FBF'
            });
        }
    }

    function animate() {
        ctx.clearRect(0, 0, width, height);

        particles.forEach((p, i) => {
            p.x += p.speedX;
            p.y += p.speedY;

            // Wrap around screen
            if (p.x < 0) p.x = width;
            if (p.x > width) p.x = 0;
            if (p.y < 0) p.y = height;
            if (p.y > height) p.y = 0;

            // Draw particle
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fillStyle = p.color;
            ctx.globalAlpha = p.opacity;
            ctx.fill();

            // Draw connections
            particles.forEach((p2, j) => {
                if (i === j) return;
                const dx = p.x - p2.x;
                const dy = p.y - p2.y;
                const dist = Math.sqrt(dx * dx + dy * dy);

                if (dist < 120) {
                    ctx.beginPath();
                    ctx.moveTo(p.x, p.y);
                    ctx.lineTo(p2.x, p2.y);
                    ctx.strokeStyle = p.color;
                    ctx.globalAlpha = (1 - dist / 120) * 0.15;
                    ctx.lineWidth = 0.5;
                    ctx.stroke();
                }
            });
        });

        ctx.globalAlpha = 1;
        animationId = requestAnimationFrame(animate);
    }

    resize();
    createParticles();
    animate();

    window.addEventListener('resize', () => {
        resize();
        createParticles();
    });

    // Pause animation when tab not visible for performance
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            cancelAnimationFrame(animationId);
        } else {
            animate();
        }
    });
}

/* ============================================
   Smooth Scroll for Anchor Links
   ============================================ */
function initSmoothScroll() {
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                const offsetTop = target.offsetTop - 70;
                window.scrollTo({
                    top: offsetTop,
                    behavior: 'smooth'
                });
            }
        });
    });
}

/* ============================================
   Utility: Throttle function
   ============================================ */
function throttle(func, limit) {
    let inThrottle;
    return function(...args) {
        if (!inThrottle) {
            func.apply(this, args);
            inThrottle = true;
            setTimeout(() => inThrottle = false, limit);
        }
    };
}
